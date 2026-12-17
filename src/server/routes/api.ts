import { Hono } from 'hono';
import { context, redis, reddit } from '@devvit/web/server';
import type {
  CommentScoreRequest,
  CommentScoreResponse,
  InitResponse,
  LeaderboardEntry,
  SubmitRequest,
  SubmitResponse,
  SubscribeResponse,
} from '../../shared/api';
import {
  dayKey,
  kindForDay,
  nextStreak,
  podiumUnlockDay,
  puzzleForDay,
  scoreCommentText,
  scoreHistogram,
  unlockedPodiumDay,
  verifyPuzzle,
  type Puzzle,
} from '../../shared/game';

export const api = new Hono();

// Redis keys (scoped per installation/subreddit). Scores: lower is better,
// so leaderboards store negated score in sorted sets (zRange reverse = best first).
const k = {
  score: (day: string, user: string) => `day:${day}:score:${user}`,
  dailyBoard: (day: string) => `board:day:${day}`,
  allTimeBoard: (kind: string) => `board:best:${kind}`,
  stats: (day: string) => `stats:${day}`,
  streak: (user: string) => `streak:${user}`,
  globalBest: (kind: string) => `best:global:${kind}`,
  yourBest: (kind: string, user: string) => `best:${kind}:${user}`,
  commentedScore: (day: string, user: string) => `day:${day}:commented:${user}`,
};
const DAY_TTL = 60 * 60 * 24 * 14;

async function leaderboard(key: string): Promise<LeaderboardEntry[]> {
  const rows = await redis.zRange(key, 0, 9, { reverse: true, by: 'rank' });
  return rows.map((r) => ({ username: r.member, score: -r.score }));
}
async function rankOf(day: string, user: string): Promise<number | null> {
  const [rank, card] = await Promise.all([
    redis.zRank(k.dailyBoard(day), user),
    redis.zCard(k.dailyBoard(day)),
  ]);
  return rank === undefined ? null : card - rank;
}
async function currentUser(): Promise<string> {
  return (await reddit.getCurrentUsername()) ?? context.username ?? 'anonymous';
}
async function getStreak(user: string): Promise<{ lastDay: string | null; streak: number }> {
  const raw = await redis.get(k.streak(user));
  if (!raw) return { lastDay: null, streak: 0 };
  try {
    const p = JSON.parse(raw) as { lastDay: string; streak: number };
    return { lastDay: p.lastDay, streak: p.streak };
  } catch {
    return { lastDay: null, streak: 0 };
  }
}

function publicPuzzle(p: Puzzle): Puzzle {
  // Answers that the client doesn't need stay server-side.
  if (p.kind === 'spotdiff') return { ...p, spotdiff: { ...p.spotdiff, diffs: [] } };
  if (p.kind === 'sudoku') return { ...p, sudoku: { ...p.sudoku, solution: [] } };
  if (p.kind === 'oddoneout')
    return { ...p, oddoneout: { ...p.oddoneout, rounds: p.oddoneout.rounds.map((r) => ({ ...r, odd: -1 })) } };
  return p;
}

async function resultStats(p: Puzzle, day: string, user: string, yourScore: number | null) {
  const podiumDay = unlockedPodiumDay(day);
  const [rows, globalRaw, yourRaw, commentedRaw, podiumEntries] = await Promise.all([
    redis.zRange(k.dailyBoard(day), 0, 9999, { reverse: true, by: 'rank' }),
    redis.get(k.globalBest(p.kind)),
    redis.get(k.yourBest(p.kind, user)),
    redis.get(k.commentedScore(day, user)),
    // Podium post only after 24h from day close: serve the unlocked day's board.
    yourScore === null ? Promise.resolve([]) : leaderboard(k.dailyBoard(podiumDay)),
  ]);
  const scores = rows.map((r) => -r.score);
  const best = (raw: string | null | undefined, fallback: number | null) => {
    const v = parseInt(raw ?? '0', 10) || 0;
    return v && fallback ? Math.min(v, fallback) : v || fallback || 0;
  };
  return {
    subredditName: context.subredditName ?? '',
    globalBest: best(globalRaw, scores.length ? Math.min(...scores) : yourScore),
    yourBest: best(yourRaw, yourScore),
    histogram: scoreHistogram(scores, yourScore, p.optimal),
    commented:
      yourScore !== null && commentedRaw !== null && commentedRaw !== undefined &&
      parseInt(commentedRaw, 10) <= yourScore,
    podiumPost: {
      day: podiumDay,
      kind: kindForDay(podiumDay),
      entries: podiumEntries.slice(0, 3),
      todayUnlockDay: podiumUnlockDay(day),
    },
  };
}

api.get('/init', async (c) => {
  const day = dayKey(new Date());
  const user = await currentUser();
  const puzzle = puzzleForDay(day);
  const [rawScore, streakState, stats, daily, allTime] = await Promise.all([
    redis.get(k.score(day, user)),
    getStreak(user),
    redis.hGetAll(k.stats(day)),
    leaderboard(k.dailyBoard(day)),
    leaderboard(k.allTimeBoard(puzzle.kind)),
  ]);
  const yourScoreToday = rawScore ? parseInt(rawScore, 10) : null;
  const played = yourScoreToday !== null;
  return c.json<InitResponse>({
    type: 'init',
    day,
    username: user,
    puzzle: publicPuzzle(puzzle),
    yourScoreToday,
    rank: yourScoreToday === null ? null : await rankOf(day, user),
    streak: streakState.streak,
    playersToday: parseInt(stats.players ?? '0', 10),
    // No leaderboard until the user plays today.
    dailyLeaderboard: played ? daily : [],
    allTimeLeaderboard: played ? allTime : [],
    ...(await resultStats(puzzle, day, user, yourScoreToday)),
  });
});

api.post('/submit', async (c) => {
  const day = dayKey(new Date());
  const user = await currentUser();
  const puzzle = puzzleForDay(day);
  const body = (await c.req.json().catch(() => null)) as SubmitRequest | null;
  const score = body ? verifyPuzzle(puzzle, body.actions) : null;
  if (score === null) return c.json({ status: 'error', message: 'Invalid solution' }, 400);

  const prevRaw = await redis.get(k.score(day, user));
  const prev = prevRaw ? parseInt(prevRaw, 10) : null;
  const improved = prev === null || score < prev;
  const bestToday = improved ? score : prev;

  if (improved) {
    await Promise.all([
      redis.set(k.score(day, user), String(score)),
      redis.expire(k.score(day, user), DAY_TTL),
      redis.zAdd(k.dailyBoard(day), { member: user, score: -score }),
      redis.expire(k.dailyBoard(day), DAY_TTL),
    ]);
    const [gRaw, yRaw, atRows] = await Promise.all([
      redis.get(k.globalBest(puzzle.kind)),
      redis.get(k.yourBest(puzzle.kind, user)),
      redis.zScore(k.allTimeBoard(puzzle.kind), user),
    ]);
    const writes: Promise<unknown>[] = [];
    if (!gRaw || score < parseInt(gRaw, 10)) writes.push(redis.set(k.globalBest(puzzle.kind), String(score)));
    if (!yRaw || score < parseInt(yRaw, 10)) writes.push(redis.set(k.yourBest(puzzle.kind, user), String(score)));
    if (atRows === undefined || score < -atRows)
      writes.push(redis.zAdd(k.allTimeBoard(puzzle.kind), { member: user, score: -score }));
    await Promise.all(writes);
  }
  if (prev === null) {
    await redis.hIncrBy(k.stats(day), 'players', 1);
    await redis.expire(k.stats(day), DAY_TTL);
  }
  const streakState = await getStreak(user);
  const streak = nextStreak(streakState.lastDay, streakState.streak, day);
  if (streakState.lastDay !== day)
    await redis.set(k.streak(user), JSON.stringify({ lastDay: day, streak }));

  const [daily, allTime, stats] = await Promise.all([
    leaderboard(k.dailyBoard(day)),
    leaderboard(k.allTimeBoard(puzzle.kind)),
    redis.hGetAll(k.stats(day)),
  ]);
  return c.json<SubmitResponse>({
    type: 'submit',
    score: bestToday,
    improved,
    rank: await rankOf(day, user),
    streak,
    playersToday: parseInt(stats.players ?? '0', 10),
    dailyLeaderboard: daily,
    allTimeLeaderboard: allTime,
    ...(await resultStats(puzzle, day, user, bestToday)),
  });
});

/** COMMENT MY SCORE — public comment as the player, explicit tap only.
 *  Once per score: improving your score re-enables it. */
api.post('/comment-score', async (c) => {
  const day = dayKey(new Date());
  const user = await currentUser();
  if (!context.postId) return c.json({ status: 'error', message: 'No post context' }, 400);
  const body = (await c.req.json().catch(() => ({}))) as CommentScoreRequest;
  const rawScore = await redis.get(k.score(day, user));
  if (!rawScore) return c.json({ status: 'error', message: 'Play first' }, 403);
  const score = parseInt(rawScore, 10);
  const prevCommented = await redis.get(k.commentedScore(day, user));
  if (prevCommented && parseInt(prevCommented, 10) <= score)
    return c.json({ status: 'error', message: 'Already commented this score' }, 409);
  await redis.set(k.commentedScore(day, user), String(score));
  await redis.expire(k.commentedScore(day, user), DAY_TTL);
  try {
    const puzzle = puzzleForDay(day);
    const [streakState, rank] = await Promise.all([getStreak(user), rankOf(day, user)]);
    const comment = await reddit.submitComment({
      id: context.postId,
      text: scoreCommentText(day, puzzle.kind, score, puzzle.optimal, streakState.streak, rank, body.note),
      runAs: 'USER',
    });
    return c.json<CommentScoreResponse>({
      type: 'comment-score',
      commentId: comment.id,
      permalink: comment.permalink,
    });
  } catch {
    await redis.del(k.commentedScore(day, user));
    return c.json({ status: 'error', message: 'Comment failed' }, 502);
  }
});

/** SUBSCRIBE button — explicit tap only, no-op if already subscribed. */
api.post('/subscribe', async (c) => {
  try {
    await reddit.subscribeToCurrentSubreddit();
    return c.json<SubscribeResponse>({ type: 'subscribe' });
  } catch {
    return c.json({ status: 'error', message: 'Subscribe failed' }, 502);
  }
});

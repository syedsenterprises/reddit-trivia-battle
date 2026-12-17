import { Hono } from 'hono';
import { context, redis, reddit } from '@devvit/web/server';
import type {
  InitResponse,
  LeaderboardEntry,
  PlayedResult,
  SubmitRequest,
  SubmitResponse,
} from '../../shared/api';
import {
  PREDICTION_BONUS,
  PREDICTION_OPTIONS,
  PREDICTION_PROMPT,
  dayKey,
  isValidSubmission,
  nextStreak,
  predictionBucket,
  previousDayKey,
  questionsForDay,
  scoreAnswers,
  streakBonus,
  toPublic,
} from '../../shared/game';

export const api = new Hono();

// Redis keys (scoped per installation/subreddit by Devvit)
const k = {
  playedFlag: (day: string, user: string) => `day:${day}:played:${user}`,
  result: (day: string, user: string) => `day:${day}:result:${user}`,
  dailyBoard: (day: string) => `board:day:${day}`,
  allTimeBoard: 'board:alltime',
  allTimeTotals: 'totals:alltime',
  stats: (day: string) => `stats:${day}`, // hash: players, atLeastFour
  streak: (user: string) => `streak:${user}`, // JSON {lastDay, streak}
  predictionClaimed: (day: string, user: string) => `pred-claimed:${day}:${user}`,
};
const DAY_TTL = 60 * 60 * 24 * 14; // keep daily data 2 weeks

async function leaderboard(key: string): Promise<LeaderboardEntry[]> {
  const rows = await redis.zRange(key, 0, 9, { reverse: true, by: 'rank' });
  return rows.map((r) => ({ username: r.member, score: r.score }));
}

async function rankOf(day: string, user: string): Promise<number | null> {
  const [rank, card] = await Promise.all([
    redis.zRank(k.dailyBoard(day), user),
    redis.zCard(k.dailyBoard(day)),
  ]);
  return rank === undefined ? null : card - rank; // zRank is ascending
}

async function currentUser(): Promise<string> {
  return (await reddit.getCurrentUsername()) ?? context.username ?? 'anonymous';
}

async function getStreak(user: string): Promise<{ lastDay: string | null; streak: number }> {
  const raw = await redis.get(k.streak(user));
  if (!raw) return { lastDay: null, streak: 0 };
  try {
    const parsed = JSON.parse(raw) as { lastDay: string; streak: number };
    return { lastDay: parsed.lastDay, streak: parsed.streak };
  } catch {
    return { lastDay: null, streak: 0 };
  }
}

async function addAllTime(user: string, points: number): Promise<void> {
  const total = await redis.hIncrBy(k.allTimeTotals, user, points);
  await redis.zAdd(k.allTimeBoard, { member: user, score: total });
}

/** Resolve yesterday's prediction once per user; award bonus to all-time. */
async function resolveYesterday(user: string, now: Date): Promise<InitResponse['yesterday']> {
  const yDay = previousDayKey(now);
  const stats = await redis.hGetAll(k.stats(yDay));
  const players = parseInt(stats.players ?? '0', 10);
  if (!players) return null;
  const atLeastFour = parseInt(stats.atLeastFour ?? '0', 10);
  const share = atLeastFour / players;
  const correctBucket = predictionBucket(share);

  const rawResult = await redis.get(k.result(yDay, user));
  const yourPrediction = rawResult
    ? (JSON.parse(rawResult) as PlayedResult).prediction
    : null;

  let bonusAwarded = 0;
  if (yourPrediction === correctBucket) {
    // Atomic once-only claim
    const first = await redis.incrBy(k.predictionClaimed(yDay, user), 1);
    await redis.expire(k.predictionClaimed(yDay, user), DAY_TTL);
    if (first === 1) {
      bonusAwarded = PREDICTION_BONUS;
      await addAllTime(user, PREDICTION_BONUS);
    }
  }
  return { players, shareAtLeastFour: share, correctBucket, yourPrediction, bonusAwarded };
}

api.get('/init', async (c) => {
  const now = new Date();
  const day = dayKey(now);
  const user = await currentUser();
  const questions = questionsForDay(day);

  const [rawResult, streakState, stats, daily, allTime, yesterday] = await Promise.all([
    redis.get(k.result(day, user)),
    getStreak(user),
    redis.hGetAll(k.stats(day)),
    leaderboard(k.dailyBoard(day)),
    leaderboard(k.allTimeBoard),
    resolveYesterday(user, now),
  ]);

  let played: PlayedResult | null = rawResult ? (JSON.parse(rawResult) as PlayedResult) : null;
  if (played) played = { ...played, rank: await rankOf(day, user) };

  return c.json<InitResponse>({
    type: 'init',
    day,
    username: user,
    questions: toPublic(questions), // answers/facts never leave the server pre-play
    predictionPrompt: PREDICTION_PROMPT,
    predictionOptions: [...PREDICTION_OPTIONS],
    played,
    streak: streakState.streak,
    playersToday: parseInt(stats.players ?? '0', 10),
    dailyLeaderboard: daily,
    allTimeLeaderboard: allTime,
    yesterday,
  });
});

api.post('/submit', async (c) => {
  const now = new Date();
  const day = dayKey(now);
  const user = await currentUser();
  const body = (await c.req.json().catch(() => null)) as SubmitRequest | null;

  if (!body || !isValidSubmission(body.answers, body.prediction)) {
    return c.json({ status: 'error', message: 'Invalid submission' }, 400);
  }
  const secondsUsed = Number.isFinite(body.secondsUsed) ? body.secondsUsed : 90;

  // One play per user per day — atomic flag, only the first request sees 1.
  const first = await redis.incrBy(k.playedFlag(day, user), 1);
  await redis.expire(k.playedFlag(day, user), DAY_TTL);
  if (first !== 1) {
    return c.json({ status: 'error', message: 'Already played today' }, 409);
  }

  const questions = questionsForDay(day);
  const scored = scoreAnswers(questions, body.answers, secondsUsed);

  const streakState = await getStreak(user);
  const streak = nextStreak(streakState.lastDay, streakState.streak, day);
  const bonus = streakBonus(streak);
  const total = scored.total + bonus;

  const result: PlayedResult = {
    correct: scored.correct,
    total,
    perQuestion: scored.perQuestion,
    answers: questions.map((item) => item.answer),
    facts: questions.map((item) => item.fact),
    prediction: body.prediction,
    rank: null,
  };

  await Promise.all([
    redis.set(k.result(day, user), JSON.stringify(result)),
    redis.expire(k.result(day, user), DAY_TTL),
    redis.set(k.streak(user), JSON.stringify({ lastDay: day, streak })),
    redis.zAdd(k.dailyBoard(day), { member: user, score: total }),
    redis.expire(k.dailyBoard(day), DAY_TTL),
    redis.hIncrBy(k.stats(day), 'players', 1),
    scored.correct >= 4
      ? redis.hIncrBy(k.stats(day), 'atLeastFour', 1)
      : Promise.resolve(0),
  ]);
  await redis.expire(k.stats(day), DAY_TTL);
  await addAllTime(user, total);

  result.rank = await rankOf(day, user);
  const [daily, allTime, stats] = await Promise.all([
    leaderboard(k.dailyBoard(day)),
    leaderboard(k.allTimeBoard),
    redis.hGetAll(k.stats(day)),
  ]);

  return c.json<SubmitResponse>({
    type: 'submit',
    result,
    streak,
    streakBonus: bonus,
    playersToday: parseInt(stats.players ?? '0', 10),
    dailyLeaderboard: daily,
    allTimeLeaderboard: allTime,
  });
});

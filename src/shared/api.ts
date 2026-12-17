import type { HistogramBucket, Puzzle, PuzzleKind } from './game';

export type { HistogramBucket, Puzzle, PuzzleKind };
export type LeaderboardEntry = { username: string; score: number }; // lower wins

export type PodiumPostInfo = {
  /** Most recent day whose podium post is unlocked (24h after day close). */
  day: string;
  kind: PuzzleKind;
  entries: LeaderboardEntry[];
  /** Day today's podium post unlocks. */
  todayUnlockDay: string;
};

export type ResultStats = {
  subredditName: string;
  globalBest: number; // lowest score for today's puzzle kind, 0 = none
  yourBest: number;
  histogram: HistogramBucket[];
  commented: boolean;
  podiumPost: PodiumPostInfo;
};

export type InitResponse = {
  type: 'init';
  day: string;
  username: string;
  puzzle: Puzzle; // secret answers stripped server-side where possible
  yourScoreToday: number | null;
  rank: number | null;
  streak: number;
  playersToday: number;
  dailyLeaderboard: LeaderboardEntry[];
  allTimeLeaderboard: LeaderboardEntry[];
} & ResultStats;

export type SubmitRequest = { actions: unknown };
export type SubmitResponse = {
  type: 'submit';
  score: number;
  improved: boolean;
  rank: number | null;
  streak: number;
  playersToday: number;
  dailyLeaderboard: LeaderboardEntry[];
  allTimeLeaderboard: LeaderboardEntry[];
} & ResultStats;

export type CommentScoreRequest = { note?: string };
export type CommentScoreResponse = { type: 'comment-score'; commentId: string; permalink: string };
export type SubscribeResponse = { type: 'subscribe' };

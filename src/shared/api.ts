import type { PublicQuestion } from './game';

export type LeaderboardEntry = { username: string; score: number };

export type PlayedResult = {
  correct: number;
  total: number;
  perQuestion: boolean[];
  answers: number[];
  facts: string[];
  prediction: number;
  rank: number | null;
};

export type InitResponse = {
  type: 'init';
  day: string;
  username: string;
  questions: PublicQuestion[];
  predictionPrompt: string;
  predictionOptions: string[];
  played: PlayedResult | null;
  streak: number;
  playersToday: number;
  dailyLeaderboard: LeaderboardEntry[];
  allTimeLeaderboard: LeaderboardEntry[];
  yesterday: {
    players: number;
    shareAtLeastFour: number;
    correctBucket: number;
    yourPrediction: number | null;
    bonusAwarded: number;
  } | null;
};

export type SubmitRequest = {
  answers: number[];
  prediction: number;
  secondsUsed: number;
};

export type SubmitResponse = {
  type: 'submit';
  result: PlayedResult;
  streak: number;
  streakBonus: number;
  playersToday: number;
  dailyLeaderboard: LeaderboardEntry[];
  allTimeLeaderboard: LeaderboardEntry[];
};

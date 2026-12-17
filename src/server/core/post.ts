import { reddit } from '@devvit/web/server';
import { KIND_NAMES, dayKey, kindForDay } from '../../shared/game';

export const createPost = async () => {
  const day = dayKey(new Date());
  return await reddit.submitCustomPost({
    title: `📖 Daily Activity Puzzle — ${day} · ${KIND_NAMES[kindForDay(day)]}. Lowest score wins!`,
  });
};

import { reddit } from '@devvit/web/server';
import { dayKey } from '../../shared/game';

export const createPost = async () => {
  return await reddit.submitCustomPost({
    title: `🧠 Daily Trivia Battle — ${dayKey(new Date())} · 5 questions, 90 seconds. Beat the sub!`,
  });
};

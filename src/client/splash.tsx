import './index.css';

import { context, requestExpandedMode } from '@devvit/web/client';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

export const Splash = () => (
  <div className="min-h-screen bg-gradient-to-b from-indigo-950 via-purple-900 to-slate-900 text-white flex flex-col items-center justify-center px-4 gap-3 text-center">
    <div className="text-5xl">🧠⚔️</div>
    <h1 className="text-3xl font-black">Daily Trivia Battle</h1>
    <p className="opacity-90 max-w-sm">
      5 questions. 90 seconds. One prediction. Beat the subreddit, keep your streak alive 🔥
    </p>
    <button
      className="bg-orange-500 hover:bg-orange-400 text-white font-black text-lg rounded-full px-8 py-3 cursor-pointer"
      onClick={(e) => requestExpandedMode(e.nativeEvent, 'game')}
    >
      Play today&apos;s battle{context.username ? `, u/${context.username}` : ''}
    </button>
    <p className="text-xs opacity-60">New questions daily · points only, no wagering</p>
  </div>
);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Splash />
  </StrictMode>
);

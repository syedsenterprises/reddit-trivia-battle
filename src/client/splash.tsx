import './index.css';

import { context, requestExpandedMode } from '@devvit/web/client';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

export const Splash = () => (
  <div className="min-h-screen bg-amber-100 text-slate-900 flex flex-col items-center justify-center px-4 gap-3 text-center">
    <div className="text-5xl">📖🧩</div>
    <h1 className="text-3xl font-black">Daily Activity Puzzle</h1>
    <p className="opacity-90 max-w-sm">
      A new activity-book page every day — 10 puzzles in rotation: Maze ·
      Odd One Out · Word Search · Memory Match · Spot the Difference · Mini
      Sudoku · Connect the Dots · Picture Puzzle · Word Scramble · Color by
      Number. Lowest score wins!
    </p>
    <button
      className="bg-orange-600 hover:bg-orange-500 text-white font-black text-lg rounded-full px-8 py-3 cursor-pointer"
      onClick={(e) => requestExpandedMode(e.nativeEvent, 'game')}
    >
      Play today&apos;s puzzle{context.username ? `, u/${context.username}` : ''}
    </button>
    <p className="text-xs opacity-60">New puzzle daily · keep your streak alive 🔥</p>
  </div>
);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Splash />
  </StrictMode>
);

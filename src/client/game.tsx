import './index.css';

import { StrictMode, useCallback, useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { showToast } from '@devvit/web/client';
import type { InitResponse, LeaderboardEntry, SubmitResponse } from '../shared/api';
import {
  COLOR_PALETTE,
  KIND_NAMES,
  PODIUM_MEDALS,
  mazeCanMove,
  nextKind,
  podiumPlace,
  podiumPostText,
  selectionWord,
  type Maze,
  type Placement,
  type Puzzle,
  type Selection,
} from '../shared/game';

type Phase = 'loading' | 'playing' | 'submitting' | 'done' | 'error';

const Board = ({ title, rows, me }: { title: string; rows: LeaderboardEntry[]; me: string }) => (
  <div className="w-full max-w-sm bg-white/80 rounded-2xl p-4 shadow">
    <h3 className="font-bold mb-2">{title}</h3>
    {rows.length === 0 && <p className="text-sm opacity-70">No scores yet — be the first!</p>}
    <ol className="space-y-1 text-sm">
      {rows.map((row, i) => (
        <li key={row.username} className={`flex justify-between ${row.username === me ? 'font-bold text-orange-600' : ''}`}>
          <span>{PODIUM_MEDALS[i] ?? `${i + 1}.`} u/{row.username}</span>
          <span>{row.score}</span>
        </li>
      ))}
    </ol>
  </div>
);

// ---------- Maze ----------
const MazeGame = ({ maze, onComplete }: { maze: Maze; onComplete: (a: unknown) => void }) => {
  const [path, setPath] = useState<[number, number][]>([[0, 0]]);
  const [x, y] = path[path.length - 1]!;
  const move = useCallback(
    (dx: number, dy: number) => {
      if (!mazeCanMove(maze, x, y, dx, dy)) return;
      const next: [number, number][] = [...path, [x + dx, y + dy]];
      setPath(next);
      if (x + dx === maze.n - 1 && y + dy === maze.n - 1) onComplete(next);
    },
    [maze, path, x, y, onComplete]
  );
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const map: Record<string, [number, number]> = {
        ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0],
      };
      const d = map[e.key];
      if (d) { e.preventDefault(); move(d[0], d[1]); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [move]);
  const trail = new Set(path.map(([px, py]) => `${px},${py}`));
  return (
    <div className="grid gap-3 justify-items-center">
      <p className="text-sm">Guide 🐰 to 🥕 · steps: <b>{path.length - 1}</b> · par {maze.optimal}</p>
      <div
        className="grid bg-white rounded-xl p-1 shadow"
        style={{ gridTemplateColumns: `repeat(${maze.n}, 1fr)`, width: 'min(92vw, 380px)' }}
      >
        {Array.from({ length: maze.n * maze.n }, (_, i) => {
          const cx = i % maze.n;
          const cy = Math.floor(i / maze.n);
          const isPlayer = cx === x && cy === y;
          const isGoal = cx === maze.n - 1 && cy === maze.n - 1;
          return (
            <button
              key={i}
              aria-label={`cell ${cx},${cy}`}
              onClick={() => move(Math.sign(cx - x), Math.sign(cy - y))}
              className={`aspect-square text-[13px] leading-none cursor-pointer ${
                trail.has(`${cx},${cy}`) ? 'bg-amber-100' : 'bg-white'
              }`}
              style={{
                borderRight: maze.right[cy]![cx] ? '2px solid #334155' : '2px solid transparent',
                borderBottom: maze.bottom[cy]![cx] ? '2px solid #334155' : '2px solid transparent',
                borderTop: cy === 0 ? '2px solid #334155' : undefined,
                borderLeft: cx === 0 ? '2px solid #334155' : undefined,
              }}
            >
              {isPlayer ? '🐰' : isGoal ? '🥕' : ''}
            </button>
          );
        })}
      </div>
      <div className="grid grid-cols-3 gap-1 w-36">
        <span />
        <button className="bg-slate-800 text-white rounded-lg py-2 cursor-pointer" onClick={() => move(0, -1)}>↑</button>
        <span />
        <button className="bg-slate-800 text-white rounded-lg py-2 cursor-pointer" onClick={() => move(-1, 0)}>←</button>
        <button className="bg-slate-800 text-white rounded-lg py-2 cursor-pointer" onClick={() => move(0, 1)}>↓</button>
        <button className="bg-slate-800 text-white rounded-lg py-2 cursor-pointer" onClick={() => move(1, 0)}>→</button>
      </div>
      <button className="text-sm underline cursor-pointer" onClick={() => setPath([[0, 0]])}>Restart maze</button>
    </div>
  );
};

// ---------- Word search ----------
const WordSearchGame = ({
  puzzle,
  onComplete,
}: {
  puzzle: Extract<Puzzle, { kind: 'wordsearch' }>;
  onComplete: (a: unknown) => void;
}) => {
  const ws = puzzle.wordsearch;
  const [start, setStart] = useState<[number, number] | null>(null);
  const [found, setFound] = useState<Set<string>>(new Set());
  const [foundCells, setFoundCells] = useState<Set<string>>(new Set());
  const [selections, setSelections] = useState<Selection[]>([]);
  const tap = (x: number, y: number) => {
    if (!start) { setStart([x, y]); return; }
    const sel: Selection = { x1: start[0], y1: start[1], x2: x, y2: y };
    const nextSelections = [...selections, sel];
    setSelections(nextSelections);
    setStart(null);
    const word = selectionWord(ws, sel);
    if (word && !found.has(word)) {
      const nextFound = new Set(found).add(word);
      setFound(nextFound);
      const cells = new Set(foundCells);
      const dx = Math.sign(sel.x2 - sel.x1);
      const dy = Math.sign(sel.y2 - sel.y1);
      for (let i = 0; i < word.length; i++) cells.add(`${sel.x1 + dx * i},${sel.y1 + dy * i}`);
      setFoundCells(cells);
      showToast(`Found ${word}!`);
      if (nextFound.size === ws.words.length) onComplete(nextSelections);
    } else {
      showToast('Not a hidden word — that tap counts!');
    }
  };
  return (
    <div className="grid gap-3 justify-items-center">
      <p className="text-sm">Tap first + last letter · tries: <b>{selections.length}</b> · par {ws.optimal}</p>
      <div className="flex flex-wrap gap-1.5 justify-center max-w-sm">
        {ws.words.map((w) => (
          <span key={w} className={`px-2 py-0.5 rounded-full text-xs font-bold ${found.has(w) ? 'bg-green-500 text-white line-through' : 'bg-white shadow'}`}>{w}</span>
        ))}
      </div>
      <div className="grid bg-white rounded-xl p-1.5 shadow" style={{ gridTemplateColumns: `repeat(${ws.n}, 1fr)`, width: 'min(92vw, 360px)' }}>
        {ws.grid.map((row, y) =>
          [...row].map((letter, x) => (
            <button
              key={`${x},${y}`}
              onClick={() => tap(x, y)}
              className={`aspect-square font-bold text-sm rounded cursor-pointer ${
                start && start[0] === x && start[1] === y
                  ? 'bg-orange-500 text-white'
                  : foundCells.has(`${x},${y}`)
                    ? 'bg-green-200'
                    : 'hover:bg-amber-100'
              }`}
            >
              {letter}
            </button>
          ))
        )}
      </div>
    </div>
  );
};

// ---------- Spot the difference ----------
const SpotDiffGame = ({
  puzzle,
  onComplete,
}: {
  puzzle: Extract<Puzzle, { kind: 'spotdiff' }>;
  onComplete: (a: unknown) => void;
}) => {
  const sd = puzzle.spotdiff;
  const [taps, setTaps] = useState<number[]>([]);
  const [hits, setHits] = useState<Set<number>>(new Set());
  const [wrong, setWrong] = useState<Set<number>>(new Set());
  const tap = (i: number) => {
    if (hits.has(i)) return;
    const nextTaps = [...taps, i];
    setTaps(nextTaps);
    if (sd.a[i] !== sd.b[i]) {
      const nextHits = new Set(hits).add(i);
      setHits(nextHits);
      showToast(`Difference ${nextHits.size}/5!`);
      if (nextHits.size === 5) onComplete(nextTaps);
    } else {
      setWrong(new Set(wrong).add(i));
      showToast('Same in both — that tap counts!');
    }
  };
  const scene = (cells: string[], tappable: boolean) => (
    <div className="grid bg-white rounded-xl p-1.5 shadow" style={{ gridTemplateColumns: `repeat(${sd.cols}, 1fr)`, width: 'min(92vw, 330px)' }}>
      {cells.map((emoji, i) => (
        <button
          key={i}
          disabled={!tappable}
          onClick={() => tap(i)}
          className={`aspect-square text-xl rounded ${tappable ? 'cursor-pointer' : ''} ${
            hits.has(i) ? 'ring-4 ring-green-500 bg-green-100' : wrong.has(i) && tappable ? 'bg-red-100 opacity-60' : ''
          }`}
        >
          {emoji}
        </button>
      ))}
    </div>
  );
  return (
    <div className="grid gap-2 justify-items-center">
      <p className="text-sm">Find 5 differences — tap them in the bottom picture · taps: <b>{taps.length}</b> · par 5</p>
      {scene(sd.a, false)}
      <p className="text-xs opacity-70">▼ tap differences here ▼</p>
      {scene(sd.b, true)}
    </div>
  );
};

// ---------- Connect the dots ----------
const ConnectDotsGame = ({
  puzzle,
  onComplete,
}: {
  puzzle: Extract<Puzzle, { kind: 'connectdots' }>;
  onComplete: (a: unknown) => void;
}) => {
  const cd = puzzle.connectdots;
  const [taps, setTaps] = useState<number[]>([]);
  const [next, setNext] = useState(1);
  const tap = (n: number) => {
    const nextTaps = [...taps, n];
    setTaps(nextTaps);
    if (n === next) {
      if (n === cd.points.length) onComplete(nextTaps);
      else setNext(n + 1);
    } else {
      showToast(`Tap ${next} next — that tap counts!`);
    }
  };
  const done = next - 1;
  return (
    <div className="grid gap-3 justify-items-center">
      <p className="text-sm">Connect 1 → {cd.points.length} to reveal the {cd.name} · taps: <b>{taps.length}</b> · par {cd.optimal}</p>
      <div className="relative bg-white rounded-xl shadow" style={{ width: 'min(92vw, 360px)', aspectRatio: '1' }}>
        <svg viewBox="0 0 100 100" className="absolute inset-0 w-full h-full">
          {cd.points.slice(0, done).map((p, i) => {
            const q = cd.points[(i + 1) % cd.points.length]!;
            if (i === done - 1 && done < cd.points.length) return null;
            return <line key={i} x1={p[0]} y1={p[1]} x2={q[0]} y2={q[1]} stroke="#2563eb" strokeWidth="1.2" />;
          })}
        </svg>
        {cd.points.map(([px, py], i) => (
          <button
            key={i}
            onClick={() => tap(i + 1)}
            className={`absolute w-7 h-7 -ml-3.5 -mt-3.5 rounded-full text-xs font-black cursor-pointer shadow ${
              i + 1 < next ? 'bg-green-500 text-white' : i + 1 === next ? 'bg-orange-500 text-white animate-pulse' : 'bg-slate-800 text-white'
            }`}
            style={{ left: `${px}%`, top: `${py}%` }}
          >
            {i + 1}
          </button>
        ))}
      </div>
    </div>
  );
};

// ---------- Odd one out ----------
const OddOneOutGame = ({
  puzzle,
  onComplete,
}: {
  puzzle: Extract<Puzzle, { kind: 'oddoneout' }>;
  onComplete: (a: unknown) => void;
}) => {
  const p = puzzle.oddoneout;
  const [round, setRound] = useState(0);
  const [taps, setTaps] = useState<number[][]>(p.rounds.map(() => []));
  const [wrong, setWrong] = useState<Set<number>>(new Set());
  const cells = p.rounds[round]!.cells;
  const counts = new Map<string, number>();
  for (const c of cells) counts.set(c, (counts.get(c) ?? 0) + 1);
  const oddEmoji = cells.find((c) => counts.get(c) === 1);
  const total = taps.reduce((sum, r) => sum + r.length, 0);
  const tap = (i: number) => {
    if (wrong.has(i)) return;
    const nextTaps = taps.map((r, ri) => (ri === round ? [...r, i] : r));
    setTaps(nextTaps);
    if (cells[i] === oddEmoji) {
      showToast(`Found it! Round ${round + 1}/3 ✓`);
      if (round === p.rounds.length - 1) onComplete(nextTaps);
      else { setRound(round + 1); setWrong(new Set()); }
    } else {
      setWrong(new Set(wrong).add(i));
      showToast('Not that one — that tap counts!');
    }
  };
  return (
    <div className="grid gap-3 justify-items-center">
      <p className="text-sm">Round {round + 1}/3 · tap the one that&apos;s different · taps: <b>{total}</b> · par {p.optimal}</p>
      <div className="grid bg-white rounded-xl p-1.5 shadow" style={{ gridTemplateColumns: `repeat(${p.cols}, 1fr)`, width: 'min(92vw, 330px)' }}>
        {cells.map((emoji, i) => (
          <button
            key={i}
            onClick={() => tap(i)}
            className={`aspect-square text-2xl rounded cursor-pointer ${wrong.has(i) ? 'opacity-30 bg-red-100' : 'hover:bg-amber-100'}`}
          >
            {emoji}
          </button>
        ))}
      </div>
    </div>
  );
};

// ---------- Memory match ----------
const MemoryMatchGame = ({
  puzzle,
  onComplete,
}: {
  puzzle: Extract<Puzzle, { kind: 'memorymatch' }>;
  onComplete: (a: unknown) => void;
}) => {
  const p = puzzle.memorymatch;
  const [flips, setFlips] = useState<number[]>([]);
  const [open, setOpen] = useState<number[]>([]);
  const [matched, setMatched] = useState<Set<number>>(new Set());
  const [locked, setLocked] = useState(false);
  const tap = (i: number) => {
    if (locked || matched.has(i) || open.includes(i)) return;
    const nextFlips = [...flips, i];
    setFlips(nextFlips);
    if (open.length === 0) { setOpen([i]); return; }
    const first = open[0]!;
    if (p.deck[first] === p.deck[i]) {
      const nextMatched = new Set(matched).add(first).add(i);
      setMatched(nextMatched);
      setOpen([]);
      showToast(`Pair found! ${nextMatched.size / 2}/8`);
      if (nextMatched.size === p.deck.length) onComplete(nextFlips);
    } else {
      setOpen([first, i]);
      setLocked(true);
      setTimeout(() => { setOpen([]); setLocked(false); }, 750);
    }
  };
  return (
    <div className="grid gap-3 justify-items-center">
      <p className="text-sm">Flip two cards, find 8 pairs · tries: <b>{Math.ceil(flips.length / 2)}</b> · par {p.optimal}</p>
      <div className="grid gap-1.5" style={{ gridTemplateColumns: `repeat(${p.cols}, 1fr)`, width: 'min(92vw, 320px)' }}>
        {p.deck.map((emoji, i) => {
          const faceUp = matched.has(i) || open.includes(i);
          return (
            <button
              key={i}
              onClick={() => tap(i)}
              aria-label={faceUp ? emoji : 'face down card'}
              className={`aspect-square text-3xl rounded-xl shadow cursor-pointer ${
                matched.has(i) ? 'bg-green-200' : faceUp ? 'bg-white' : 'bg-slate-800 hover:bg-slate-700'
              }`}
            >
              {faceUp ? emoji : '📖'}
            </button>
          );
        })}
      </div>
    </div>
  );
};

// ---------- Mini sudoku ----------
const SudokuGame = ({
  puzzle,
  onComplete,
}: {
  puzzle: Extract<Puzzle, { kind: 'sudoku' }>;
  onComplete: (a: unknown) => void;
}) => {
  const p = puzzle.sudoku;
  const [grid, setGrid] = useState<number[]>([...p.givens]);
  const [selected, setSelected] = useState<number | null>(null);
  const [placements, setPlacements] = useState<Placement[]>([]);
  const isSolved = (g: number[]) => {
    const groups: number[][] = [];
    for (let r = 0; r < 4; r++) groups.push([0, 1, 2, 3].map((c) => g[r * 4 + c]!));
    for (let c = 0; c < 4; c++) groups.push([0, 1, 2, 3].map((r) => g[r * 4 + c]!));
    for (const br of [0, 2]) for (const bc of [0, 2])
      groups.push([0, 1, 2, 3].map((k) => g[(br + Math.floor(k / 2)) * 4 + bc + (k % 2)]!));
    return groups.every((grp) => [...grp].sort().join('') === '1234');
  };
  const place = (v: number) => {
    if (selected === null || grid[selected] === v) return;
    const nextGrid = [...grid];
    nextGrid[selected] = v;
    const nextPlacements = [...placements, { i: selected, v }];
    setGrid(nextGrid);
    setPlacements(nextPlacements);
    if (nextGrid.every((cell) => cell !== 0)) {
      if (isSolved(nextGrid)) onComplete(nextPlacements);
      else showToast('Full, but some numbers clash — keep fixing!');
    }
  };
  return (
    <div className="grid gap-3 justify-items-center">
      <p className="text-sm">Every row, column and box needs 1–4 · placements: <b>{placements.length}</b> · par {p.optimal}</p>
      <div className="grid bg-white rounded-xl p-1.5 shadow" style={{ gridTemplateColumns: 'repeat(4, 1fr)', width: 'min(92vw, 300px)' }}>
        {grid.map((v, i) => {
          const given = p.givens[i] !== 0;
          const r = Math.floor(i / 4);
          const c = i % 4;
          return (
            <button
              key={i}
              disabled={given}
              onClick={() => setSelected(i)}
              className={`aspect-square text-2xl rounded ${given ? 'font-black bg-slate-100' : 'font-bold text-blue-700 cursor-pointer'} ${
                selected === i ? 'ring-4 ring-orange-500 bg-amber-100' : ''
              }`}
              style={{
                borderRight: c === 1 ? '3px solid #334155' : undefined,
                borderBottom: r === 1 ? '3px solid #334155' : undefined,
              }}
            >
              {v || ''}
            </button>
          );
        })}
      </div>
      <div className="flex gap-2">
        {[1, 2, 3, 4].map((v) => (
          <button
            key={v}
            onClick={() => place(v)}
            className="w-14 h-14 bg-slate-800 hover:bg-slate-700 text-white text-2xl font-black rounded-xl cursor-pointer"
          >
            {v}
          </button>
        ))}
      </div>
      <p className="text-xs opacity-70">Tap an empty box, then tap a number</p>
    </div>
  );
};

// ---------- Picture puzzle ----------
const PictureTilesGame = ({
  puzzle,
  onComplete,
}: {
  puzzle: Extract<Puzzle, { kind: 'picturetiles' }>;
  onComplete: (a: unknown) => void;
}) => {
  const p = puzzle.picturetiles;
  const [tiles, setTiles] = useState<string[]>([...p.tiles]);
  const [selected, setSelected] = useState<number | null>(null);
  const [swaps, setSwaps] = useState<[number, number][]>([]);
  const tap = (i: number) => {
    if (selected === null) { setSelected(i); return; }
    if (selected === i) { setSelected(null); return; }
    const nextTiles = [...tiles];
    [nextTiles[selected], nextTiles[i]] = [nextTiles[i]!, nextTiles[selected]!];
    const nextSwaps: [number, number][] = [...swaps, [selected, i]];
    setTiles(nextTiles);
    setSwaps(nextSwaps);
    setSelected(null);
    if (nextTiles.every((t, ti) => t === p.target[ti])) onComplete(nextSwaps);
  };
  return (
    <div className="grid gap-3 justify-items-center">
      <p className="text-sm">Tap two tiles to swap them into the picture · swaps: <b>{swaps.length}</b> · par {p.optimal}</p>
      <div className="flex items-center gap-3">
        <div className="grid bg-white rounded-lg p-1 shadow" style={{ gridTemplateColumns: 'repeat(3, 1fr)', width: '84px' }}>
          {p.target.map((emoji, i) => (
            <span key={i} className="aspect-square grid place-items-center text-lg">{emoji}</span>
          ))}
        </div>
        <span className="text-xs opacity-70">← make this picture</span>
      </div>
      <div className="grid gap-1.5" style={{ gridTemplateColumns: 'repeat(3, 1fr)', width: 'min(92vw, 300px)' }}>
        {tiles.map((emoji, i) => (
          <button
            key={i}
            onClick={() => tap(i)}
            className={`aspect-square text-4xl rounded-xl shadow cursor-pointer ${
              selected === i ? 'bg-orange-300 ring-4 ring-orange-500' : tiles[i] === p.target[i] ? 'bg-green-200' : 'bg-white hover:bg-amber-100'
            }`}
          >
            {emoji}
          </button>
        ))}
      </div>
    </div>
  );
};

// ---------- Word scramble ----------
const WordScrambleGame = ({
  puzzle,
  onComplete,
}: {
  puzzle: Extract<Puzzle, { kind: 'wordscramble' }>;
  onComplete: (a: unknown) => void;
}) => {
  const p = puzzle.wordscramble;
  const [round, setRound] = useState(0);
  const [taps, setTaps] = useState<number[][]>(p.rounds.map(() => []));
  const [used, setUsed] = useState<Set<number>>(new Set());
  const [built, setBuilt] = useState('');
  const current = p.rounds[round]!;
  const total = taps.reduce((sum, r) => sum + r.length, 0);
  const tap = (i: number) => {
    if (used.has(i)) return;
    const nextTaps = taps.map((r, ri) => (ri === round ? [...r, i] : r));
    setTaps(nextTaps);
    if (current.scrambled[i] === current.word[built.length]) {
      const nextBuilt = built + current.scrambled[i];
      const nextUsed = new Set(used).add(i);
      setUsed(nextUsed);
      setBuilt(nextBuilt);
      if (nextBuilt === current.word) {
        showToast(`${current.clue} ${current.word} ✓`);
        if (round === p.rounds.length - 1) onComplete(nextTaps);
        else { setRound(round + 1); setUsed(new Set()); setBuilt(''); }
      }
    } else {
      showToast('Wrong letter — that tap counts!');
    }
  };
  return (
    <div className="grid gap-3 justify-items-center">
      <p className="text-sm">Word {round + 1}/3 · unscramble the {current.clue} · taps: <b>{total}</b> · par {p.optimal}</p>
      <p className="text-4xl">{current.clue}</p>
      <div className="flex gap-1.5">
        {[...current.word].map((_, i) => (
          <span
            key={i}
            className={`w-10 h-12 grid place-items-center text-2xl font-black rounded-lg shadow ${built[i] ? 'bg-green-500 text-white' : 'bg-white text-slate-300'}`}
          >
            {built[i] ?? '_'}
          </span>
        ))}
      </div>
      <div className="flex flex-wrap gap-1.5 justify-center max-w-sm">
        {[...current.scrambled].map((letter, i) => (
          <button
            key={i}
            disabled={used.has(i)}
            onClick={() => tap(i)}
            className={`w-11 h-11 text-xl font-black rounded-lg shadow cursor-pointer disabled:opacity-30 disabled:cursor-default ${
              used.has(i) ? 'bg-slate-300' : 'bg-slate-800 text-white hover:bg-slate-700'
            }`}
          >
            {letter}
          </button>
        ))}
      </div>
    </div>
  );
};

// ---------- Color by number ----------
const ColorByNumberGame = ({
  puzzle,
  onComplete,
}: {
  puzzle: Extract<Puzzle, { kind: 'colorbynumber' }>;
  onComplete: (a: unknown) => void;
}) => {
  const p = puzzle.colorbynumber;
  const [color, setColor] = useState(1);
  const [painted, setPainted] = useState<number[]>(new Array(p.cells.length).fill(0));
  const [paints, setPaints] = useState<Placement[]>([]);
  const tap = (i: number) => {
    if (p.cells[i] === 0 || painted[i] === color) return;
    const nextPainted = [...painted];
    nextPainted[i] = color;
    const nextPaints = [...paints, { i, v: color }];
    setPainted(nextPainted);
    setPaints(nextPaints);
    if (p.cells.every((c, ci) => c === 0 || nextPainted[ci] === c)) onComplete(nextPaints);
  };
  return (
    <div className="grid gap-3 justify-items-center">
      <p className="text-sm">Paint the {p.name} {p.emoji} — match each number · paints: <b>{paints.length}</b> · par {p.optimal}</p>
      <div className="flex gap-2">
        {COLOR_PALETTE.map((c, i) => (
          <button
            key={c.name}
            onClick={() => setColor(i + 1)}
            aria-label={`${i + 1} ${c.name}`}
            className={`w-14 h-14 rounded-full text-xl font-black text-white shadow cursor-pointer ${
              color === i + 1 ? 'ring-4 ring-slate-800 scale-110' : ''
            }`}
            style={{ backgroundColor: c.hex }}
          >
            {i + 1}
          </button>
        ))}
      </div>
      <div className="grid bg-white rounded-xl p-1.5 shadow" style={{ gridTemplateColumns: `repeat(${p.cols}, 1fr)`, width: 'min(92vw, 340px)' }}>
        {p.cells.map((cell, i) => (
          <button
            key={i}
            disabled={cell === 0}
            onClick={() => tap(i)}
            className={`aspect-square rounded text-sm font-bold ${cell === 0 ? 'bg-slate-50' : 'cursor-pointer text-slate-700'}`}
            style={painted[i] ? { backgroundColor: COLOR_PALETTE[painted[i]! - 1]!.hex, color: '#fff' } : undefined}
          >
            {cell === 0 ? '' : painted[i] === cell ? '✓' : cell}
          </button>
        ))}
      </div>
    </div>
  );
};

// ---------- App ----------
export const App = () => {
  const [phase, setPhase] = useState<Phase>('loading');
  const [init, setInit] = useState<InitResponse | null>(null);
  const [score, setScore] = useState<number | null>(null);
  const [rank, setRank] = useState<number | null>(null);
  const [streak, setStreak] = useState(0);
  const [attempt, setAttempt] = useState(0);
  const [note, setNote] = useState('');
  const [commentState, setCommentState] = useState<'idle' | 'posting' | 'done'>('idle');
  const [subscribed, setSubscribed] = useState(false);

  useEffect(() => {
    void (async () => {
      try {
        const res = await fetch('/api/init');
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = (await res.json()) as InitResponse;
        setInit(data);
        setStreak(data.streak);
        if (data.yourScoreToday !== null) {
          setScore(data.yourScoreToday);
          setRank(data.rank);
          if (data.commented) setCommentState('done');
          setPhase('done');
        } else setPhase('playing');
      } catch {
        setPhase('error');
      }
    })();
  }, []);

  const submit = useCallback(
    async (actions: unknown) => {
      if (!init) return;
      setPhase('submitting');
      try {
        const res = await fetch('/api/submit', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ actions }),
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = (await res.json()) as SubmitResponse;
        setScore(data.score);
        setRank(data.rank);
        setStreak(data.streak);
        setCommentState(data.commented ? 'done' : 'idle');
        setInit({
          ...init,
          playersToday: data.playersToday,
          dailyLeaderboard: data.dailyLeaderboard,
          allTimeLeaderboard: data.allTimeLeaderboard,
          subredditName: data.subredditName,
          globalBest: data.globalBest,
          yourBest: data.yourBest,
          histogram: data.histogram,
          commented: data.commented,
          podiumPost: data.podiumPost,
        });
        setPhase('done');
      } catch {
        showToast('Could not submit your solution.');
        setPhase('playing');
        setAttempt((a) => a + 1);
      }
    },
    [init]
  );

  const commentScore = async () => {
    setCommentState('posting');
    try {
      const res = await fetch('/api/comment-score', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ note }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      setCommentState('done');
      showToast('Score commented!');
    } catch {
      setCommentState('idle');
      showToast('Could not comment — use Copy result below instead.');
    }
  };
  const subscribe = async () => {
    try {
      const res = await fetch('/api/subscribe', { method: 'POST' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      setSubscribed(true);
      showToast('Subscribed!');
    } catch {
      showToast('Subscribe failed — join from the subreddit page.');
    }
  };
  const copyText = (text: string, toast: string) => {
    void navigator.clipboard.writeText(text).then(() => showToast(toast)).catch(() => showToast('Copy failed on this device.'));
  };

  const shell = (children: ReactNode) => (
    <div className="min-h-screen bg-amber-100 text-slate-900 flex flex-col items-center px-4 py-6 gap-4">
      <h1 className="text-3xl font-black tracking-tight text-center">📖 Daily Activity Puzzle</h1>
      {children}
    </div>
  );

  if (phase === 'loading') return shell(<p className="opacity-80">Opening today&apos;s page…</p>);
  if (phase === 'error' || !init) return shell(<p>Something went wrong. Close and reopen the post.</p>);

  const p = init.puzzle;
  const header = (
    <p className="text-sm opacity-80 text-center">
      {init.day} · <b>{KIND_NAMES[p.kind]}</b> · {init.playersToday} played today · 🔥 {streak}-day streak
      <br />Lower score wins · par {p.optimal}
    </p>
  );

  if (phase === 'playing' || phase === 'submitting') {
    return shell(
      <>
        {header}
        <div key={attempt} className={phase === 'submitting' ? 'opacity-50 pointer-events-none' : ''}>
          {p.kind === 'maze' && <MazeGame maze={p.maze} onComplete={submit} />}
          {p.kind === 'oddoneout' && <OddOneOutGame puzzle={p} onComplete={submit} />}
          {p.kind === 'wordsearch' && <WordSearchGame puzzle={p} onComplete={submit} />}
          {p.kind === 'memorymatch' && <MemoryMatchGame puzzle={p} onComplete={submit} />}
          {p.kind === 'spotdiff' && <SpotDiffGame puzzle={p} onComplete={submit} />}
          {p.kind === 'sudoku' && <SudokuGame puzzle={p} onComplete={submit} />}
          {p.kind === 'connectdots' && <ConnectDotsGame puzzle={p} onComplete={submit} />}
          {p.kind === 'picturetiles' && <PictureTilesGame puzzle={p} onComplete={submit} />}
          {p.kind === 'wordscramble' && <WordScrambleGame puzzle={p} onComplete={submit} />}
          {p.kind === 'colorbynumber' && <ColorByNumberGame puzzle={p} onComplete={submit} />}
        </div>
        {phase === 'submitting' && <p>Scoring…</p>}
        <p className="text-sm opacity-70">🔒 Leaderboard unlocks after you play today</p>
      </>
    );
  }

  const s = score!;
  return shell(
    <>
      {header}
      <div className="w-full max-w-md bg-yellow-400 rounded-3xl p-3 sm:p-4">
        <div className="bg-amber-50 rounded-3xl p-4 sm:p-5 grid gap-3">
          <div className="grid grid-cols-3 text-center">
            <div>
              <p className="text-[11px] font-bold tracking-widest text-slate-500">GLOBAL BEST</p>
              <p className="text-3xl font-black">{init.globalBest || '—'}</p>
            </div>
            <div>
              <p className="text-[11px] font-bold tracking-widest text-indigo-400">YOUR BEST</p>
              <p className="text-3xl font-black text-blue-600">{init.yourBest || '—'}</p>
            </div>
            <div>
              <p className="text-[11px] font-bold tracking-widest text-slate-500">YOUR SCORE</p>
              <p className="text-3xl font-black text-blue-600">{s}</p>
            </div>
          </div>
          {init.globalBest > 0 && s <= init.globalBest && (
            <div className="bg-amber-100 text-amber-800 font-bold text-center rounded-xl px-3 py-2">
              You got the Global Best Score! 🏆
            </div>
          )}
          {podiumPlace(rank) && (
            <p className="text-center font-bold">{PODIUM_MEDALS[rank! - 1]} You are {podiumPlace(rank)} today!</p>
          )}
          <div className="flex items-end gap-2 h-28 pt-4" aria-label="Score distribution today">
            {init.histogram.map((bucket) => {
              const max = Math.max(...init.histogram.map((b) => b.count), 1);
              return (
                <div key={bucket.label} className="flex-1 flex flex-col items-center justify-end h-full gap-1">
                  {bucket.isYou && <span className="bg-black text-white text-[10px] font-bold rounded px-1.5 py-0.5">YOU</span>}
                  <span className="text-xs text-slate-500">{bucket.count}</span>
                  <div
                    className={`w-full rounded-t-md ${bucket.isYou ? 'bg-blue-600' : 'bg-slate-300'}`}
                    style={{ height: `${Math.max((bucket.count / max) * 56, bucket.count ? 10 : 3)}px` }}
                  />
                  <span className={`text-[11px] ${bucket.isYou ? 'text-blue-600 font-bold' : 'text-slate-500'}`}>{bucket.label}</span>
                </div>
              );
            })}
          </div>
          <button
            onClick={() => void subscribe()}
            disabled={subscribed}
            className="bg-orange-600 hover:bg-orange-500 disabled:bg-green-600 text-white font-black tracking-wide rounded-full px-4 py-3 cursor-pointer disabled:cursor-default"
          >
            {subscribed ? '✓ SUBSCRIBED' : `SUBSCRIBE TO R/${(init.subredditName || 'PUZZLES').toUpperCase()}`}
          </button>
          <input
            value={note}
            onChange={(e) => setNote(e.target.value.slice(0, 280))}
            placeholder="Add an optional comment..."
            disabled={commentState !== 'idle'}
            className="bg-slate-100 rounded-xl px-4 py-3 placeholder:text-slate-400 outline-none focus:ring-2 focus:ring-blue-500 disabled:opacity-60"
          />
          <button
            onClick={() => void commentScore()}
            disabled={commentState !== 'idle'}
            className={`font-black tracking-wide rounded-full px-4 py-3 cursor-pointer disabled:cursor-default ${
              commentState === 'done' ? 'bg-green-600 text-white' : 'bg-black text-white hover:bg-slate-800'
            }`}
          >
            {commentState === 'done' ? '✓ COMMENTED!' : commentState === 'posting' ? 'COMMENTING…' : 'COMMENT MY SCORE'}
          </button>
          <p className="text-center text-xs text-slate-500">This will post a public comment from your Reddit account.</p>
        </div>
      </div>
      <button
        className="bg-slate-800 text-white font-bold rounded-full px-6 py-2.5 cursor-pointer"
        onClick={() => { setAttempt((a) => a + 1); setPhase('playing'); }}
      >
        ↻ Play again — beat {s}
      </button>
      <div className="w-full max-w-sm bg-white/80 rounded-2xl p-4 shadow grid gap-2 text-center">
        <p className="font-bold">🏆 Today&apos;s podium</p>
        <ol className="space-y-1 text-sm text-left">
          {['1st', '2nd', '3rd'].map((place, i) => {
            const row = init.dailyLeaderboard[i];
            return (
              <li key={place} className="flex justify-between">
                <span>{PODIUM_MEDALS[i]} {place}{row ? ` — u/${row.username}` : ' — still open!'}</span>
                {row && <span>{row.score}</span>}
              </li>
            );
          })}
        </ol>
        <button
          disabled
          className="bg-slate-200 text-slate-500 font-bold rounded-full px-6 py-2 cursor-not-allowed shadow"
          title="Podium post unlocks 24h after the day closes"
        >
          🔒 Podium post unlocks {init.podiumPost.todayUnlockDay}
        </button>
        <p className="text-xs opacity-70">Final podium posts 24h after the day closes — no early spoilers.</p>
        {init.podiumPost.entries.length > 0 && (
          <button
            className="bg-white hover:bg-amber-100 font-bold rounded-full px-6 py-2 cursor-pointer shadow"
            onClick={() => copyText(
              podiumPostText(init.podiumPost.day, init.podiumPost.kind, init.podiumPost.entries),
              'Final podium copied — paste it as a new post!'
            )}
          >
            🏆 Copy final podium post ({init.podiumPost.day})
          </button>
        )}
        <button
          className="text-sm underline cursor-pointer"
          onClick={() => copyText(`📖 Daily Activity Puzzle ${init.day} — ${KIND_NAMES[p.kind]}: score ${s} (par ${p.optimal}). Comment your score below 👇`, 'Result copied — paste it in the comments!')}
        >
          📋 Copy result (fallback)
        </button>
      </div>
      <p className="text-sm opacity-80">New puzzle tomorrow — {KIND_NAMES[nextKind(p.kind)]} day 📖</p>
      <Board title="🏆 Today" rows={init.dailyLeaderboard} me={init.username} />
      <Board title={`👑 Best ${KIND_NAMES[p.kind]} ever`} rows={init.allTimeLeaderboard} me={init.username} />
    </>
  );
};

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);

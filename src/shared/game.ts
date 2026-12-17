// Daily Activity Puzzle — pure logic shared client/server/tests.
// Rotates 10 activity-book puzzles by UTC day. Score = actions used,
// lower wins; every puzzle has a known par (optimal).

export type PuzzleKind =
  | 'maze' | 'oddoneout' | 'wordsearch' | 'memorymatch' | 'spotdiff'
  | 'sudoku' | 'connectdots' | 'picturetiles' | 'wordscramble' | 'colorbynumber';
export const KIND_NAMES: Record<PuzzleKind, string> = {
  maze: 'Maze',
  oddoneout: 'Odd One Out',
  wordsearch: 'Word Search',
  memorymatch: 'Memory Match',
  spotdiff: 'Spot the Difference',
  sudoku: 'Mini Sudoku',
  connectdots: 'Connect the Dots',
  picturetiles: 'Picture Puzzle',
  wordscramble: 'Word Scramble',
  colorbynumber: 'Color by Number',
};
export const KIND_EMOJI: Record<PuzzleKind, string> = {
  maze: '🐰', oddoneout: '👀', wordsearch: '🔤', memorymatch: '🃏',
  spotdiff: '🔍', sudoku: '🔢', connectdots: '✏️', picturetiles: '🧩',
  wordscramble: '🔀', colorbynumber: '🎨',
};
export const PUZZLE_KINDS: PuzzleKind[] = [
  'maze', 'oddoneout', 'wordsearch', 'memorymatch', 'spotdiff',
  'sudoku', 'connectdots', 'picturetiles', 'wordscramble', 'colorbynumber',
];
export function nextKind(kind: PuzzleKind): PuzzleKind {
  return PUZZLE_KINDS[(PUZZLE_KINDS.indexOf(kind) + 1) % PUZZLE_KINDS.length]!;
}

export function dayKey(date: Date): string {
  return date.toISOString().slice(0, 10);
}
export function previousDayKey(date: Date): string {
  return dayKey(new Date(date.getTime() - 86_400_000));
}
export function kindForDay(day: string): PuzzleKind {
  const days = Math.floor(Date.parse(`${day}T00:00:00Z`) / 86_400_000);
  const n = PUZZLE_KINDS.length;
  return PUZZLE_KINDS[((days % n) + n) % n]!;
}

function hashSeed(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}
export function seededRng(seed: string): () => number {
  let a = hashSeed(seed);
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function shuffle<T>(arr: T[], rng: () => number): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
}

// ---------- Maze (11x11, DFS-carved) ----------
export const MAZE_N = 11;
export type Maze = { n: number; right: boolean[][]; bottom: boolean[][]; optimal: number };
export function mazeForDay(day: string): Maze {
  const rng = seededRng(`maze:${day}`);
  const n = MAZE_N;
  const right = Array.from({ length: n }, () => Array(n).fill(true));
  const bottom = Array.from({ length: n }, () => Array(n).fill(true));
  const seen = Array.from({ length: n }, () => Array(n).fill(false));
  const stack: [number, number][] = [[0, 0]];
  seen[0]![0] = true;
  while (stack.length) {
    const [x, y] = stack[stack.length - 1]!;
    const dirs = shuffle([[1, 0], [-1, 0], [0, 1], [0, -1]] as [number, number][], rng)
      .filter(([dx, dy]) => x + dx >= 0 && x + dx < n && y + dy >= 0 && y + dy < n && !seen[y + dy]![x + dx]);
    if (!dirs.length) { stack.pop(); continue; }
    const [dx, dy] = dirs[0]!;
    if (dx === 1) right[y]![x] = false;
    if (dx === -1) right[y]![x - 1] = false;
    if (dy === 1) bottom[y]![x] = false;
    if (dy === -1) bottom[y - 1]![x] = false;
    seen[y + dy]![x + dx] = true;
    stack.push([x + dx, y + dy]);
  }
  return { n, right, bottom, optimal: mazeOptimal({ n, right, bottom, optimal: 0 }) };
}
export function mazeCanMove(m: Maze, x: number, y: number, dx: number, dy: number): boolean {
  if (dx === 1) return x < m.n - 1 && !m.right[y]![x];
  if (dx === -1) return x > 0 && !m.right[y]![x - 1];
  if (dy === 1) return y < m.n - 1 && !m.bottom[y]![x];
  if (dy === -1) return y > 0 && !m.bottom[y - 1]![x];
  return false;
}
function mazeOptimal(m: Maze): number {
  const dist = Array.from({ length: m.n }, () => Array(m.n).fill(-1));
  dist[0]![0] = 0;
  const queue: [number, number][] = [[0, 0]];
  while (queue.length) {
    const [x, y] = queue.shift()!;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      if (mazeCanMove(m, x, y, dx, dy) && dist[y + dy]![x + dx] === -1) {
        dist[y + dy]![x + dx] = dist[y]![x] + 1;
        queue.push([x + dx, y + dy]);
      }
    }
  }
  return dist[m.n - 1]![m.n - 1];
}
/** Path = list of [x,y] from start to goal. Returns steps or null. */
export function verifyMaze(m: Maze, path: unknown): number | null {
  if (!Array.isArray(path) || path.length < 2 || path.length > 500) return null;
  const p = path as [number, number][];
  if (p[0]![0] !== 0 || p[0]![1] !== 0) return null;
  for (let i = 1; i < p.length; i++) {
    const [x, y] = p[i - 1]!;
    const [nx, ny] = p[i]!;
    if (![x, y, nx, ny].every(Number.isInteger)) return null;
    if (!mazeCanMove(m, x, y, nx - x, ny - y)) return null;
  }
  const last = p[p.length - 1]!;
  return last[0] === m.n - 1 && last[1] === m.n - 1 ? p.length - 1 : null;
}

// ---------- Word search (10x10, 6 words, H/V) ----------
export const WS_N = 10;
const WORD_SETS: string[][] = [
  ['ROCKET', 'PLANET', 'COMET', 'ORBIT', 'STAR', 'MOON'],
  ['TIGER', 'PANDA', 'ZEBRA', 'KOALA', 'OTTER', 'MOOSE'],
  ['PIZZA', 'MANGO', 'LEMON', 'BREAD', 'HONEY', 'GRAPE'],
  ['OCEAN', 'RIVER', 'BEACH', 'WAVE', 'SHELL', 'CORAL'],
  ['GUITAR', 'PIANO', 'DRUMS', 'FLUTE', 'BANJO', 'CELLO'],
  ['CASTLE', 'KNIGHT', 'CROWN', 'SWORD', 'TOWER', 'QUEST'],
  ['GARDEN', 'FLOWER', 'SEEDS', 'LEAF', 'BLOOM', 'RAIN'],
];
export type WordSearch = { n: number; grid: string[]; words: string[]; optimal: number };
export function wordSearchForDay(day: string): WordSearch {
  const rng = seededRng(`wordsearch:${day}`);
  const words = WORD_SETS[Math.floor(rng() * WORD_SETS.length)]!;
  for (let attempt = 0; attempt < 200; attempt++) {
    const grid: (string | null)[][] = Array.from({ length: WS_N }, () => Array(WS_N).fill(null));
    let ok = true;
    for (const word of shuffle(words, rng)) {
      let placed = false;
      for (let t = 0; t < 100 && !placed; t++) {
        const horiz = rng() < 0.5;
        const x = Math.floor(rng() * (horiz ? WS_N - word.length + 1 : WS_N));
        const y = Math.floor(rng() * (horiz ? WS_N : WS_N - word.length + 1));
        let fits = true;
        for (let i = 0; i < word.length; i++) {
          const c = grid[horiz ? y : y + i]![horiz ? x + i : x];
          if (c && c !== word[i]) fits = false;
        }
        if (!fits) continue;
        for (let i = 0; i < word.length; i++) grid[horiz ? y : y + i]![horiz ? x + i : x] = word[i]!;
        placed = true;
      }
      if (!placed) { ok = false; break; }
    }
    if (!ok) continue;
    const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
    return {
      n: WS_N,
      grid: grid.map((row) => row.map((c) => c ?? letters[Math.floor(rng() * 26)]).join('')),
      words,
      optimal: words.length,
    };
  }
  throw new Error('word search generation failed');
}
export type Selection = { x1: number; y1: number; x2: number; y2: number };
export function selectionWord(ws: WordSearch, s: Selection): string | null {
  const dx = Math.sign(s.x2 - s.x1);
  const dy = Math.sign(s.y2 - s.y1);
  if ((dx !== 0 && dy !== 0) || (dx === 0 && dy === 0)) return null;
  const len = Math.max(Math.abs(s.x2 - s.x1), Math.abs(s.y2 - s.y1)) + 1;
  let out = '';
  for (let i = 0; i < len; i++) {
    const x = s.x1 + dx * i;
    const y = s.y1 + dy * i;
    if (x < 0 || y < 0 || x >= ws.n || y >= ws.n) return null;
    out += ws.grid[y]![x];
  }
  const reversed = [...out].reverse().join('');
  return ws.words.includes(out) ? out : ws.words.includes(reversed) ? reversed : null;
}
/** Returns selections used if all words found, else null. */
export function verifyWordSearch(ws: WordSearch, selections: unknown): number | null {
  if (!Array.isArray(selections) || selections.length < ws.words.length || selections.length > 100) return null;
  const found = new Set<string>();
  for (const s of selections as Selection[]) {
    if (!s || ![s.x1, s.y1, s.x2, s.y2].every(Number.isInteger)) return null;
    const w = selectionWord(ws, s);
    if (w) found.add(w);
  }
  return found.size === ws.words.length ? selections.length : null;
}

// ---------- Spot the difference (6x5 emoji scenes, 5 changes) ----------
export const SPOT_COLS = 6;
export const SPOT_ROWS = 5;
export const SPOT_DIFFS = 5;
const SCENE_EMOJI = ['🌳', '🏠', '🚗', '🐶', '🌻', '☁️', '🦋', '🍎', '⭐', '🐱', '🚲', '🎈', '🐦', '🌙', '🍄', '🐢', '🦆', '🌈', '⚽', '🎁'];
export type SpotDiff = { cols: number; rows: number; a: string[]; b: string[]; diffs: number[]; optimal: number };
export function spotDiffForDay(day: string): SpotDiff {
  const rng = seededRng(`spotdiff:${day}`);
  const a = Array.from({ length: SPOT_COLS * SPOT_ROWS }, () => SCENE_EMOJI[Math.floor(rng() * SCENE_EMOJI.length)]!);
  const idx = shuffle(a.map((_, i) => i), rng).slice(0, SPOT_DIFFS).sort((x, y) => x - y);
  const b = [...a];
  for (const i of idx) {
    let e = a[i]!;
    while (e === a[i]) e = SCENE_EMOJI[Math.floor(rng() * SCENE_EMOJI.length)]!;
    b[i] = e;
  }
  return { cols: SPOT_COLS, rows: SPOT_ROWS, a, b, diffs: idx, optimal: SPOT_DIFFS };
}
/** Taps = cell indices tapped in scene B, in order. Returns taps if all diffs found. */
export function verifySpotDiff(sd: SpotDiff, taps: unknown): number | null {
  if (!Array.isArray(taps) || taps.length < SPOT_DIFFS || taps.length > 100) return null;
  if (!taps.every((t) => Number.isInteger(t) && t >= 0 && t < sd.a.length)) return null;
  const hit = new Set((taps as number[]).filter((t) => sd.diffs.includes(t)));
  return hit.size === SPOT_DIFFS ? taps.length : null;
}

// ---------- Connect the dots ----------
const SHAPES: { name: string; emoji: string; points: [number, number][] }[] = [
  { name: 'Star', emoji: '⭐', points: [[50, 5], [61, 38], [96, 38], [68, 59], [79, 92], [50, 71], [21, 92], [32, 59], [4, 38], [39, 38]] },
  { name: 'House', emoji: '🏠', points: [[50, 8], [88, 40], [76, 40], [76, 90], [58, 90], [58, 62], [42, 62], [42, 90], [24, 90], [24, 40], [12, 40]] },
  { name: 'Rocket', emoji: '🚀', points: [[50, 4], [66, 30], [66, 62], [84, 84], [64, 78], [58, 94], [42, 94], [36, 78], [16, 84], [34, 62], [34, 30]] },
  { name: 'Heart', emoji: '❤️', points: [[50, 92], [16, 58], [8, 34], [22, 14], [42, 16], [50, 30], [58, 16], [78, 14], [92, 34], [84, 58]] },
  { name: 'Boat', emoji: '⛵', points: [[50, 6], [50, 58], [82, 58], [72, 84], [28, 84], [18, 58], [42, 58], [42, 26]] },
  { name: 'Crown', emoji: '👑', points: [[10, 82], [10, 34], [32, 56], [50, 22], [68, 56], [90, 34], [90, 82]] },
];
export type ConnectDots = { name: string; emoji: string; points: [number, number][]; optimal: number };
export function connectDotsForDay(day: string): ConnectDots {
  const rng = seededRng(`connectdots:${day}`);
  const shape = SHAPES[Math.floor(rng() * SHAPES.length)]!;
  return { ...shape, optimal: shape.points.length };
}
/** Taps = dot numbers tapped (1-based). Wrong taps allowed; must complete 1..N in order. */
export function verifyConnectDots(cd: ConnectDots, taps: unknown): number | null {
  const n = cd.points.length;
  if (!Array.isArray(taps) || taps.length < n || taps.length > 200) return null;
  if (!taps.every((t) => Number.isInteger(t) && t >= 1 && t <= n)) return null;
  let expect = 1;
  for (const t of taps as number[]) if (t === expect) expect++;
  return expect === n + 1 && taps[taps.length - 1] === n ? taps.length : null;
}

// ---------- Odd one out (3 rounds, 5x5) ----------
export const ODD_COLS = 5;
export const ODD_ROUNDS = 3;
const ODD_PAIRS: [string, string][] = [
  ['😀', '😃'], ['⭐', '🌟'], ['🌕', '🌝'], ['🍋', '🍊'], ['🔴', '🟠'],
  ['🌻', '🌼'], ['🍓', '🍒'], ['🐱', '🦁'], ['🍎', '🍐'], ['🐶', '🐺'],
];
export type OddOneOut = { cols: number; rounds: { cells: string[]; odd: number }[]; optimal: number };
export function oddOneOutForDay(day: string): OddOneOut {
  const rng = seededRng(`oddoneout:${day}`);
  const pairs = shuffle(ODD_PAIRS, rng).slice(0, ODD_ROUNDS);
  const rounds = pairs.map(([a, b]) => {
    const [base, oddEmoji] = rng() < 0.5 ? [a, b] : [b, a];
    const odd = Math.floor(rng() * ODD_COLS * ODD_COLS);
    const cells = Array.from({ length: ODD_COLS * ODD_COLS }, (_, i) => (i === odd ? oddEmoji : base));
    return { cells, odd };
  });
  return { cols: ODD_COLS, rounds, optimal: ODD_ROUNDS };
}
/** Taps per round; last tap of each round must be the odd cell. */
export function verifyOddOneOut(p: OddOneOut, taps: unknown): number | null {
  if (!Array.isArray(taps) || taps.length !== p.rounds.length) return null;
  let total = 0;
  for (let r = 0; r < p.rounds.length; r++) {
    const round = taps[r] as unknown;
    if (!Array.isArray(round) || round.length < 1) return null;
    if (!round.every((t) => Number.isInteger(t) && t >= 0 && t < p.rounds[r]!.cells.length)) return null;
    if (round[round.length - 1] !== p.rounds[r]!.odd) return null;
    total += round.length;
  }
  return total <= 100 ? total : null;
}

// ---------- Memory match (4x4, 8 pairs) ----------
const MEMORY_EMOJI = ['🍎', '🚀', '🐶', '🌻', '⚽', '🎸', '🍕', '🦋', '🐢', '🌙', '🍓', '🚗'];
export type MemoryMatch = { cols: number; deck: string[]; optimal: number };
export function memoryMatchForDay(day: string): MemoryMatch {
  const rng = seededRng(`memorymatch:${day}`);
  const faces = shuffle(MEMORY_EMOJI, rng).slice(0, 8);
  return { cols: 4, deck: shuffle([...faces, ...faces], rng), optimal: 8 };
}
/** Flips = card indices in order. Score = pair attempts. */
export function verifyMemoryMatch(p: MemoryMatch, flips: unknown): number | null {
  if (!Array.isArray(flips) || flips.length < 16 || flips.length > 200 || flips.length % 2 !== 0) return null;
  if (!flips.every((f) => Number.isInteger(f) && f >= 0 && f < p.deck.length)) return null;
  const matched = new Set<number>();
  for (let i = 0; i < flips.length; i += 2) {
    const a = flips[i] as number;
    const b = flips[i + 1] as number;
    if (a === b || matched.has(a) || matched.has(b)) return null;
    if (p.deck[a] === p.deck[b]) { matched.add(a); matched.add(b); }
  }
  return matched.size === p.deck.length ? flips.length / 2 : null;
}

// ---------- Mini sudoku (4x4, unique solution) ----------
export type Sudoku = { givens: number[]; solution: number[]; optimal: number };
function sudokuSolutions(grid: number[], cap: number): number {
  const i = grid.indexOf(0);
  if (i === -1) return 1;
  const r = Math.floor(i / 4);
  const c = i % 4;
  let count = 0;
  for (let v = 1; v <= 4 && count < cap; v++) {
    let ok = true;
    for (let k = 0; k < 4; k++) {
      if (grid[r * 4 + k] === v || grid[k * 4 + c] === v) ok = false;
      const br = Math.floor(r / 2) * 2 + Math.floor(k / 2);
      const bc = Math.floor(c / 2) * 2 + (k % 2);
      if (grid[br * 4 + bc] === v) ok = false;
    }
    if (!ok) continue;
    grid[i] = v;
    count += sudokuSolutions(grid, cap - count);
    grid[i] = 0;
  }
  return count;
}
export function sudokuForDay(day: string): Sudoku {
  const rng = seededRng(`sudoku:${day}`);
  const symbols = shuffle([1, 2, 3, 4], rng);
  const swapPair = (arr: number[]) => (rng() < 0.5 ? [arr[1]!, arr[0]!, arr[3]!, arr[2]!] : arr);
  const rows = rng() < 0.5 ? [...swapPair([0, 1, 2, 3]).slice(2), ...swapPair([0, 1, 2, 3]).slice(0, 2)] : swapPair([0, 1, 2, 3]);
  const cols = rng() < 0.5 ? [...swapPair([0, 1, 2, 3]).slice(2), ...swapPair([0, 1, 2, 3]).slice(0, 2)] : swapPair([0, 1, 2, 3]);
  const solution = rows.flatMap((r) =>
    cols.map((c) => symbols[(2 * (r % 2) + Math.floor(r / 2) + c) % 4]!)
  );
  const givens = [...solution];
  let blanks = 0;
  for (const i of shuffle(givens.map((_, i) => i), rng)) {
    if (blanks >= 8) break;
    const keep = givens[i]!;
    givens[i] = 0;
    if (sudokuSolutions([...givens], 2) === 1) blanks++;
    else givens[i] = keep;
  }
  return { givens, solution, optimal: blanks };
}
export type Placement = { i: number; v: number };
/** Placements in order; only blank cells, final grid must be the solution. */
export function verifySudoku(p: Sudoku, placements: unknown): number | null {
  if (!Array.isArray(placements) || placements.length < p.optimal || placements.length > 100) return null;
  const grid = [...p.givens];
  for (const pl of placements as Placement[]) {
    if (!pl || !Number.isInteger(pl.i) || !Number.isInteger(pl.v)) return null;
    if (pl.i < 0 || pl.i >= 16 || pl.v < 1 || pl.v > 4 || p.givens[pl.i] !== 0) return null;
    grid[pl.i] = pl.v;
  }
  return grid.every((v, i) => v === p.solution[i]) ? placements.length : null;
}

// ---------- Picture puzzle (3x3 swap tiles) ----------
const TILE_SCENES: string[][] = [
  ['☀️', '☁️', '🦋', '🌳', '🏠', '🌻', '🐶', '🍎', '🌈'],
  ['🌙', '⭐', '🦉', '🌲', '⛺', '🔥', '🦊', '🍄', '🌌'],
  ['🐠', '🐙', '🦀', '🌊', '⛵', '🐚', '🦈', '🪸', '🏝️'],
  ['🚀', '🪐', '👽', '🌍', '☄️', '🛸', '🌕', '🔭', '✨'],
];
export type PictureTiles = { cols: number; tiles: string[]; target: string[]; optimal: number };
export function minSwaps(tiles: string[], target: string[]): number {
  const pos = new Map(target.map((t, i) => [t, i]));
  const perm = tiles.map((t) => pos.get(t)!);
  const seen = new Array(perm.length).fill(false);
  let swaps = 0;
  for (let i = 0; i < perm.length; i++) {
    if (seen[i] || perm[i] === i) { seen[i] = true; continue; }
    let len = 0;
    let j = i;
    while (!seen[j]) { seen[j] = true; j = perm[j]!; len++; }
    swaps += len - 1;
  }
  return swaps;
}
export function pictureTilesForDay(day: string): PictureTiles {
  const rng = seededRng(`picturetiles:${day}`);
  const target = TILE_SCENES[Math.floor(rng() * TILE_SCENES.length)]!;
  let tiles = shuffle(target, rng);
  while (minSwaps(tiles, target) < 4) tiles = shuffle(target, rng);
  return { cols: 3, tiles, target, optimal: minSwaps(tiles, target) };
}
/** Swaps = [i, j] pairs; replay must end in target order. */
export function verifyPictureTiles(p: PictureTiles, swaps: unknown): number | null {
  if (!Array.isArray(swaps) || swaps.length < p.optimal || swaps.length > 100) return null;
  const tiles = [...p.tiles];
  for (const s of swaps as [number, number][]) {
    if (!Array.isArray(s) || s.length !== 2) return null;
    const [i, j] = s;
    if (![i, j].every((v) => Number.isInteger(v) && v >= 0 && v < tiles.length) || i === j) return null;
    [tiles[i], tiles[j]] = [tiles[j]!, tiles[i]!];
  }
  return tiles.every((t, i) => t === p.target[i]) ? swaps.length : null;
}

// ---------- Word scramble (3 words, tap letters in order) ----------
const SCRAMBLE_WORDS: { clue: string; word: string }[] = [
  { clue: '🍎', word: 'APPLE' }, { clue: '🍌', word: 'BANANA' },
  { clue: '🍊', word: 'ORANGE' }, { clue: '🚀', word: 'ROCKET' },
  { clue: '🪐', word: 'PLANET' }, { clue: '🐯', word: 'TIGER' },
  { clue: '🐼', word: 'PANDA' }, { clue: '🎸', word: 'GUITAR' },
  { clue: '🏰', word: 'CASTLE' }, { clue: '🌻', word: 'GARDEN' },
  { clue: '🐉', word: 'DRAGON' }, { clue: '🧙', word: 'WIZARD' },
  { clue: '🤖', word: 'ROBOT' }, { clue: '🍕', word: 'PIZZA' },
  { clue: '🍋', word: 'LEMON' }, { clue: '🥭', word: 'MANGO' },
  { clue: '🦓', word: 'ZEBRA' }, { clue: '🐨', word: 'KOALA' },
];
export type WordScramble = {
  rounds: { clue: string; word: string; scrambled: string }[];
  optimal: number;
};
export function wordScrambleForDay(day: string): WordScramble {
  const rng = seededRng(`wordscramble:${day}`);
  const rounds = shuffle(SCRAMBLE_WORDS, rng).slice(0, 3).map(({ clue, word }) => {
    let scrambled = shuffle([...word], rng).join('');
    while (scrambled === word) scrambled = shuffle([...word], rng).join('');
    return { clue, word, scrambled };
  });
  return { rounds, optimal: rounds.reduce((sum, r) => sum + r.word.length, 0) };
}
/** Tile taps per round; correct letters advance, wrong taps count. */
export function verifyWordScramble(p: WordScramble, taps: unknown): number | null {
  if (!Array.isArray(taps) || taps.length !== p.rounds.length) return null;
  let total = 0;
  for (let r = 0; r < p.rounds.length; r++) {
    const round = taps[r] as unknown;
    const { word, scrambled } = p.rounds[r]!;
    if (!Array.isArray(round) || round.length < word.length) return null;
    if (!round.every((t) => Number.isInteger(t) && t >= 0 && t < scrambled.length)) return null;
    const used = new Set<number>();
    let expect = 0;
    for (const t of round as number[]) {
      if (used.has(t)) return null;
      if (scrambled[t] === word[expect]) { used.add(t); expect++; }
    }
    if (expect !== word.length) return null;
    total += round.length;
  }
  return total <= 200 ? total : null;
}

// ---------- Color by number (6x6, 3 colors) ----------
export const COLOR_PALETTE = [
  { name: 'Red', hex: '#ef4444' },
  { name: 'Blue', hex: '#3b82f6' },
  { name: 'Yellow', hex: '#facc15' },
] as const;
const COLOR_PATTERNS: { name: string; emoji: string; rows: string[] }[] = [
  { name: 'Heart', emoji: '❤️', rows: ['110011', '112211', '111111', '011110', '001100', '000000'] },
  { name: 'Butterfly', emoji: '🦋', rows: ['110011', '111111', '112211', '011110', '110011', '100001'] },
  { name: 'Flower', emoji: '🌻', rows: ['011110', '112211', '112211', '011110', '003300', '033330'] },
  { name: 'Rocket', emoji: '🚀', rows: ['001100', '012210', '011110', '011110', '211112', '003300'] },
  { name: 'House', emoji: '🏠', rows: ['001100', '011110', '111111', '123321', '123321', '122221'] },
];
export type ColorByNumber = {
  name: string; emoji: string; cols: number; cells: number[]; optimal: number;
};
export function colorByNumberForDay(day: string): ColorByNumber {
  const rng = seededRng(`colorbynumber:${day}`);
  const pattern = COLOR_PATTERNS[Math.floor(rng() * COLOR_PATTERNS.length)]!;
  const remap = shuffle([1, 2, 3], rng);
  const cells = pattern.rows.flatMap((row) =>
    [...row].map((ch) => (ch === '0' ? 0 : remap[Number(ch) - 1]!))
  );
  return {
    name: pattern.name, emoji: pattern.emoji, cols: 6, cells,
    optimal: cells.filter((c) => c > 0).length,
  };
}
/** Paints = {i, c} in order; final painting must match the numbers. */
export function verifyColorByNumber(p: ColorByNumber, paints: unknown): number | null {
  if (!Array.isArray(paints) || paints.length < p.optimal || paints.length > 200) return null;
  const painted = new Array(p.cells.length).fill(0);
  for (const pl of paints as Placement[]) {
    if (!pl || !Number.isInteger(pl.i) || !Number.isInteger(pl.v)) return null;
    if (pl.i < 0 || pl.i >= p.cells.length || pl.v < 1 || pl.v > 3 || p.cells[pl.i] === 0) return null;
    painted[pl.i] = pl.v;
  }
  return p.cells.every((c, i) => c === 0 || painted[i] === c) ? paints.length : null;
}

// ---------- Unified ----------
export type Puzzle =
  | { kind: 'maze'; maze: Maze; optimal: number }
  | { kind: 'oddoneout'; oddoneout: OddOneOut; optimal: number }
  | { kind: 'wordsearch'; wordsearch: WordSearch; optimal: number }
  | { kind: 'memorymatch'; memorymatch: MemoryMatch; optimal: number }
  | { kind: 'spotdiff'; spotdiff: SpotDiff; optimal: number }
  | { kind: 'sudoku'; sudoku: Sudoku; optimal: number }
  | { kind: 'connectdots'; connectdots: ConnectDots; optimal: number }
  | { kind: 'picturetiles'; picturetiles: PictureTiles; optimal: number }
  | { kind: 'wordscramble'; wordscramble: WordScramble; optimal: number }
  | { kind: 'colorbynumber'; colorbynumber: ColorByNumber; optimal: number };

export function puzzleForDay(day: string): Puzzle {
  switch (kindForDay(day)) {
    case 'maze': { const maze = mazeForDay(day); return { kind: 'maze', maze, optimal: maze.optimal }; }
    case 'oddoneout': { const oddoneout = oddOneOutForDay(day); return { kind: 'oddoneout', oddoneout, optimal: oddoneout.optimal }; }
    case 'wordsearch': { const wordsearch = wordSearchForDay(day); return { kind: 'wordsearch', wordsearch, optimal: wordsearch.optimal }; }
    case 'memorymatch': { const memorymatch = memoryMatchForDay(day); return { kind: 'memorymatch', memorymatch, optimal: memorymatch.optimal }; }
    case 'spotdiff': { const spotdiff = spotDiffForDay(day); return { kind: 'spotdiff', spotdiff, optimal: spotdiff.optimal }; }
    case 'sudoku': { const sudoku = sudokuForDay(day); return { kind: 'sudoku', sudoku, optimal: sudoku.optimal }; }
    case 'connectdots': { const connectdots = connectDotsForDay(day); return { kind: 'connectdots', connectdots, optimal: connectdots.optimal }; }
    case 'picturetiles': { const picturetiles = pictureTilesForDay(day); return { kind: 'picturetiles', picturetiles, optimal: picturetiles.optimal }; }
    case 'wordscramble': { const wordscramble = wordScrambleForDay(day); return { kind: 'wordscramble', wordscramble, optimal: wordscramble.optimal }; }
    case 'colorbynumber': { const colorbynumber = colorByNumberForDay(day); return { kind: 'colorbynumber', colorbynumber, optimal: colorbynumber.optimal }; }
  }
}
export function verifyPuzzle(p: Puzzle, actions: unknown): number | null {
  switch (p.kind) {
    case 'maze': return verifyMaze(p.maze, actions);
    case 'oddoneout': return verifyOddOneOut(p.oddoneout, actions);
    case 'wordsearch': return verifyWordSearch(p.wordsearch, actions);
    case 'memorymatch': return verifyMemoryMatch(p.memorymatch, actions);
    case 'spotdiff': return verifySpotDiff(p.spotdiff, actions);
    case 'sudoku': return verifySudoku(p.sudoku, actions);
    case 'connectdots': return verifyConnectDots(p.connectdots, actions);
    case 'picturetiles': return verifyPictureTiles(p.picturetiles, actions);
    case 'wordscramble': return verifyWordScramble(p.wordscramble, actions);
    case 'colorbynumber': return verifyColorByNumber(p.colorbynumber, actions);
  }
}

export function nextStreak(lastPlayedDay: string | null, streak: number, today: string): number {
  if (lastPlayedDay === today) return streak;
  const yesterday = previousDayKey(new Date(`${today}T12:00:00Z`));
  return lastPlayedDay === yesterday ? streak + 1 : 1;
}

export type HistogramBucket = { label: string; count: number; isYou: boolean };
export function scoreHistogram(scores: number[], yourScore: number | null, optimal: number): HistogramBucket[] {
  const edges = [optimal, optimal + 3, optimal + 7, optimal + 12];
  const labels = [`≤${optimal}`, `${optimal + 1}–${edges[1]}`, `${edges[1]! + 1}–${edges[2]}`, `${edges[2]! + 1}–${edges[3]}`, `${edges[3]! + 1}+`];
  const bucketOf = (s: number) => {
    const i = edges.findIndex((e) => s <= e);
    return i === -1 ? 4 : i;
  };
  const counts = labels.map(() => 0);
  for (const s of scores) counts[bucketOf(s)]!++;
  const you = yourScore === null ? -1 : bucketOf(yourScore);
  return labels.map((label, i) => ({ label, count: counts[i]!, isYou: i === you }));
}

export function addDays(day: string, n: number): string {
  return dayKey(new Date(Date.parse(`${day}T00:00:00Z`) + n * 86_400_000));
}
/** Podium post unlocks 24h after the puzzle day closes (UTC):
 *  day D closes at D+1 00:00, so its podium post unlocks on D+2. */
export function podiumUnlockDay(day: string): string {
  return addDays(day, 2);
}
export function isPodiumPostUnlocked(day: string, today: string): boolean {
  return today >= podiumUnlockDay(day);
}
/** Most recent day whose podium post is unlocked today. */
export function unlockedPodiumDay(today: string): string {
  return addDays(today, -2);
}

export const PODIUM_MEDALS = ['🥇', '🥈', '🥉'] as const;
export const PODIUM_PLACES = ['1st', '2nd', '3rd'] as const;
export function podiumPlace(rank: number | null | undefined): string | null {
  if (!rank || rank < 1 || rank > 3) return null;
  return PODIUM_PLACES[rank - 1]!;
}

export const MAX_COMMENT_NOTE = 280;
export function sanitizeCommentNote(note: unknown): string {
  if (typeof note !== 'string') return '';
  return note.replace(/@everyone|@here/gi, '').trim().slice(0, MAX_COMMENT_NOTE);
}

export function scoreCommentText(
  day: string, kind: PuzzleKind, score: number, optimal: number,
  streak: number, rank: number | null | undefined, note?: unknown
): string {
  const place = podiumPlace(rank);
  const rankLine = place
    ? `\n${PODIUM_MEDALS[rank! - 1]} ${place} place today — can anyone beat it?`
    : rank ? `\nRank #${rank} today — can you beat me?` : '\nCan you beat me?';
  const clean = sanitizeCommentNote(note);
  const base = `📖 Daily Activity Puzzle ${day} — ${KIND_NAMES[kind]}\nScore ${score} (par ${optimal}) · 🔥 ${streak}-day streak${rankLine}\nComment your score below 👇`;
  return clean ? `${base}\n\n${clean}` : base;
}

export function podiumPostText(day: string, kind: PuzzleKind, entries: { username: string; score: number }[]): string {
  const lines = PODIUM_PLACES.map((place, i) => {
    const e = entries[i];
    return e ? `${PODIUM_MEDALS[i]} ${place} — u/${e.username} · ${e.score}` : `${PODIUM_MEDALS[i]} ${place} — still open, play today to claim it!`;
  });
  return [`🏆 Daily Activity Puzzle podium — ${day} (${KIND_NAMES[kind]})`, '', ...lines, '', 'Lower score wins. Play today and comment your score 👇'].join('\n');
}

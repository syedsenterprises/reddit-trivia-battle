// Daily Activity Puzzle — pure logic shared client/server/tests.
// Rotates 4 activity-book puzzles by UTC day: maze, word search,
// spot the difference, connect the dots. Score = actions used, lower wins.

export type PuzzleKind = 'maze' | 'wordsearch' | 'spotdiff' | 'connectdots';
export const KIND_NAMES: Record<PuzzleKind, string> = {
  maze: 'Maze',
  wordsearch: 'Word Search',
  spotdiff: 'Spot the Difference',
  connectdots: 'Connect the Dots',
};
const KINDS: PuzzleKind[] = ['maze', 'wordsearch', 'spotdiff', 'connectdots'];

export function dayKey(date: Date): string {
  return date.toISOString().slice(0, 10);
}
export function previousDayKey(date: Date): string {
  return dayKey(new Date(date.getTime() - 86_400_000));
}
export function kindForDay(day: string): PuzzleKind {
  const days = Math.floor(Date.parse(`${day}T00:00:00Z`) / 86_400_000);
  return KINDS[((days % 4) + 4) % 4]!;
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

// ---------- Unified ----------
export type Puzzle =
  | { kind: 'maze'; maze: Maze; optimal: number }
  | { kind: 'wordsearch'; wordsearch: WordSearch; optimal: number }
  | { kind: 'spotdiff'; spotdiff: SpotDiff; optimal: number }
  | { kind: 'connectdots'; connectdots: ConnectDots; optimal: number };

export function puzzleForDay(day: string): Puzzle {
  switch (kindForDay(day)) {
    case 'maze': { const maze = mazeForDay(day); return { kind: 'maze', maze, optimal: maze.optimal }; }
    case 'wordsearch': { const wordsearch = wordSearchForDay(day); return { kind: 'wordsearch', wordsearch, optimal: wordsearch.optimal }; }
    case 'spotdiff': { const spotdiff = spotDiffForDay(day); return { kind: 'spotdiff', spotdiff, optimal: spotdiff.optimal }; }
    case 'connectdots': { const connectdots = connectDotsForDay(day); return { kind: 'connectdots', connectdots, optimal: connectdots.optimal }; }
  }
}
export function verifyPuzzle(p: Puzzle, actions: unknown): number | null {
  switch (p.kind) {
    case 'maze': return verifyMaze(p.maze, actions);
    case 'wordsearch': return verifyWordSearch(p.wordsearch, actions);
    case 'spotdiff': return verifySpotDiff(p.spotdiff, actions);
    case 'connectdots': return verifyConnectDots(p.connectdots, actions);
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

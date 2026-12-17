import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  PUZZLE_KINDS,
  colorByNumberForDay,
  connectDotsForDay,
  kindForDay,
  mazeCanMove,
  mazeForDay,
  memoryMatchForDay,
  minSwaps,
  nextKind,
  nextStreak,
  isPodiumPostUnlocked,
  oddOneOutForDay,
  pictureTilesForDay,
  podiumUnlockDay,
  unlockedPodiumDay,
  podiumPlace,
  podiumPostText,
  puzzleForDay,
  sanitizeCommentNote,
  scoreCommentText,
  scoreHistogram,
  selectionWord,
  spotDiffForDay,
  sudokuForDay,
  verifyColorByNumber,
  verifyConnectDots,
  verifyMaze,
  verifyMemoryMatch,
  verifyOddOneOut,
  verifyPictureTiles,
  verifyPuzzle,
  verifySpotDiff,
  verifySudoku,
  verifyWordScramble,
  verifyWordSearch,
  wordScrambleForDay,
  wordSearchForDay,
} from './game.ts';

const DAYS = Array.from({ length: 28 }, (_, i) => `2026-12-${String(i + 1).padStart(2, '0')}`);

test('puzzle kind rotates daily through all ten', () => {
  assert.equal(PUZZLE_KINDS.length, 10);
  const kinds = DAYS.slice(0, 20).map(kindForDay);
  assert.equal(new Set(kinds).size, 10);
  for (let i = 1; i < kinds.length; i++) assert.notEqual(kinds[i], kinds[i - 1]);
  assert.equal(kindForDay('2026-12-18'), kindForDay('2026-12-28')); // 10-day cycle
  assert.equal(nextKind(kindForDay('2026-12-18')), kindForDay('2026-12-19'));
});

test('maze: deterministic, solvable, optimal path verifies, wall-crossing rejected', () => {
  for (const day of DAYS) {
    const m = mazeForDay(day);
    assert.deepEqual(m, mazeForDay(day));
    assert.ok(m.optimal >= 10, `${day} optimal ${m.optimal}`);
    // BFS reconstruct an optimal path
    const prev = new Map<string, string>();
    const queue: [number, number][] = [[0, 0]];
    prev.set('0,0', '');
    while (queue.length) {
      const [x, y] = queue.shift()!;
      if (x === m.n - 1 && y === m.n - 1) break;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
        const nx = x + dx, ny = y + dy;
        if (mazeCanMove(m, x, y, dx, dy) && !prev.has(`${nx},${ny}`)) {
          prev.set(`${nx},${ny}`, `${x},${y}`);
          queue.push([nx, ny]);
        }
      }
    }
    const path: [number, number][] = [];
    let cur = `${m.n - 1},${m.n - 1}`;
    while (cur) {
      const [x, y] = cur.split(',').map(Number) as [number, number];
      path.unshift([x, y]);
      cur = prev.get(cur)!;
    }
    assert.equal(verifyMaze(m, path), m.optimal);
    assert.equal(verifyMaze(m, [[0, 0], [5, 5]]), null); // teleport
    assert.equal(verifyMaze(m, path.slice(0, -1)), null); // not at goal
  }
});

test('word search: all words placed, selections verify, junk rejected', () => {
  for (const day of DAYS) {
    const ws = wordSearchForDay(day);
    assert.equal(ws.words.length, 6);
    // find each word by scanning rows/cols
    const selections = ws.words.map((word) => {
      for (let y = 0; y < ws.n; y++)
        for (let x = 0; x < ws.n; x++)
          for (const [dx, dy] of [[1, 0], [0, 1], [-1, 0], [0, -1]] as const) {
            const s = { x1: x, y1: y, x2: x + dx * (word.length - 1), y2: y + dy * (word.length - 1) };
            if (selectionWord(ws, s) === word) return s;
          }
      throw new Error(`word ${word} not placed on ${day}`);
    });
    assert.equal(verifyWordSearch(ws, selections), 6);
    assert.equal(verifyWordSearch(ws, selections.slice(0, 5)), null);
    assert.equal(verifyWordSearch(ws, [...selections, { x1: 0, y1: 0, x2: 0, y2: 1 }]), 7); // extra tap counts
  }
});

test('spot difference: exactly 5 diffs, taps verify', () => {
  for (const day of DAYS) {
    const sd = spotDiffForDay(day);
    assert.equal(sd.diffs.length, 5);
    sd.a.forEach((e, i) => assert.equal(e !== sd.b[i], sd.diffs.includes(i)));
    assert.equal(verifySpotDiff(sd, sd.diffs), 5);
    assert.equal(verifySpotDiff(sd, [0, ...sd.diffs]), 6); // wrong tap counts
    assert.equal(verifySpotDiff(sd, sd.diffs.slice(0, 4)), null);
  }
});

test('connect dots: in-order verifies, mistakes count, incomplete rejected', () => {
  for (const day of DAYS) {
    const cd = connectDotsForDay(day);
    const n = cd.points.length;
    const perfect = Array.from({ length: n }, (_, i) => i + 1);
    assert.equal(verifyConnectDots(cd, perfect), n);
    assert.equal(verifyConnectDots(cd, [2, ...perfect]), n + 1);
    assert.equal(verifyConnectDots(cd, perfect.slice(0, -1)), null);
    assert.equal(verifyConnectDots(cd, [...perfect].reverse()), null);
  }
});

test('odd one out: 3 rounds, exactly one different, taps verify', () => {
  for (const day of DAYS) {
    const p = oddOneOutForDay(day);
    assert.deepEqual(p, oddOneOutForDay(day));
    assert.equal(p.rounds.length, 3);
    for (const round of p.rounds) {
      const oddEmoji = round.cells[round.odd]!;
      assert.equal(round.cells.filter((c) => c === oddEmoji).length, 1);
    }
    const perfect = p.rounds.map((r) => [r.odd]);
    assert.equal(verifyOddOneOut(p, perfect), 3);
    const wrongFirst = (p.rounds[0]!.odd + 1) % 25;
    assert.equal(verifyOddOneOut(p, [[wrongFirst, ...perfect[0]!], perfect[1], perfect[2]]), 4);
    assert.equal(verifyOddOneOut(p, perfect.slice(0, 2)), null);
    assert.equal(verifyOddOneOut(p, [[wrongFirst], perfect[1], perfect[2]]), null);
  }
});

test('memory match: 8 pairs, perfect flips verify, junk rejected', () => {
  for (const day of DAYS) {
    const p = memoryMatchForDay(day);
    assert.deepEqual(p, memoryMatchForDay(day));
    assert.equal(p.deck.length, 16);
    const byFace = new Map<string, number[]>();
    p.deck.forEach((face, i) => byFace.set(face, [...(byFace.get(face) ?? []), i]));
    assert.equal(byFace.size, 8);
    const perfect = [...byFace.values()].flat();
    assert.equal(verifyMemoryMatch(p, perfect), 8);
    // one wasted attempt first: flip two different faces, then perfect
    const a = perfect[0]!;
    const b = perfect[2]!;
    assert.equal(verifyMemoryMatch(p, [a, b, ...perfect]), 9);
    assert.equal(verifyMemoryMatch(p, perfect.slice(0, 14)), null); // incomplete
    assert.equal(verifyMemoryMatch(p, [a, a, ...perfect.slice(2)]), null); // same card twice
    assert.equal(verifyMemoryMatch(p, [...perfect, perfect[0], perfect[1]]), null); // already matched
  }
});

test('mini sudoku: valid unique puzzle, placements verify', () => {
  for (const day of DAYS) {
    const p = sudokuForDay(day);
    assert.deepEqual(p, sudokuForDay(day));
    assert.ok(p.optimal >= 6 && p.optimal <= 8, `${day} blanks ${p.optimal}`);
    // solution is a valid sudoku and matches givens
    for (let r = 0; r < 4; r++)
      assert.equal([...p.solution.slice(r * 4, r * 4 + 4)].sort().join(''), '1234');
    p.givens.forEach((v, i) => { if (v !== 0) assert.equal(v, p.solution[i]); });
    const perfect = p.givens.flatMap((v, i) => (v === 0 ? [{ i, v: p.solution[i]! }] : []));
    assert.equal(verifySudoku(p, perfect), p.optimal);
    // wrong placement then fix counts extra
    const first = perfect[0]!;
    const wrong = { i: first.i, v: (first.v % 4) + 1 };
    assert.equal(verifySudoku(p, [wrong, ...perfect]), p.optimal + 1);
    assert.equal(verifySudoku(p, perfect.slice(0, -1)), null);
    const givenIdx = p.givens.findIndex((v) => v !== 0);
    assert.equal(verifySudoku(p, [...perfect, { i: givenIdx, v: 1 }]), null); // given locked
  }
});

test('picture puzzle: min swaps par, swap replay verifies', () => {
  for (const day of DAYS) {
    const p = pictureTilesForDay(day);
    assert.deepEqual(p, pictureTilesForDay(day));
    assert.ok(p.optimal >= 4, `${day} optimal ${p.optimal}`);
    assert.equal(minSwaps(p.target, p.target), 0);
    // greedily swap each wrong tile home: achieves par
    const tiles = [...p.tiles];
    const swaps: [number, number][] = [];
    for (let i = 0; i < tiles.length; i++) {
      if (tiles[i] === p.target[i]) continue;
      const j = tiles.indexOf(p.target[i]!);
      [tiles[i], tiles[j]] = [tiles[j]!, tiles[i]!];
      swaps.push([i, j]);
    }
    assert.equal(swaps.length, p.optimal);
    assert.equal(verifyPictureTiles(p, swaps), p.optimal);
    assert.equal(verifyPictureTiles(p, swaps.slice(0, -1)), null);
    assert.equal(verifyPictureTiles(p, [[0, 0], ...swaps]), null);
  }
});

test('word scramble: 3 words, letter taps verify, mistakes count', () => {
  for (const day of DAYS) {
    const p = wordScrambleForDay(day);
    assert.deepEqual(p, wordScrambleForDay(day));
    assert.equal(p.rounds.length, 3);
    const perfect = p.rounds.map(({ word, scrambled }) => {
      assert.notEqual(scrambled, word);
      assert.equal([...scrambled].sort().join(''), [...word].sort().join(''));
      const used = new Set<number>();
      return [...word].map((letter) => {
        const i = [...scrambled].findIndex((l, li) => l === letter && !used.has(li));
        used.add(i);
        return i;
      });
    });
    assert.equal(verifyWordScramble(p, perfect), p.optimal);
    // wrong first letter (a tile that is not the first letter) counts
    const wrongTile = [...p.rounds[0]!.scrambled].findIndex((l) => l !== p.rounds[0]!.word[0]);
    assert.equal(verifyWordScramble(p, [[wrongTile, ...perfect[0]!], perfect[1], perfect[2]]), p.optimal + 1);
    assert.equal(verifyWordScramble(p, perfect.slice(0, 2)), null);
    assert.equal(verifyWordScramble(p, [perfect[0]!.slice(0, -1), perfect[1], perfect[2]]), null);
  }
});

test('color by number: pattern paints verify, wrong color counts', () => {
  for (const day of DAYS) {
    const p = colorByNumberForDay(day);
    assert.deepEqual(p, colorByNumberForDay(day));
    assert.equal(p.cells.length, 36);
    assert.ok(p.cells.every((c) => c >= 0 && c <= 3));
    assert.ok(p.optimal > 10, `${day} optimal ${p.optimal}`);
    const perfect = p.cells.flatMap((c, i) => (c > 0 ? [{ i, v: c }] : []));
    assert.equal(verifyColorByNumber(p, perfect), p.optimal);
    const first = perfect[0]!;
    assert.equal(verifyColorByNumber(p, [{ i: first.i, v: (first.v % 3) + 1 }, ...perfect]), p.optimal + 1);
    assert.equal(verifyColorByNumber(p, perfect.slice(0, -1)), null);
    const blankIdx = p.cells.findIndex((c) => c === 0);
    if (blankIdx >= 0) assert.equal(verifyColorByNumber(p, [...perfect, { i: blankIdx, v: 1 }]), null);
  }
});

test('unified puzzleForDay + verifyPuzzle dispatch', () => {
  for (const day of DAYS.slice(0, 20)) {
    const p = puzzleForDay(day);
    assert.equal(p.kind, kindForDay(day));
    assert.ok(p.optimal > 0);
    assert.equal(verifyPuzzle(p, 'junk'), null);
    assert.equal(verifyPuzzle(p, []), null);
  }
});

test('histogram, streaks, podium, comment text', () => {
  const hist = scoreHistogram([10, 11, 25], 11, 10);
  assert.equal(hist[0]!.count, 1);
  assert.ok(hist[1]!.isYou);
  assert.equal(nextStreak('2026-12-17', 4, '2026-12-18'), 5);
  assert.equal(nextStreak(null, 0, '2026-12-18'), 1);
  assert.equal(podiumPlace(1), '1st');
  assert.equal(podiumPlace(9), null);
  const text = scoreCommentText('2026-12-18', 'maze', 10, 10, 3, 1, ' gg @everyone ');
  assert.match(text, /Maze/);
  assert.match(text, /🥇 1st place/);
  assert.doesNotMatch(text, /@everyone/);
  assert.equal(sanitizeCommentNote('x'.repeat(500)).length, 280);
  assert.match(podiumPostText('2026-12-18', 'maze', [{ username: 'alice', score: 10 }]), /🥇 1st — u\/alice · 10/);
});

test('podium post unlocks only 24h after day close', () => {
  // 18 Dec puzzle closes 19 Dec 00:00 UTC; +24h = 20 Dec.
  assert.equal(podiumUnlockDay('2026-12-18'), '2026-12-20');
  assert.equal(isPodiumPostUnlocked('2026-12-18', '2026-12-18'), false);
  assert.equal(isPodiumPostUnlocked('2026-12-18', '2026-12-19'), false);
  assert.equal(isPodiumPostUnlocked('2026-12-18', '2026-12-20'), true);
  assert.equal(unlockedPodiumDay('2026-12-20'), '2026-12-18');
  assert.equal(podiumUnlockDay('2026-12-31'), '2027-01-02'); // year boundary
});

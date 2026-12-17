import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  connectDotsForDay,
  kindForDay,
  mazeCanMove,
  mazeForDay,
  nextStreak,
  podiumPlace,
  podiumPostText,
  puzzleForDay,
  sanitizeCommentNote,
  scoreCommentText,
  scoreHistogram,
  selectionWord,
  spotDiffForDay,
  verifyConnectDots,
  verifyMaze,
  verifyPuzzle,
  verifySpotDiff,
  verifyWordSearch,
  wordSearchForDay,
} from './game.ts';

const DAYS = Array.from({ length: 28 }, (_, i) => `2026-12-${String(i + 1).padStart(2, '0')}`);

test('puzzle kind rotates daily through all four', () => {
  const kinds = DAYS.slice(0, 8).map(kindForDay);
  assert.equal(new Set(kinds).size, 4);
  for (let i = 1; i < kinds.length; i++) assert.notEqual(kinds[i], kinds[i - 1]);
  assert.equal(kindForDay('2026-12-18'), kindForDay('2026-12-22')); // 4-day cycle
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

test('unified puzzleForDay + verifyPuzzle dispatch', () => {
  for (const day of DAYS.slice(0, 8)) {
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

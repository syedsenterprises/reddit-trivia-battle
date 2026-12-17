import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  QUESTION_BANK,
  dayKey,
  isValidSubmission,
  commentResultText,
  nextStreak,
  podiumPlace,
  podiumPostText,
  predictionBucket,
  questionsForDay,
  scoreAnswers,
  shareText,
  streakBonus,
  titleForScore,
  toPublic,
} from './game.ts';

test('bank is well-formed', () => {
  assert.ok(QUESTION_BANK.length >= 50);
  const ids = new Set<string>();
  for (const item of QUESTION_BANK) {
    assert.ok(!ids.has(item.id), `duplicate ${item.id}`);
    ids.add(item.id);
    assert.equal(item.options.length, 4);
    assert.equal(new Set(item.options).size, 4, `${item.id} duplicate options`);
    assert.ok(item.answer >= 0 && item.answer <= 3);
    assert.ok(item.fact.length > 0);
  }
});

test('daily questions are deterministic and category-diverse', () => {
  const a = questionsForDay('2026-12-18');
  const b = questionsForDay('2026-12-18');
  assert.deepEqual(a, b);
  assert.equal(a.length, 5);
  assert.equal(new Set(a.map((x) => x.category)).size, 5);
  const other = questionsForDay('2026-12-19');
  assert.notDeepEqual(
    a.map((x) => x.id),
    other.map((x) => x.id)
  );
});

test('shuffled options still point at the correct answer text', () => {
  for (let d = 1; d <= 28; d++) {
    const day = `2026-12-${String(d).padStart(2, '0')}`;
    for (const item of questionsForDay(day)) {
      const original = QUESTION_BANK.find((x) => x.id === item.id)!;
      assert.equal(item.options[item.answer], original.options[original.answer]);
      assert.deepEqual([...item.options].sort(), [...original.options].sort());
    }
  }
});

test('public questions hide answers and facts', () => {
  for (const item of toPublic(questionsForDay('2026-12-18'))) {
    assert.ok(!('answer' in item));
    assert.ok(!('fact' in item));
  }
});

test('scoring: base, speed bonus, clamps', () => {
  const qs = questionsForDay('2026-12-18');
  const allRight = qs.map((x) => x.answer);
  const fast = scoreAnswers(qs, allRight, 0);
  assert.equal(fast.correct, 5);
  assert.equal(fast.total, 550);
  const slow = scoreAnswers(qs, allRight, 90);
  assert.equal(slow.total, 500);
  const none = scoreAnswers(qs, qs.map((x) => (x.answer + 1) % 4), 10);
  assert.equal(none.total, 0);
  const overTime = scoreAnswers(qs, allRight, 9999);
  assert.equal(overTime.total, 500);
});

test('submission validation', () => {
  assert.ok(isValidSubmission([0, 1, 2, 3, 0], 2));
  assert.ok(!isValidSubmission([0, 1, 2], 2));
  assert.ok(!isValidSubmission([0, 1, 2, 3, 4], 2));
  assert.ok(!isValidSubmission([0, 1, 2, 3, -1], 2));
  assert.ok(!isValidSubmission([0, 1, 2, 3, 0], 4));
  assert.ok(!isValidSubmission('nope', 1));
});

test('prediction buckets at boundaries', () => {
  assert.equal(predictionBucket(0), 0);
  assert.equal(predictionBucket(0.249), 0);
  assert.equal(predictionBucket(0.25), 1);
  assert.equal(predictionBucket(0.5), 2);
  assert.equal(predictionBucket(0.75), 3);
  assert.equal(predictionBucket(1), 3);
});

test('streaks and bonuses', () => {
  assert.equal(nextStreak(null, 0, '2026-12-18'), 1);
  assert.equal(nextStreak('2026-12-17', 4, '2026-12-18'), 5);
  assert.equal(nextStreak('2026-12-15', 4, '2026-12-18'), 1);
  assert.equal(nextStreak('2026-12-18', 4, '2026-12-18'), 4);
  assert.equal(streakBonus(1), 0);
  assert.equal(streakBonus(3), 10);
  assert.equal(streakBonus(100), 25);
});

test('day key is UTC and titles/share text work', () => {
  assert.equal(dayKey(new Date('2026-12-18T23:30:00Z')), '2026-12-18');
  assert.equal(titleForScore(550), 'Trivia Titan');
  assert.equal(titleForScore(0), 'Brave Beginner');
  assert.match(shareText('2026-12-18', 4, 450, 3), /🟩🟩🟩🟩⬜ 4\/5/);
});

test('comment result text prompts a comment and celebrates podium places', () => {
  const first = commentResultText('2026-12-18', 5, 550, 3, 1);
  assert.match(first, /🥇 1st place today/);
  assert.match(first, /Paste your result in the comments/);
  assert.match(commentResultText('2026-12-18', 3, 320, 1, 2), /🥈 2nd place/);
  assert.match(commentResultText('2026-12-18', 3, 320, 1, 3), /🥉 3rd place/);
  assert.match(commentResultText('2026-12-18', 3, 320, 1, 7), /Rank #7 today/);
  assert.equal(podiumPlace(1), '1st');
  assert.equal(podiumPlace(4), null);
  assert.equal(podiumPlace(null), null);
});

test('podium post text lists 1st 2nd 3rd and open slots', () => {
  const full = podiumPostText('2026-12-18', [
    { username: 'alice', score: 550 },
    { username: 'bob', score: 480 },
    { username: 'carol', score: 450 },
    { username: 'dave', score: 100 },
  ]);
  assert.match(full, /🥇 1st — u\/alice · 550 pts/);
  assert.match(full, /🥈 2nd — u\/bob · 480 pts/);
  assert.match(full, /🥉 3rd — u\/carol · 450 pts/);
  assert.doesNotMatch(full, /dave/);
  const open = podiumPostText('2026-12-18', [{ username: 'alice', score: 550 }]);
  assert.match(open, /🥈 2nd — still open/);
  assert.match(open, /paste your result in the comments/);
});

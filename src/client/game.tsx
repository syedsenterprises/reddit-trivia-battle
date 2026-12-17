import './index.css';

import { StrictMode, useCallback, useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { showToast } from '@devvit/web/client';
import type { InitResponse, LeaderboardEntry, PlayedResult, SubmitResponse } from '../shared/api';
import {
  PODIUM_MEDALS,
  TIME_LIMIT_SECONDS,
  commentResultText,
  podiumPlace,
  podiumPostText,
  titleForScore,
} from '../shared/game';

type Phase = 'loading' | 'predict' | 'playing' | 'submitting' | 'done' | 'error';

const Board = ({ title, rows, me }: { title: string; rows: LeaderboardEntry[]; me: string }) => (
  <div className="w-full max-w-sm bg-white/10 rounded-2xl p-4">
    <h3 className="font-bold mb-2">{title}</h3>
    {rows.length === 0 && <p className="text-sm opacity-70">No scores yet — be the first!</p>}
    <ol className="space-y-1 text-sm">
      {rows.map((row, i) => (
        <li
          key={row.username}
          className={`flex justify-between ${row.username === me ? 'font-bold text-amber-300' : ''}`}
        >
          <span>
            {PODIUM_MEDALS[i] ?? `${i + 1}.`} u/{row.username}
          </span>
          <span>{row.score} pts</span>
        </li>
      ))}
    </ol>
  </div>
);

export const App = () => {
  const [phase, setPhase] = useState<Phase>('loading');
  const [init, setInit] = useState<InitResponse | null>(null);
  const [prediction, setPrediction] = useState<number | null>(null);
  const [answers, setAnswers] = useState<number[]>([]);
  const [current, setCurrent] = useState(0);
  const [result, setResult] = useState<PlayedResult | null>(null);
  const [streak, setStreak] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState(TIME_LIMIT_SECONDS);
  const startedAt = useRef(0);

  useEffect(() => {
    void (async () => {
      try {
        const res = await fetch('/api/init');
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = (await res.json()) as InitResponse;
        setInit(data);
        setStreak(data.streak);
        if (data.played) {
          setResult(data.played);
          setPhase('done');
        } else {
          setPhase('predict');
        }
      } catch {
        setPhase('error');
      }
    })();
  }, []);

  const submit = useCallback(
    async (finalAnswers: number[]) => {
      if (!init || prediction === null) return;
      setPhase('submitting');
      const secondsUsed = Math.round((Date.now() - startedAt.current) / 1000);
      try {
        const res = await fetch('/api/submit', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ answers: finalAnswers, prediction, secondsUsed }),
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = (await res.json()) as SubmitResponse;
        setResult(data.result);
        setStreak(data.streak);
        setInit({
          ...init,
          playersToday: data.playersToday,
          dailyLeaderboard: data.dailyLeaderboard,
          allTimeLeaderboard: data.allTimeLeaderboard,
        });
        setPhase('done');
      } catch {
        showToast('Could not submit — you may have already played today.');
        setPhase('error');
      }
    },
    [init, prediction]
  );

  // Countdown; auto-submit remaining as wrong (-1 replaced by 0-pick timeout marker handled server-side as an answer, so fill with first option only if unanswered — better: submit what we have padded)
  useEffect(() => {
    if (phase !== 'playing') return;
    const timer = setInterval(() => {
      const left = TIME_LIMIT_SECONDS - Math.floor((Date.now() - startedAt.current) / 1000);
      setSecondsLeft(Math.max(left, 0));
      if (left <= 0) {
        clearInterval(timer);
        const padded = [...answers];
        while (padded.length < 5) padded.push(0);
        void submit(padded.slice(0, 5));
      }
    }, 500);
    return () => clearInterval(timer);
  }, [phase, answers, submit]);

  const pick = (option: number) => {
    if (!init) return;
    const next = [...answers, option];
    setAnswers(next);
    if (next.length >= init.questions.length) {
      void submit(next);
    } else {
      setCurrent(current + 1);
    }
  };

  const copyText = (text: string, toast: string) => {
    void navigator.clipboard
      .writeText(text)
      .then(() => showToast(toast))
      .catch(() => showToast('Copy failed on this device.'));
  };

  const shell = (children: ReactNode) => (
    <div className="min-h-screen bg-gradient-to-b from-indigo-950 via-purple-900 to-slate-900 text-white flex flex-col items-center px-4 py-6 gap-4">
      <h1 className="text-3xl font-black tracking-tight">🧠 Daily Trivia Battle</h1>
      {children}
    </div>
  );

  if (phase === 'loading') return shell(<p className="opacity-80">Loading today&apos;s battle…</p>);
  if (phase === 'error' || !init)
    return shell(<p>Something went wrong. Close and reopen the post to try again.</p>);

  if (phase === 'predict') {
    return shell(
      <>
        <p className="text-sm opacity-80">
          {init.day} · {init.playersToday} played today · 🔥 {init.streak}-day streak
        </p>
        {init.yesterday && (
          <div className="w-full max-w-sm bg-white/10 rounded-2xl p-4 text-sm">
            Yesterday: {Math.round(init.yesterday.shareAtLeastFour * 100)}% scored 4+/5
            {init.yesterday.bonusAwarded > 0 &&
              ` — your prediction was right! +${init.yesterday.bonusAwarded} pts 🎉`}
          </div>
        )}
        <div className="w-full max-w-sm bg-white/10 rounded-2xl p-4">
          <h2 className="font-bold mb-1">🔮 First, predict!</h2>
          <p className="text-sm opacity-90 mb-3">{init.predictionPrompt}</p>
          <div className="grid gap-2">
            {init.predictionOptions.map((label, i) => (
              <button
                key={label}
                onClick={() => setPrediction(i)}
                className={`rounded-xl px-4 py-2 text-left cursor-pointer ${
                  prediction === i ? 'bg-amber-400 text-black font-bold' : 'bg-white/15 hover:bg-white/25'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          <p className="text-xs opacity-70 mt-2">Correct prediction = +50 pts tomorrow. Points only — no wagering.</p>
        </div>
        <button
          disabled={prediction === null}
          onClick={() => {
            startedAt.current = Date.now();
            setPhase('playing');
          }}
          className="bg-orange-500 hover:bg-orange-400 disabled:opacity-40 text-white font-black text-lg rounded-full px-8 py-3 cursor-pointer"
        >
          ⚔️ Start Battle (5 questions · 90s)
        </button>
        <Board title="🏆 Today" rows={init.dailyLeaderboard} me={init.username} />
      </>
    );
  }

  if (phase === 'playing' || phase === 'submitting') {
    const question = init.questions[current]!;
    return shell(
      <>
        <div className="w-full max-w-sm flex justify-between text-sm">
          <span>
            Question {current + 1}/5 · {question.category}
          </span>
          <span className={secondsLeft <= 15 ? 'text-red-400 font-bold' : ''}>⏱ {secondsLeft}s</span>
        </div>
        <div className="w-full max-w-sm h-2 bg-white/15 rounded-full overflow-hidden">
          <div
            className="h-full bg-amber-400 transition-all"
            style={{ width: `${(secondsLeft / TIME_LIMIT_SECONDS) * 100}%` }}
          />
        </div>
        <h2 className="text-xl font-bold text-center max-w-sm">{question.prompt}</h2>
        <div className="w-full max-w-sm grid gap-2">
          {question.options.map((label, i) => (
            <button
              key={label}
              disabled={phase === 'submitting'}
              onClick={() => pick(i)}
              className="bg-white/15 hover:bg-white/30 rounded-xl px-4 py-3 text-left cursor-pointer disabled:opacity-50"
            >
              <span className="font-bold mr-2">{'ABCD'[i]}.</span>
              {label}
            </button>
          ))}
        </div>
        {phase === 'submitting' && <p className="opacity-80">Scoring…</p>}
      </>
    );
  }

  // done
  const r = result!;
  return shell(
    <>
      <div className="text-center">
        <div className="text-5xl font-black">{r.total} pts</div>
        <p className="opacity-90">
          {r.correct}/5 correct · {titleForScore(r.total)} · 🔥 {streak}-day streak
          {r.rank ? ` · Rank #${r.rank} today` : ''}
        </p>
      </div>
      <div className="w-full max-w-sm grid gap-2">
        {init.questions.map((question, i) => (
          <div key={question.id} className="bg-white/10 rounded-xl p-3 text-sm">
            <p className="font-semibold">
              {r.perQuestion[i] ? '🟩' : '🟥'} {question.prompt}
            </p>
            <p className="opacity-85">
              Answer: {question.options[r.answers[i]!]} — {r.facts[i]}
            </p>
          </div>
        ))}
      </div>
      {podiumPlace(r.rank) && (
        <div className="w-full max-w-sm bg-amber-400/20 border border-amber-300/50 rounded-2xl p-4 text-center">
          <p className="text-2xl font-black">
            {PODIUM_MEDALS[r.rank! - 1]} You are {podiumPlace(r.rank)} today!
          </p>
          <p className="text-sm opacity-90">Claim it below — paste your result in the comments, or copy the podium post.</p>
        </div>
      )}
      <div className="w-full max-w-sm bg-white/10 rounded-2xl p-4 text-center grid gap-2">
        <p className="font-bold">💬 Paste your result in the comments</p>
        <p className="text-sm opacity-85">Challenge friends to beat {r.total} pts — one tap copies it, then paste under this post.</p>
        <button
          className="bg-orange-500 hover:bg-orange-400 text-white font-bold rounded-full px-6 py-2 cursor-pointer"
          onClick={() => copyText(commentResultText(init.day, r.correct, r.total, streak, r.rank), 'Result copied — paste it in the comments!')}
        >
          📋 Copy result for comment
        </button>
      </div>
      <div className="w-full max-w-sm bg-white/10 rounded-2xl p-4 grid gap-2">
        <h3 className="font-bold">🏆 Today&apos;s podium</h3>
        <ol className="space-y-1 text-sm">
          {['1st', '2nd', '3rd'].map((place, i) => {
            const row = init.dailyLeaderboard[i];
            return (
              <li key={place} className="flex justify-between">
                <span>{PODIUM_MEDALS[i]} {place}{row ? ` — u/${row.username}` : ' — still open!'}</span>
                {row && <span>{row.score} pts</span>}
              </li>
            );
          })}
        </ol>
        <button
          className="bg-white/15 hover:bg-white/25 text-white font-bold rounded-full px-6 py-2 cursor-pointer"
          onClick={() => copyText(podiumPostText(init.day, init.dailyLeaderboard), 'Podium copied — paste it as a new post!')}
        >
          🏆 Copy podium post (1st · 2nd · 3rd)
        </button>
      </div>
      <p className="text-sm opacity-80">New battle tomorrow. Prediction result lands then too 🔮</p>
      <Board title="🏆 Today" rows={init.dailyLeaderboard} me={init.username} />
      <Board title="👑 All-time" rows={init.allTimeLeaderboard} me={init.username} />
    </>
  );
};

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);

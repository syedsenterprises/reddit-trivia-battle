# 🧠 Daily Trivia Battle — Reddit Devvit game

A daily game that lives inside a Reddit post. Built on Devvit Web
(React 19 + Hono + Redis, from Reddit's official React template).

## The game (why people come back daily)

1. **🔮 Predict first** — guess what share of today's players will score 4+/5.
   Correct prediction = **+50 pts** when it resolves tomorrow. This is the
   return-tomorrow hook.
2. **⚔️ Battle** — 5 questions, 90 seconds, one question per category
   (Science, Geography, History, Tech, Sport, Film, Animals, Food, Books).
   Same questions for everyone that day (seeded by UTC date), answer order shuffled.
3. **🏆 Leaderboards** — daily top 10 + all-time top 10, per subreddit.
4. **🔥 Streaks** — play consecutive days for up to +25 bonus pts/day.
5. **📋 Share** — after playing, a prompt to paste your result in the comments
   (one-tap copy, with your rank), plus a copyable **podium post** celebrating
   today's 🥇 1st / 🥈 2nd / 🥉 3rd for a new post.

Scoring: 100 pts per correct answer + up to 50 speed bonus + streak bonus.
**Points only — no wagering, no prizes, no gambling mechanics.**

Anti-cheat: answers/facts never leave the server before you play; scoring is
server-side; one play per user per day enforced with an atomic Redis flag.

## Revenue path (honest)

Reddit **Developer Funds** pays Devvit developers for engagement and installs
in qualifying communities (300+ weekly active users, SFW). Per the H2 2026
terms: install tiers start at 50 qualified installs, and the engagement tier
is 5,000 daily qualified engagers (7-day rolling average). Terms change —
check the current program before planning around it. Nothing here guarantees
revenue: the game must first get installed by real communities and played daily.
The daily/streak/prediction loop is designed exactly for that retention.

## Run it

```bash
npm install
npm run test:unit   # 11 unit tests (game logic)
npm run test:types  # TypeScript
npm run lint
npm run build       # Vite build → dist/client + dist/server
npm run login       # devvit login (your Reddit dev account)
npm run dev         # devvit playtest in a test subreddit
npm run deploy      # type-check + lint + devvit upload
npm run launch      # deploy + devvit publish (app review)
```

Moderators create the daily post from the subreddit menu:
**"Create today's Trivia Battle"**. Installing the app also creates a first post.

## Layout

- `src/shared/game.ts` — pure logic: 54-question bank, seeded daily picks,
  scoring, streaks, prediction buckets (unit-tested in `game.test.ts`)
- `src/server/routes/api.ts` — `/api/init`, `/api/submit`; Redis leaderboards,
  streaks, stats, once-only prediction bonus claims
- `src/client/splash.tsx` — feed preview · `src/client/game.tsx` — the game
- `devvit.json` — app name `trivia-battle-daily`, menu item, entrypoints

## Roadmap

- Scheduler: auto-post the daily battle (needs Devvit scheduler config + mod opt-in)
- Per-community question packs (mods add their own categories)
- Weekly league + flair rewards for top players
- Bigger bank via community-submitted questions with mod approval

Built by Syeds Enterprises. Template: reddit/devvit-template-react (BSD-3-Clause, see LICENSE).

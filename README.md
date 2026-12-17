# 📖 Daily Activity Puzzle — Reddit Devvit game

A daily activity-book puzzle that lives inside a Reddit post. Built on
Devvit Web (React 19 + Hono + Redis, from Reddit's official React template).

## The game (why people come back daily)

A new page every day, rotating through four classic activity-book puzzles
(same puzzle for everyone, seeded by UTC date):

1. **🐰 Maze** — guide the bunny to the carrot; score = steps.
2. **🔤 Word Search** — tap first + last letter of each hidden word; score = tries.
3. **🔍 Spot the Difference** — find 5 changes between two emoji scenes; score = taps.
4. **✏️ Connect the Dots** — tap 1 → N to reveal the picture; score = taps.

**Lowest score wins.** Every puzzle has a known par (optimal score), so
players chase a perfect page. Replay to improve — your best score today counts.

Result screen (activity-book style): **GLOBAL BEST / YOUR BEST / YOUR SCORE**,
score-distribution histogram with a **YOU** marker, orange
**SUBSCRIBE TO R/…** button, optional comment box, and a black
**COMMENT MY SCORE** button that posts a public comment from the player's own
account (explicit tap only; improving your score re-enables it). Plus today's
🥇🥈🥉 podium (copyable as a new post), daily + all-time leaderboards, and
🔥 streaks for playing consecutive days.

Anti-cheat: solutions are replayed and verified server-side (maze path,
word selections, difference taps, dot sequence); spot-the-difference answers
never leave the server. Points only — no wagering, no prizes.

## Permissions

`devvit.json` declares `permissions.reddit.asUser`:
`SUBMIT_COMMENT` (COMMENT MY SCORE) and `SUBSCRIBE_TO_SUBREDDIT`
(subscribe button). Both fire only on explicit player taps.

## Revenue path (honest)

Reddit **Developer Funds** pays Devvit developers for engagement and installs
in qualifying communities (300+ weekly active users, SFW). Per the H2 2026
terms: install tiers start at 50 qualified installs, and the engagement tier
is 5,000 daily qualified engagers (7-day rolling average). Terms change —
check the current program before planning around it. Nothing here guarantees
revenue: the game must first get installed by real communities and played daily.
The daily rotation + streak + comment loop is designed for that retention.

## Run it

```bash
npm install
npm run test:unit   # unit tests (all 4 puzzle generators + verifiers)
npm run test:types  # TypeScript
npm run lint
npm run build       # Vite build → dist/client + dist/server
npm run login       # devvit login (your Reddit dev account)
npm run dev         # devvit playtest in a test subreddit
npm run deploy      # type-check + lint + devvit upload
npm run launch      # deploy + devvit publish (app review)
```

Moderators create the daily post from the subreddit menu:
**"Create today's Activity Puzzle"**. Installing the app also creates a first post.

## Layout

- `src/shared/game.ts` — pure logic: 4 seeded puzzle generators, verifiers,
  par scores, histogram, comment/podium text (unit-tested in `game.test.ts`)
- `src/server/routes/api.ts` — `/api/init`, `/api/submit`, `/api/comment-score`,
  `/api/subscribe`; Redis leaderboards (lower wins), streaks, bests
- `src/client/splash.tsx` — feed preview · `src/client/game.tsx` — the game
- `devvit.json` — app name `trivia-battle-daily` (registered slug; display
  name is Daily Activity Puzzle), menu item, entrypoints, asUser permissions

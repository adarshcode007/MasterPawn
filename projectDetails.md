# Chess Coach: Project Plan

A browser app where you play chess against a bot set to a chosen rating (1000, 1500, 2000, and so on) and get **instant feedback on every move you make** (Best, Good, Inaccuracy, Mistake, Blunder), plus the better move when you go wrong.

This document records every major decision, the reasoning behind it, and the plan to build it.

---

## 1. Goals and non-goals

### Goals (v1)
- Play a full game against a bot at a chosen rating: 800 to 2800 in steps of 100 or 250.
- After each of your moves, show within about one second:
  - a label (Best / Excellent / Good / Inaccuracy / Mistake / Blunder)
  - the engine's best move (arrow on the board)
  - an evaluation bar
- Move list with a colored label next to each of your moves.
- End-of-game summary with an accuracy %, label counts, and the biggest mistakes.
- Runs fully in the browser. No backend, no login, free to host.

### Non-goals (v1)
- Online multiplayer.
- User accounts or cloud-saved games (games are saved in localStorage only).
- Natural-language explanations ("this hangs your knight"). Planned for v3.
- Mobile apps. The site will be responsive, though.

---

## 2. Key decisions (summary table)

| # | Decision | Choice | Main reason |
|---|----------|--------|-------------|
| D1 | Where the engine runs | In the browser (WebAssembly) | No server cost, no latency, works offline |
| D2 | Coach engine | Stockfish, full strength | Strongest free engine; accurate move judgment |
| D3 | Opponent engine (v1) | Stockfish, weakened | One engine to integrate; covers all ratings |
| D4 | Opponent engine (v2) | Maia Chess (optional mode) | Plays like a real human of that rating |
| D5 | How to weaken Stockfish | `UCI_Elo` for 1320+, custom MultiPV sampling below 1320 | `UCI_Elo` has a floor of about 1320 |
| D6 | Engine build | Single-threaded "lite" WASM build | Avoids special server headers; small download |
| D7 | Number of engine instances | Two Web Workers (opponent + coach) | Coach and opponent never block each other |
| D8 | Move judgment metric | Win-probability loss, not raw centipawns | Matches how much a move actually changes the result |
| D9 | Frontend | React + TypeScript + Vite | Large ecosystem, fast dev server, type safety |
| D10 | Chess rules | `chess.js` | Standard, well tested, handles FEN/PGN |
| D11 | Board | `react-chessboard` | Simple React API, arrows and highlights built in |
| D12 | State | Zustand | Small, simple, no boilerplate |
| D13 | Styling | Tailwind CSS | Fast to build a clean UI |
| D14 | Hosting | Netlify or Vercel (static) | Free, one-click deploys |
| D15 | License | GPL-3.0 for the whole project | Required by Stockfish's license (see section 12) |

Each decision is explained below.

---

## 3. Engine decisions in detail

### 3.1 Why two engine "roles"

The app needs two different things from an engine:

1. **Opponent**: plays like a player of the chosen rating, which means it must sometimes make bad moves.
2. **Coach**: judges your moves as accurately as possible, which means it must play at full strength.

These are opposite settings, so they run as **two separate engine instances** in two Web Workers (D7). If one engine did both, you'd have to change its options back and forth between every call, which is slow and causes bugs.

### 3.2 Engines considered

| Engine | Strength | Human-like at low ratings? | Browser support | Verdict |
|--------|----------|----------------------------|-----------------|---------|
| **Stockfish** | Strongest available (3500+) | No; weakened Stockfish mixes perfect moves with random blunders | Excellent (`stockfish` npm package, WASM) | **Coach (v1+), Opponent (v1)** |
| **Maia Chess** (neural net on lc0) | Fixed rating per model, around 1100 to 1900 | **Yes**; trained on millions of human Lichess games | Harder; needs lc0 WASM or an ONNX runtime | **Opponent "Human mode" (v2)** |
| Leela Chess Zero (lc0) | Very strong | No | Possible, heavy | Not needed |
| Simple custom minimax | Weak | No | Easy | Too weak to judge moves; rejected |

**Decision:** start with Stockfish for both roles because it's one integration and gets a working app quickly. Add Maia in v2 as an optional "human-like opponent" mode, because it makes games against low-rated bots feel far more realistic.

### 3.3 How the opponent plays at a given rating (D5)

Stockfish has two built-in ways to weaken itself:

- `UCI_LimitStrength` + `UCI_Elo`: calibrated to rating, but **the lowest allowed value is about 1320**.
- `Skill Level` (0 to 20): goes lower, but isn't calibrated to any rating.

Our approach:

**Rating 1320 and above:**
```
setoption name UCI_LimitStrength value true
setoption name UCI_Elo value <rating>
go movetime 500
```

**Rating below 1320 (our own "humanizer"):**
1. Ask Stockfish for its top 5 moves:
   `setoption name MultiPV value 5` then `go depth 10`.
2. Convert each move's score to win %.
3. Pick a move at random, weighted so better moves are more likely. A "temperature" controls how much the bot strays from the best move. Lower ratings get a higher temperature.

```ts
// weight_i = exp(-(bestWin - win_i) / T)
const temperatureByRating = { 800: 12, 900: 9, 1000: 7, 1100: 5, 1200: 3.5 };
```

4. Add a small extra chance (for example 3% at 1000) of picking a clearly losing move, to imitate the occasional real blunder.

These numbers are starting points. Tune them by having the bot play a few hundred games against Stockfish at `UCI_Elo 1320` and checking that the results roughly match the rating difference (see section 10).

**Other opponent details:**
- Random delay of 300 to 1200 ms before the bot moves, so it doesn't feel instant.
- Optional opening book in v2 (a small Polyglot `.bin` file) so the bot doesn't play the same opening every game.

### 3.4 Coach settings

```
setoption name UCI_LimitStrength value false
setoption name MultiPV value 2
go movetime 700        (or depth 16, whichever comes first)
```

- `MultiPV 2` gives the best and second-best moves. This is used to detect "only moves" (when the second-best is much worse, playing the best move deserves extra credit).
- 700 ms is enough for accurate labels at club level and keeps the feedback feeling instant. Make it a setting ("Analysis depth: Fast / Normal / Deep").
- **Caching:** store evaluations by FEN in a `Map`. The "after" evaluation of your move becomes the "before" evaluation for the bot's move, and you'll reuse them in the post-game review.

### 3.5 Engine build (D6)

Use the `stockfish` npm package (Stockfish compiled to WebAssembly). It ships several builds:

- **Multi-threaded builds** need `SharedArrayBuffer`, which only works if your server sends these headers:
  ```
  Cross-Origin-Opener-Policy: same-origin
  Cross-Origin-Embedder-Policy: require-corp
  ```
- **Single-threaded "lite" builds** work everywhere with no special headers and are a much smaller download.

**Decision:** use the single-threaded lite build for v1. It's more than strong enough for both roles at these time limits. Revisit if analysis feels slow.

Put the engine files in `public/engine/` and start each one as a Web Worker:

```ts
const worker = new Worker('/engine/stockfish-lite-single.js');
```

Check the package's README for the current file names; they change between versions.

---

## 4. Move feedback algorithm (D8)

### 4.1 Why win probability, not centipawns

Losing 100 centipawns (one pawn's worth) when the game is equal is a serious error. Losing 100 centipawns when you're already up +900 doesn't matter. Converting to win probability captures this. This is the same approach Lichess uses.

```ts
// cp is from White's point of view
export function winPercent(cp: number): number {
  const clamped = Math.max(-1000, Math.min(1000, cp));
  return 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * clamped)) - 1);
}
```

### 4.2 Handling mate scores

Stockfish reports `score mate N` instead of centipawns when it sees a forced mate.

```ts
function toCp(score: { cp?: number; mate?: number }): number {
  if (score.mate !== undefined) {
    // Mate in fewer moves is "more winning"
    return score.mate > 0 ? 10000 - score.mate * 10 : -10000 - score.mate * 10;
  }
  return score.cp!;
}
```

Mate scores map to 100% or 0% win chance.

### 4.3 The sign gotcha

UCI scores are **from the point of view of the side to move**, not always White. Always convert to White's point of view right after parsing:

```ts
const cpWhite = sideToMove === 'w' ? cp : -cp;
```

Then flip again to "your" point of view when you're Black. Most beginner bugs in apps like this come from getting this wrong.

### 4.4 Classification

```ts
type Label = 'best' | 'excellent' | 'good' | 'inaccuracy' | 'mistake' | 'blunder';

function classify(winLoss: number, playedBest: boolean): Label {
  if (playedBest)     return 'best';
  if (winLoss < 2)    return 'excellent';
  if (winLoss < 5)    return 'good';
  if (winLoss < 10)   return 'inaccuracy';
  if (winLoss < 20)   return 'mistake';
  return 'blunder';
}
```

`winLoss` = your win % before the move minus your win % after the move (from your point of view, in percentage points). All thresholds live in one config file so they're easy to tune.

Planned extra labels (v2):
- **Only move**: you played the best move, and the second-best move was 15+ points worse.
- **Missed win**: you were above 80% and dropped below 60%.
- **Book**: the position is in the opening book.

### 4.5 Full flow for one turn

```
1. Position P before your move. Coach evaluation of P is usually cached.
2. You play move M → position P'.
3. Show "Analyzing…" on the move immediately.
4. Coach evaluates P' (about 700 ms).
5. Compute winLoss, pick a label, show it next to the move, and draw a
   best-move arrow if you didn't play the best move.
6. In parallel with step 4, the opponent engine starts thinking on P'.
7. Bot plays its reply. The coach evaluates the new position in the
   background, so the next "before" value is ready when you move.
```

Steps 4 and 6 run at the same time because they're in separate workers.

### 4.6 Accuracy score (end of game)

Use the Lichess-style formula per move, then average:

```ts
function moveAccuracy(winLoss: number): number {
  const acc = 103.1668 * Math.exp(-0.04354 * winLoss) - 3.1669;
  return Math.max(0, Math.min(100, acc));
}
```

---

## 5. Tech stack (D9 to D14)

| Layer | Choice | Notes |
|-------|--------|-------|
| Language | TypeScript | Engine output parsing benefits a lot from types |
| Build tool | Vite | Fast; serves `public/` files to workers easily |
| UI | React 18+ | |
| Board | `react-chessboard` | Arrows, square highlights, drag and drop |
| Rules | `chess.js` | Move validation, FEN, PGN, game-over detection |
| Engine | `stockfish` (npm, WASM) | Lite single-threaded build |
| State | Zustand | One store for the game, one for settings |
| Styling | Tailwind CSS | |
| Tests | Vitest (unit), Playwright (end to end) | |
| Hosting | Netlify or Vercel | Static site |

Alternative considered: `chessground` (the Lichess board). It's more polished but has no official React wrapper, so `react-chessboard` is quicker to start with. Swap later if you want.

---

## 6. Architecture

```
┌────────────────────────── Browser ──────────────────────────┐
│                                                             │
│  React UI                                                   │
│  ├─ Board (react-chessboard)                                │
│  ├─ EvalBar                                                 │
│  ├─ MoveList (with labels)                                  │
│  ├─ FeedbackPanel ("Mistake: Nf3 was better")               │
│  └─ SettingsPanel (rating, color, analysis depth)           │
│           │                                                 │
│           ▼                                                 │
│  Zustand gameStore ──── chess.js (source of truth for       │
│           │              position and legality)             │
│           ▼                                                 │
│  GameController (turn flow, section 4.5)                    │
│     │                         │                             │
│     ▼                         ▼                             │
│  CoachEngine               OpponentEngine                   │
│  (UciEngine wrapper)       (UciEngine wrapper + humanizer)  │
│     │                         │                             │
│     ▼                         ▼                             │
│  Web Worker #1             Web Worker #2                    │
│  Stockfish (full)          Stockfish (limited)              │
└─────────────────────────────────────────────────────────────┘
```

### 6.1 `UciEngine` wrapper

One class that hides the text-based UCI protocol behind promises:

```ts
class UciEngine {
  constructor(workerUrl: string);
  init(): Promise<void>;                        // uci → uciok, isready → readyok
  setOption(name: string, value: string | number): void;
  analyze(fen: string, opts: { movetime?: number; depth?: number; multipv?: number })
    : Promise<AnalysisResult>;
  stop(): void;
  terminate(): void;
}

interface AnalysisResult {
  bestMove: string;              // UCI format, e.g. "e2e4"
  lines: Array<{
    multipv: number;
    cpWhite: number;             // already converted to White's view
    mate?: number;
    pv: string[];                // principal variation
  }>;
  depth: number;
}
```

Key rules for the wrapper:
- Only one search at a time per engine. Queue requests, or send `stop` and wait for `bestmove` before starting a new one.
- Parse only the **last** `info` line for each `multipv` before `bestmove`; earlier lines are shallower.
- Ignore `info` lines without `score` (for example `info string …`).
- If the user undoes a move or starts a new game, send `stop` and discard the result.

---

## 7. Data model

```ts
interface GameSettings {
  botRating: number;            // 800 to 2800
  playerColor: 'w' | 'b' | 'random';
  engineMode: 'stockfish' | 'maia';     // maia in v2
  analysisTimeMs: 400 | 700 | 1500;
  showBestMoveArrow: boolean;
  showEvalBar: boolean;
}

interface MoveRecord {
  ply: number;
  san: string;                  // "Nf3"
  uci: string;                  // "g1f3"
  by: 'player' | 'bot';
  fenBefore: string;
  fenAfter: string;
  evalBefore?: number;          // cp, White's view
  evalAfter?: number;
  bestMove?: string;            // SAN of the engine's best move
  winLoss?: number;
  label?: Label;
}

interface SavedGame {
  id: string;
  date: string;
  settings: GameSettings;
  pgn: string;
  moves: MoveRecord[];
  result: '1-0' | '0-1' | '1/2-1/2' | '*';
  accuracy: number;
}
```

Saved games go in localStorage under `chessCoach.games` (keep the last 50).

---

## 8. Folder structure

```
chess-coach/
├─ public/
│  └─ engine/
│     ├─ stockfish-lite-single.js
│     └─ stockfish-lite-single.wasm
├─ src/
│  ├─ engine/
│  │  ├─ UciEngine.ts          # worker wrapper, UCI parsing
│  │  ├─ parseUci.ts           # info/bestmove line parsing (pure, tested)
│  │  ├─ coach.ts              # full-strength analysis + cache
│  │  ├─ opponent.ts           # rating limit + humanizer
│  │  └─ humanizer.ts          # MultiPV weighted sampling (pure, tested)
│  ├─ analysis/
│  │  ├─ winPercent.ts
│  │  ├─ classify.ts
│  │  ├─ accuracy.ts
│  │  └─ thresholds.ts         # all tunable numbers in one place
│  ├─ game/
│  │  ├─ GameController.ts     # turn flow from section 4.5
│  │  └─ storage.ts            # localStorage save/load
│  ├─ store/
│  │  ├─ gameStore.ts
│  │  └─ settingsStore.ts
│  ├─ components/
│  │  ├─ Board.tsx
│  │  ├─ EvalBar.tsx
│  │  ├─ MoveList.tsx
│  │  ├─ FeedbackPanel.tsx
│  │  ├─ SettingsPanel.tsx
│  │  ├─ NewGameDialog.tsx
│  │  └─ GameSummary.tsx
│  ├─ App.tsx
│  └─ main.tsx
├─ tests/
│  ├─ unit/                    # Vitest
│  └─ e2e/                     # Playwright
├─ LICENSE                     # GPL-3.0
└─ package.json
```

---

## 9. UI and UX

**Main screen layout (desktop):**
```
┌────────┬──────────────────────────┬────────────────────┐
│  Eval  │                          │  Bot: 1500         │
│  bar   │        Chess board       │  ───────────────   │
│        │                          │  1. e4   e5        │
│        │                          │  2. Nf3 ✓ Nc6      │
│        │                          │  3. Bc4 ?! Bc5     │
│        │                          │  ───────────────   │
│        │                          │  Feedback:         │
│        │                          │  ?! Inaccuracy     │
│        │                          │  Best was d4       │
└────────┴──────────────────────────┴────────────────────┘
```
On mobile, the eval bar goes horizontal above the board, and the move list and feedback go below.

**Label colors and symbols** (familiar to chess players):

| Label | Symbol | Color |
|-------|--------|-------|
| Best | ★ | green |
| Excellent | !  | light green |
| Good | ✓ | gray-green |
| Inaccuracy | ?! | yellow |
| Mistake | ? | orange |
| Blunder | ?? | red |

**Controls:** New game, Undo (takes back your move and the bot's reply), Hint (shows best move; counts as "assisted"), Flip board, Resign, Settings.

**Feedback timing:** show a small spinner on your move while the coach thinks, then the label. Never block you from looking at the board, but don't let you move until the bot has replied.

---

## 10. Testing plan

**Unit tests (Vitest):**
- `parseUci`: real Stockfish output lines including `cp`, `mate`, negative mate, `lowerbound/upperbound`, `multipv`.
- Sign conversion for both sides to move.
- `winPercent`, `classify`, `accuracy` at boundary values.
- `humanizer`: with a fixed random seed, low temperature always picks the best move; high temperature spreads choices.

**Known-position tests (integration, real engine):**
- A position where one move hangs the queen → must be labeled Blunder.
- Mate in 1 position: playing the mate → Best; missing it → Mistake or Blunder.
- Opening move `e4` from the start → Best/Excellent/Good.

**Strength calibration (script, run occasionally):**
- Run bot at rating X vs. Stockfish at `UCI_Elo` Y for 100+ fast games.
- Score should roughly match the expected score from the Elo formula `1 / (1 + 10^((Y - X)/400))`.
- Adjust humanizer temperatures until sub-1320 ratings are in the right range.

**End to end (Playwright):** start a game, make a move, check a label appears and the bot replies.

---

## 11. Milestones

| Phase | Deliverable | Rough effort |
|-------|-------------|--------------|
| **M1: Board** | Board + chess.js; play both sides locally; move list; game over detection | 1 to 2 days |
| **M2: Opponent** | `UciEngine` wrapper; Stockfish opponent with rating selector (1320+ only) | 2 to 3 days |
| **M3: Coach** | Second worker; evaluation, labels, eval bar, best-move arrow | 3 to 4 days |
| **M4: Low ratings** | Humanizer for 800 to 1300; calibration script | 2 days |
| **M5: Polish** | Undo, hint, settings, game summary with accuracy, save games, responsive layout | 3 to 4 days |
| **M6: Ship v1** | Tests, deploy, README | 1 to 2 days |
| **v2** | Maia "human mode"; opening book; "Only move" and "Missed win" labels; review past games move by move | 1 to 2 weeks |
| **v3** | Plain-English explanations via an LLM API (needs a small backend for the API key); puzzles from your own mistakes | 1 to 2 weeks |

---

## 12. Risks and how we handle them

| Risk | Impact | Mitigation |
|------|--------|------------|
| **Stockfish is GPL-3.0** | If you ship it in your web app, the app's code must also be released under GPL-3.0 | License the whole project GPL-3.0 and publish the source (D15). If you ever need closed source, run the engine on a server instead, and get proper legal advice. |
| Maia weights and lc0 licenses | Same kind of obligations | Check the licenses before adding v2 |
| Slow analysis on weak phones | Feedback feels laggy | "Fast" analysis setting (400 ms); cache; lite build |
| Weakened Stockfish feels robotic | Games feel unnatural | Humanizer + random thinking delay in v1; Maia in v2 |
| Sign or point-of-view bugs | Wrong labels | Convert to White's view immediately; unit tests for both colors |
| Race conditions (undo or new game mid-search) | Stale results applied to the wrong position | Tag each request with an ID and the FEN; drop results that don't match the current position |
| Engine file paths change between package versions | Worker fails to load | Copy files into `public/engine/` at install time with a small script; pin the package version |

---

## 13. Getting started (first hour)

```bash
npm create vite@latest chess-coach -- --template react-ts
cd chess-coach
npm install chess.js react-chessboard zustand stockfish
npm install -D tailwindcss vitest @playwright/test

# copy the lite single-threaded engine files from node_modules/stockfish
# into public/engine/ (check the package README for exact file names)
```

Then:

1. Render `<Chessboard>` with position from a `Chess` instance; make moves on drop.
2. Create a worker from `/engine/<file>.js`, send `uci`, and log every message to the console. Seeing raw UCI output early makes everything after it easier.
3. Send `position fen <fen>` then `go movetime 500`, and play the returned `bestmove` on the board.

When those three work, you have the core of M1 and M2.

---

## 14. Reference links

- Stockfish (engine and UCI options): https://github.com/official-stockfish/Stockfish
- Stockfish.js (WASM builds, npm `stockfish`): https://github.com/nmrugg/stockfish.js
- chess.js: https://github.com/jhlywa/chess.js
- react-chessboard: https://github.com/Clariity/react-chessboard
- Maia Chess: https://maiachess.com and https://github.com/CSSLab/maia-chess
- Lichess source (for its win %, accuracy and labeling approach): https://github.com/lichess-org/lila
- UCI protocol description: search "UCI protocol specification" (the original document by Stefan Meyer-Kahlen)
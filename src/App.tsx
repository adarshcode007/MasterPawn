import { useEffect, useState } from 'react';
import { Board } from './components/Board';
import { EvalBar } from './components/EvalBar';
import { FeedbackPanel } from './components/FeedbackPanel';
import { GameSummary } from './components/GameSummary';
import { MoveList } from './components/MoveList';
import { NewGameDialog } from './components/NewGameDialog';
import { SettingsPanel } from './components/SettingsPanel';
import { gameController } from './game/GameController';
import { useGameStore } from './store/gameStore';
import { useSettingsStore } from './store/settingsStore';

export function App() {
  const [newGameOpen, setNewGameOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const botRating = useSettingsStore((s) => s.botRating);
  const showEvalBar = useSettingsStore((s) => s.showEvalBar);

  const playerColor = useGameStore((s) => s.playerColor);
  const moves = useGameStore((s) => s.moves);
  const status = useGameStore((s) => s.status);
  const isBotThinking = useGameStore((s) => s.isBotThinking);
  const isHintLoading = useGameStore((s) => s.isHintLoading);
  const engineReady = useGameStore((s) => s.engineReady);
  const engineError = useGameStore((s) => s.engineError);
  const flipBoard = useGameStore((s) => s.flipBoard);

  useEffect(() => {
    void gameController.init();
  }, []);

  const canUndo =
    moves.length > 0 &&
    !(playerColor === 'b' && moves.length === 1 && moves[0].by === 'bot');

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col">
      <header className="border-b border-slate-800/80 bg-slate-900/60 backdrop-blur px-4 py-3">
        <div className="max-w-6xl mx-auto flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="text-xl font-bold tracking-tight text-white">
              MasterPawn
            </span>
            <span className="text-xs px-2 py-0.5 rounded-full bg-slate-800 text-slate-300 border border-slate-700">
              {engineReady ? 'Stockfish Ready' : 'Loading Engine…'}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setNewGameOpen(true)}
              className="px-3 py-1.5 rounded-lg text-sm font-semibold bg-sky-600 hover:bg-sky-500 text-white transition"
            >
              New Game
            </button>
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              className="px-3 py-1.5 rounded-lg text-sm bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 transition"
            >
              Settings
            </button>
          </div>
        </div>
      </header>

      {engineError && (
        <div className="max-w-6xl mx-auto w-full px-4 pt-3">
          <div className="rounded-lg border border-red-500/40 bg-red-500/10 px-4 py-2 text-sm text-red-300">
            Engine error: {engineError}
          </div>
        </div>
      )}

      <main className="flex-1 max-w-6xl w-full mx-auto p-4 flex flex-col lg:flex-row items-center lg:items-start justify-center gap-5">
        {/* Mobile horizontal eval bar */}
        {showEvalBar && (
          <div className="w-full max-w-[560px] lg:hidden">
            <EvalBar layout="horizontal" />
          </div>
        )}

        {/* Desktop vertical eval bar + board */}
        <div className="flex items-stretch justify-center gap-3 w-full max-w-[604px]">
          {showEvalBar && (
            <div className="hidden lg:flex">
              <EvalBar layout="vertical" />
            </div>
          )}
          <Board />
        </div>

        {/* Side panel */}
        <aside className="w-full max-w-[560px] lg:w-80 flex flex-col gap-3">
          <div className="rounded-lg border border-slate-800 bg-slate-900/90 px-3.5 py-2.5 flex items-center justify-between">
            <div>
              <div className="text-sm font-semibold text-slate-100">
                Bot ({botRating})
              </div>
              <div className="text-xs text-slate-400">
                You play {playerColor === 'w' ? 'White' : 'Black'}
              </div>
            </div>
            <button
              type="button"
              onClick={flipBoard}
              className="px-2.5 py-1 rounded text-xs bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700"
            >
              Flip
            </button>
          </div>

          <MoveList />

          <FeedbackPanel />

          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              disabled={!canUndo}
              onClick={() => gameController.undoMove()}
              className="py-2 rounded-lg text-sm font-medium bg-slate-800 hover:bg-slate-700 disabled:opacity-40 disabled:pointer-events-none text-slate-200 border border-slate-700 transition"
            >
              Undo
            </button>
            <button
              type="button"
              disabled={status !== 'playing' || isBotThinking || isHintLoading}
              onClick={() => void gameController.requestHint()}
              className="py-2 rounded-lg text-sm font-medium bg-slate-800 hover:bg-slate-700 disabled:opacity-40 disabled:pointer-events-none text-slate-200 border border-slate-700 transition"
            >
              {isHintLoading ? 'Hint…' : 'Hint'}
            </button>
            <button
              type="button"
              disabled={status !== 'playing'}
              onClick={() => gameController.resign()}
              className="py-2 rounded-lg text-sm font-medium bg-slate-800 hover:bg-red-900/50 disabled:opacity-40 disabled:pointer-events-none text-slate-200 border border-slate-700 transition"
            >
              Resign
            </button>
          </div>
        </aside>
      </main>

      <NewGameDialog open={newGameOpen} onClose={() => setNewGameOpen(false)} />
      <SettingsPanel open={settingsOpen} onClose={() => setSettingsOpen(false)} />
      <GameSummary />
    </div>
  );
}

export default App;

import { useEffect, useState } from 'react';
import { Board } from './components/Board';
import { EvalBar } from './components/EvalBar';
import { FeedbackPanel } from './components/FeedbackPanel';
import { GameSummary } from './components/GameSummary';
import { MobileBottomSheet } from './components/MobileBottomSheet';
import { MoveList } from './components/MoveList';
import { NewGameDialog } from './components/NewGameDialog';
import { PlayerBar } from './components/PlayerBar';
import { SettingsPanel } from './components/SettingsPanel';
import { gameController } from './game/GameController';
import { useGameStore } from './store/gameStore';
import { useSettingsStore } from './store/settingsStore';

export function App() {
  const [newGameOpen, setNewGameOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);
  const [resignConfirmOpen, setResignConfirmOpen] = useState(false);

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

  const canHint = status === 'playing' && !isBotThinking && !isHintLoading;
  const canResign = status === 'playing';

  return (
    <div className="min-h-dvh xl:h-dvh xl:overflow-hidden bg-slate-950 text-slate-100 flex flex-col overflow-x-hidden">
      {/* Header */}
      <header className="border-b border-slate-800/80 bg-slate-900/60 backdrop-blur px-3 sm:px-4 py-2.5 shrink-0">
        <div className="max-w-[1380px] mx-auto flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="text-lg sm:text-xl font-bold tracking-tight text-white">
              MasterPawn
            </span>
            <span className="hidden md:inline-flex text-xs px-2 py-0.5 rounded-full bg-slate-800 text-slate-300 border border-slate-700">
              {engineReady ? 'Stockfish Ready' : 'Loading Engine…'}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setNewGameOpen(true)}
              className="px-3 py-1.5 rounded-xl text-xs sm:text-sm font-semibold bg-sky-600 hover:bg-sky-500 text-white transition"
            >
              New Game
            </button>
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              className="hidden md:inline-flex px-3 py-1.5 rounded-xl text-sm bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 transition"
            >
              Settings
            </button>
          </div>
        </div>
      </header>

      {engineError && (
        <div className="max-w-[1380px] mx-auto w-full px-3 sm:px-4 pt-2 shrink-0">
          <div className="rounded-xl border border-red-500/40 bg-red-500/10 px-3 py-2 text-xs sm:text-sm text-red-300">
            Engine error: {engineError}
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1 min-h-0 w-full max-w-[1380px] mx-auto px-2 sm:px-4 py-2 sm:py-4 pb-[calc(4.5rem+env(safe-area-inset-bottom))] md:pb-4">
        {/* MOBILE (<768px) */}
        <div className="flex flex-col items-center gap-2 md:hidden w-full max-w-full">
          <div className="w-[min(calc(100vw-16px),calc(100dvh-260px))] min-w-[260px] flex flex-col gap-1.5">
            <PlayerBar role="bot" botRating={botRating} />
            {showEvalBar && <EvalBar layout="horizontal" />}
            <Board boardId="mobile-board" />
            <PlayerBar role="you" />
          </div>

          <div className="w-full max-w-[520px] flex flex-col gap-1.5">
            <FeedbackPanel
              variant="compact"
              onOpenSheet={() => setSheetOpen(true)}
            />
            <MoveList layout="horizontal" />
          </div>
        </div>

        {/* TABLET (768px–1279px) & DESKTOP (>=1280px) */}
        <div className="hidden md:grid md:grid-cols-[auto_1fr] xl:grid-cols-[auto_200px_minmax(320px,420px)] xl:justify-center gap-4 h-full items-stretch">
          {/* Column 1: Eval bar + Bot Bar / Board / You Bar */}
          <div className="flex items-stretch gap-2.5 h-full min-h-0">
            {showEvalBar && (
              <div className="py-11">
                <EvalBar layout="vertical" />
              </div>
            )}
            <div className="w-[min(420px,calc(100vw-400px),calc(100dvh-180px))] xl:w-[min(520px,calc(100dvh-180px))] flex flex-col justify-center gap-2">
              <PlayerBar role="bot" botRating={botRating} />
              <Board boardId="desktop-board" />
              <PlayerBar role="you" />
            </div>
          </div>

          {/* Tablet Right Panel (md to <xl): MoveHistory (40%) + Feedback (60%) side by side, buttons below */}
          <div className="flex flex-col gap-3 min-w-0 min-h-0 xl:hidden">
            <div className="flex-1 min-h-0 grid grid-cols-[2fr_3fr] gap-3">
              <MoveList layout="vertical" />
              <FeedbackPanel variant="full" />
            </div>
            <ActionButtonsRow
              canUndo={canUndo}
              canHint={canHint}
              canResign={canResign}
              isHintLoading={isHintLoading}
              onUndo={() => gameController.undoMove()}
              onHint={() => void gameController.requestHint()}
              onResign={() => setResignConfirmOpen(true)}
              onFlip={flipBoard}
            />
          </div>

          {/* Desktop Column 2 & 3 (>=1280px): Move History (200px) + Coach Feedback (320-420px) + shared action row */}
          <div className="hidden xl:contents">
            <div className="col-span-2 grid grid-cols-[200px_minmax(320px,420px)] grid-rows-[minmax(0,1fr)_auto] gap-x-4 gap-y-3 h-full min-h-0 py-1">
              <div className="min-h-0 h-full">
                <MoveList layout="vertical" />
              </div>
              <div className="min-h-0 h-full">
                <FeedbackPanel variant="full" />
              </div>
              <div className="col-span-2">
                <ActionButtonsRow
                  canUndo={canUndo}
                  canHint={canHint}
                  canResign={canResign}
                  isHintLoading={isHintLoading}
                  onUndo={() => gameController.undoMove()}
                  onHint={() => void gameController.requestHint()}
                  onResign={() => setResignConfirmOpen(true)}
                  onFlip={flipBoard}
                />
              </div>
            </div>
          </div>
        </div>
      </main>

      {/* Mobile Fixed Bottom Action Bar */}
      <nav
        aria-label="Game actions"
        className="md:hidden fixed bottom-0 inset-x-0 z-40 border-t border-slate-800 bg-slate-900/95 backdrop-blur px-2 pt-1 pb-[max(0.25rem,env(safe-area-inset-bottom))]"
      >
        <div className="grid grid-cols-5 gap-1">
          <button
            type="button"
            disabled={!canUndo}
            onClick={() => gameController.undoMove()}
            className="min-h-[44px] flex flex-col items-center justify-center rounded-xl text-slate-200 hover:bg-slate-800 disabled:opacity-35 disabled:pointer-events-none"
          >
            <span className="text-base leading-none">↩</span>
            <span className="text-[10px] mt-0.5">Undo</span>
          </button>

          <button
            type="button"
            disabled={!canHint}
            onClick={() => void gameController.requestHint()}
            className="min-h-[44px] flex flex-col items-center justify-center rounded-xl text-slate-200 hover:bg-slate-800 disabled:opacity-35 disabled:pointer-events-none"
          >
            <span className="text-base leading-none">💡</span>
            <span className="text-[10px] mt-0.5">{isHintLoading ? '…' : 'Hint'}</span>
          </button>

          <button
            type="button"
            disabled={!canResign}
            onClick={() => setResignConfirmOpen(true)}
            className="min-h-[44px] flex flex-col items-center justify-center rounded-xl text-red-400 hover:bg-slate-800 disabled:opacity-35 disabled:pointer-events-none"
          >
            <span className="text-base leading-none">🏳</span>
            <span className="text-[10px] mt-0.5">Resign</span>
          </button>

          <button
            type="button"
            onClick={flipBoard}
            className="min-h-[44px] flex flex-col items-center justify-center rounded-xl text-slate-200 hover:bg-slate-800"
          >
            <span className="text-base leading-none">⇅</span>
            <span className="text-[10px] mt-0.5">Flip</span>
          </button>

          <button
            type="button"
            onClick={() => setMoreMenuOpen((v) => !v)}
            className="min-h-[44px] flex flex-col items-center justify-center rounded-xl text-slate-200 hover:bg-slate-800"
          >
            <span className="text-base leading-none">⋯</span>
            <span className="text-[10px] mt-0.5">More</span>
          </button>
        </div>

        {moreMenuOpen && (
          <div className="absolute bottom-full right-2 mb-2 w-44 rounded-xl border border-slate-700 bg-slate-900 shadow-2xl p-1.5 space-y-1">
            <button
              type="button"
              onClick={() => {
                setMoreMenuOpen(false);
                setSettingsOpen(true);
              }}
              className="w-full text-left px-3 py-2 rounded-lg text-sm text-slate-200 hover:bg-slate-800"
            >
              Settings
            </button>
            <button
              type="button"
              onClick={() => {
                setMoreMenuOpen(false);
                setNewGameOpen(true);
              }}
              className="w-full text-left px-3 py-2 rounded-lg text-sm text-sky-300 hover:bg-slate-800"
            >
              New Game
            </button>
          </div>
        )}
      </nav>

      {/* Modals & Bottom Sheet */}
      <MobileBottomSheet open={sheetOpen} onClose={() => setSheetOpen(false)} />
      <NewGameDialog open={newGameOpen} onClose={() => setNewGameOpen(false)} />
      <SettingsPanel open={settingsOpen} onClose={() => setSettingsOpen(false)} />
      <GameSummary />

      {resignConfirmOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <div className="w-full max-w-xs rounded-xl border border-slate-700 bg-slate-900 p-5 shadow-2xl space-y-4">
            <h2 className="text-base font-bold text-slate-100">Resign game?</h2>
            <p className="text-xs text-slate-400">
              This will end the current game as a loss and open the game summary.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setResignConfirmOpen(false)}
                className="px-3.5 py-1.5 rounded-xl text-xs font-medium bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  setResignConfirmOpen(false);
                  gameController.resign();
                }}
                className="px-3.5 py-1.5 rounded-xl text-xs font-semibold bg-red-600 hover:bg-red-500 text-white"
              >
                Resign
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

interface ActionButtonsRowProps {
  canUndo: boolean;
  canHint: boolean;
  canResign: boolean;
  isHintLoading: boolean;
  onUndo: () => void;
  onHint: () => void;
  onResign: () => void;
  onFlip: () => void;
}

function ActionButtonsRow({
  canUndo,
  canHint,
  canResign,
  isHintLoading,
  onUndo,
  onHint,
  onResign,
  onFlip,
}: ActionButtonsRowProps) {
  return (
    <div className="grid grid-cols-4 gap-2 shrink-0">
      <button
        type="button"
        disabled={!canUndo}
        onClick={onUndo}
        className="py-2 rounded-xl text-xs sm:text-sm font-medium bg-slate-800 hover:bg-slate-700 disabled:opacity-40 disabled:pointer-events-none text-slate-200 border border-slate-700 transition"
      >
        Undo
      </button>
      <button
        type="button"
        disabled={!canHint}
        onClick={onHint}
        className="py-2 rounded-xl text-xs sm:text-sm font-medium bg-slate-800 hover:bg-slate-700 disabled:opacity-40 disabled:pointer-events-none text-slate-200 border border-slate-700 transition"
      >
        {isHintLoading ? 'Hint…' : 'Hint'}
      </button>
      <button
        type="button"
        disabled={!canResign}
        onClick={onResign}
        className="py-2 rounded-xl text-xs sm:text-sm font-medium bg-slate-800 hover:bg-red-950/60 disabled:opacity-40 disabled:pointer-events-none text-red-400 border border-slate-700 transition"
      >
        Resign
      </button>
      <button
        type="button"
        onClick={onFlip}
        className="py-2 rounded-xl text-xs sm:text-sm font-medium bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 transition"
      >
        Flip
      </button>
    </div>
  );
}

export default App;

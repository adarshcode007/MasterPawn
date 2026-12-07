import { gameAccuracy } from '../analysis/accuracy';
import { gameController } from '../game/GameController';
import { useGameStore } from '../store/gameStore';
import type { Label } from '../types';
import { LABEL_META } from './labelMeta';

const LABELS_ORDER: Label[] = [
  'best',
  'excellent',
  'good',
  'inaccuracy',
  'mistake',
  'blunder',
];

export function GameSummary() {
  const showSummary = useGameStore((s) => s.showSummary);
  const setShowSummary = useGameStore((s) => s.setShowSummary);
  const moves = useGameStore((s) => s.moves);
  const result = useGameStore((s) => s.result);
  const reason = useGameStore((s) => s.gameOverReason);
  const playerColor = useGameStore((s) => s.playerColor);
  const usedHintInGame = useGameStore((s) => s.usedHintInGame);

  if (!showSummary) return null;

  const accuracy = gameAccuracy(moves);
  const playerMoves = moves.filter((m) => m.by === 'player');

  const counts: Record<Label, number> = {
    best: 0,
    excellent: 0,
    good: 0,
    inaccuracy: 0,
    mistake: 0,
    blunder: 0,
  };
  for (const m of playerMoves) {
    if (m.label) counts[m.label] += 1;
  }

  const biggestMistakes = playerMoves
    .filter((m) => m.label === 'blunder' || m.label === 'mistake')
    .sort((a, b) => (b.winLoss ?? 0) - (a.winLoss ?? 0))
    .slice(0, 3);

  const playerWon =
    (result === '1-0' && playerColor === 'w') ||
    (result === '0-1' && playerColor === 'b');
  const headline =
    result === '1/2-1/2' ? 'Draw' : playerWon ? 'You Won!' : 'Bot Won';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
      <div className="w-full max-w-md rounded-xl border border-slate-700 bg-slate-900 p-5 shadow-2xl space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-xl font-bold text-slate-100">{headline}</h2>
            <p className="text-xs text-slate-400">
              {result} • {reason}
              {usedHintInGame ? ' • Assisted (Hint used)' : ''}
            </p>
          </div>
          <div className="text-right">
            <div className="text-2xl font-bold font-mono text-sky-400">{accuracy}%</div>
            <div className="text-[11px] text-slate-400 uppercase tracking-wider">Accuracy</div>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2">
          {LABELS_ORDER.map((label) => {
            const meta = LABEL_META[label];
            return (
              <div
                key={label}
                className="rounded-lg border border-slate-800 bg-slate-950/60 px-2.5 py-2 flex items-center justify-between"
              >
                <span className={`text-xs font-medium ${meta.textClass}`}>
                  {meta.symbol} {meta.text}
                </span>
                <span className="font-mono text-sm font-bold text-slate-200">
                  {counts[label]}
                </span>
              </div>
            );
          })}
        </div>

        {biggestMistakes.length > 0 && (
          <div className="space-y-1.5">
            <h3 className="text-xs uppercase tracking-wider text-slate-400 font-semibold">
              Biggest Mistakes
            </h3>
            <div className="space-y-1">
              {biggestMistakes.map((m) => (
                <div
                  key={m.ply}
                  className="text-xs rounded bg-slate-800/70 px-3 py-1.5 flex items-center justify-between"
                >
                  <span>
                    Move {Math.ceil(m.ply / 2)}:{' '}
                    <span className="font-mono font-semibold text-red-300">{m.san}</span>
                  </span>
                  {m.bestMove && (
                    <span className="text-slate-400">
                      Best:{' '}
                      <span className="font-mono font-semibold text-emerald-400">
                        {m.bestMove}
                      </span>
                    </span>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={() => setShowSummary(false)}
            className="px-4 py-2 rounded-lg text-sm bg-slate-800 hover:bg-slate-700 text-slate-300"
          >
            Inspect Board
          </button>
          <button
            type="button"
            onClick={() => void gameController.startNewGame()}
            className="px-4 py-2 rounded-lg text-sm font-semibold bg-sky-600 hover:bg-sky-500 text-white"
          >
            Play Again
          </button>
        </div>
      </div>
    </div>
  );
}

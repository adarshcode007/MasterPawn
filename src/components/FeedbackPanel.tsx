import { gameController } from '../game/GameController';
import { useGameStore } from '../store/gameStore';
import { LABEL_META } from './labelMeta';

export function FeedbackPanel() {
  const moves = useGameStore((s) => s.moves);
  const hintMove = useGameStore((s) => s.hintMove);
  const isBotThinking = useGameStore((s) => s.isBotThinking);
  const status = useGameStore((s) => s.status);
  const gameOverReason = useGameStore((s) => s.gameOverReason);
  const result = useGameStore((s) => s.result);
  const explanation = useGameStore((s) => s.explanation);
  const isExplaining = useGameStore((s) => s.isExplaining);

  const lastPlayerMove = [...moves].reverse().find((m) => m.by === 'player');
  const canExplain =
    Boolean(hintMove) || Boolean(lastPlayerMove && !lastPlayerMove.analyzing);

  return (
    <div
      data-testid="feedback-panel"
      className="rounded-lg border border-slate-800 bg-slate-900/90 p-3.5 space-y-2.5"
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs uppercase tracking-wider text-slate-400 font-semibold">
          Coach Feedback
        </span>
        <div className="flex items-center gap-2">
          {isBotThinking && (
            <span className="text-xs text-sky-400 flex items-center gap-1.5">
              <span className="inline-block w-2.5 h-2.5 border-2 border-sky-400 border-t-transparent rounded-full animate-spin" />
              Bot thinking…
            </span>
          )}
          {canExplain && (
            <button
              type="button"
              disabled={isExplaining}
              onClick={() => void gameController.explainCurrentMove()}
              className="px-2.5 py-1 rounded text-xs font-semibold bg-indigo-600/80 hover:bg-indigo-500 disabled:opacity-50 text-white transition"
            >
              {isExplaining ? 'Explaining…' : 'Explain'}
            </button>
          )}
        </div>
      </div>

      {status === 'gameover' ? (
        <div className="text-sm text-slate-200">
          Game over ({result}) — <span className="font-semibold">{gameOverReason}</span>
        </div>
      ) : hintMove ? (
        <div className="text-sm text-sky-300">
          Hint: Try <span className="font-mono font-bold">{hintMove.san}</span>
        </div>
      ) : !lastPlayerMove ? (
        <p className="text-sm text-slate-400">
          Play a move to receive instant engine feedback.
        </p>
      ) : lastPlayerMove.analyzing ? (
        <div className="flex items-center gap-2 text-sm text-slate-300">
          <span className="inline-block w-3.5 h-3.5 border-2 border-slate-300 border-t-transparent rounded-full animate-spin" />
          Analyzing <span className="font-mono font-semibold">{lastPlayerMove.san}</span>…
        </div>
      ) : lastPlayerMove.label ? (
        (() => {
          const meta = LABEL_META[lastPlayerMove.label];
          return (
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span
                  data-testid="feedback-label"
                  className={`text-sm font-bold ${meta.textClass}`}
                >
                  {meta.symbol} {meta.text}
                </span>
                <span className="text-xs text-slate-400 font-mono">
                  ({lastPlayerMove.san})
                </span>
              </div>
              {lastPlayerMove.label !== 'best' && lastPlayerMove.bestMove && (
                <p className="text-sm text-slate-300">
                  Best was{' '}
                  <span className="font-mono font-semibold text-emerald-400">
                    {lastPlayerMove.bestMove}
                  </span>
                </p>
              )}
              {lastPlayerMove.label === 'best' && (
                <p className="text-xs text-slate-400">
                  You found the engine&apos;s top choice.
                </p>
              )}
            </div>
          );
        })()
      ) : (
        <p className="text-sm text-slate-400">Move played: {lastPlayerMove.san}</p>
      )}

      {explanation && (
        <div
          data-testid="move-explanation"
          className="rounded-md border border-indigo-500/30 bg-slate-950/70 p-2.5 space-y-2 text-xs"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="font-semibold text-indigo-300">
              Why <span className="font-mono">{explanation.moveSan}</span> works
            </span>
            <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-800 text-slate-300 border border-slate-700">
              {explanation.source === 'llm' ? 'AI Coach' : 'Engine Line'}
            </span>
          </div>
          <p className="text-slate-200 leading-relaxed">{explanation.whyItWorks}</p>
          <div>
            <span className="font-semibold text-amber-300">Opponent counters: </span>
            <span className="text-slate-300 leading-relaxed">
              {explanation.opponentCounters}
            </span>
          </div>
          {explanation.pvLine.length > 0 && (
            <div className="text-[11px] text-slate-400 font-mono pt-0.5 border-t border-slate-800">
              Line: {explanation.pvLine.join(' ')}
            </div>
          )}
          {explanation.warning && (
            <div className="text-[11px] text-amber-400/90">{explanation.warning}</div>
          )}
        </div>
      )}
    </div>
  );
}

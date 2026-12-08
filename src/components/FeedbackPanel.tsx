import { Chess } from 'chess.js';
import { useMemo, useState } from 'react';
import { gameController } from '../game/GameController';
import { useGameStore } from '../store/gameStore';
import type { Color } from '../types';
import { LABEL_META } from './labelMeta';

interface FeedbackPanelProps {
  variant?: 'full' | 'compact';
  inBottomSheet?: boolean;
  onOpenSheet?: () => void;
}

function formatEvalShort(
  cpWhite: number | undefined,
  mateWhite: number | undefined,
  playerColor: Color,
): string | null {
  if (mateWhite !== undefined) {
    const m = playerColor === 'w' ? mateWhite : -mateWhite;
    return `${m > 0 ? '+' : '-'}M${Math.abs(m)}`;
  }
  if (cpWhite === undefined) return null;
  const cp = playerColor === 'w' ? cpWhite : -cpWhite;
  const pawns = cp / 100;
  const sign = pawns > 0.05 ? '+' : '';
  return `${sign}${pawns.toFixed(1)}`;
}

interface PvChip {
  san: string;
  from: string;
  to: string;
}

function buildPvChips(fen: string, pvSan: string[]): PvChip[] {
  if (!fen || pvSan.length === 0) return [];
  try {
    const chess = new Chess(fen);
    const chips: PvChip[] = [];
    for (const san of pvSan) {
      const m = chess.move(san);
      if (!m) break;
      chips.push({ san: m.san, from: m.from, to: m.to });
    }
    return chips;
  } catch {
    return [];
  }
}

export function FeedbackPanel({
  variant = 'full',
  inBottomSheet = false,
  onOpenSheet,
}: FeedbackPanelProps) {
  const fen = useGameStore((s) => s.fen);
  const moves = useGameStore((s) => s.moves);
  const playerColor = useGameStore((s) => s.playerColor);
  const hintMove = useGameStore((s) => s.hintMove);
  const status = useGameStore((s) => s.status);
  const gameOverReason = useGameStore((s) => s.gameOverReason);
  const result = useGameStore((s) => s.result);
  const explanation = useGameStore((s) => s.explanation);
  const isExplaining = useGameStore((s) => s.isExplaining);
  const setPreviewArrow = useGameStore((s) => s.setPreviewArrow);

  const [expanded, setExpanded] = useState(false);

  const lastPlayerMove = [...moves].reverse().find((m) => m.by === 'player');
  const canExplain =
    Boolean(hintMove) || Boolean(lastPlayerMove && !lastPlayerMove.analyzing);

  const activeMeta = lastPlayerMove?.label ? LABEL_META[lastPlayerMove.label] : null;
  const leftBorderClass = activeMeta ? activeMeta.leftBorderClass : 'border-l-slate-700';

  const evalBeforeStr = formatEvalShort(
    lastPlayerMove?.evalBefore,
    lastPlayerMove?.mateBefore,
    playerColor,
  );
  const evalAfterStr = formatEvalShort(
    lastPlayerMove?.evalAfter,
    lastPlayerMove?.mateAfter,
    playerColor,
  );

  const pvStartFen = useMemo(() => {
    if (hintMove) return fen;
    return lastPlayerMove?.fenBefore ?? fen;
  }, [hintMove, fen, lastPlayerMove]);

  const pvChips = useMemo(
    () => (explanation ? buildPvChips(pvStartFen, explanation.pvLine) : []),
    [explanation, pvStartFen],
  );

  function handleExplainClick() {
    if (onOpenSheet) {
      onOpenSheet();
    }
    if (!explanation && canExplain && !isExplaining) {
      void gameController.explainCurrentMove();
    } else if (variant === 'full' && canExplain && !isExplaining) {
      void gameController.explainCurrentMove();
    }
  }

  // Mobile compact 1-line strip
  if (variant === 'compact') {
    return (
      <div
        data-testid="feedback-panel-compact"
        onClick={() => {
          if (canExplain && onOpenSheet) {
            handleExplainClick();
          }
        }}
        className={`w-full px-3 py-2 rounded-xl border border-slate-800 border-l-[3px] ${leftBorderClass} bg-slate-900/95 flex items-center justify-between gap-2 min-h-[40px]`}
      >
        <div className="flex items-center gap-2 min-w-0 text-xs truncate">
          {status === 'gameover' ? (
            <span className="text-slate-200 font-medium truncate">
              Game over ({result}) — {gameOverReason}
            </span>
          ) : hintMove ? (
            <span className="text-sky-300 truncate">
              Hint: <span className="font-mono font-bold">{hintMove.san}</span>
            </span>
          ) : !lastPlayerMove ? (
            <span className="text-slate-400 truncate">Make a move to get feedback</span>
          ) : lastPlayerMove.analyzing ? (
            <span className="flex items-center gap-1.5 text-slate-300">
              <span className="inline-block w-3 h-3 border-2 border-slate-300 border-t-transparent rounded-full animate-spin" />
              Analyzing <span className="font-mono">{lastPlayerMove.san}</span>…
            </span>
          ) : activeMeta ? (
            <span className="truncate">
              <span className={`font-bold ${activeMeta.textClass}`}>
                {activeMeta.symbol} {activeMeta.text}
              </span>
              {lastPlayerMove.label !== 'best' && lastPlayerMove.bestMove && (
                <span className="text-slate-300">
                  {' '}
                  · Best was{' '}
                  <span className={`font-mono font-semibold ${activeMeta.textClass}`}>
                    {lastPlayerMove.bestMove}
                  </span>
                </span>
              )}
            </span>
          ) : (
            <span className="text-slate-300 truncate">Played {lastPlayerMove.san}</span>
          )}
        </div>

        {canExplain && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              handleExplainClick();
            }}
            className="shrink-0 px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-indigo-600/90 hover:bg-indigo-500 text-white"
          >
            {isExplaining ? '…' : 'Explain'}
          </button>
        )}
      </div>
    );
  }

  return (
    <div
      data-testid="feedback-panel"
      className={`h-full flex flex-col rounded-xl border border-slate-800 border-l-[3px] ${leftBorderClass} bg-slate-900/90 overflow-hidden`}
    >
      <div className="px-3.5 py-2.5 border-b border-slate-800 flex items-center justify-between gap-2 shrink-0">
        <span className="text-xs uppercase tracking-wider text-slate-400 font-semibold">
          Coach Feedback
        </span>
        {canExplain && (
          <button
            type="button"
            disabled={isExplaining}
            onClick={() => void gameController.explainCurrentMove()}
            className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-indigo-600/85 hover:bg-indigo-500 disabled:opacity-50 text-white transition"
          >
            {isExplaining ? 'Explaining…' : 'Explain'}
          </button>
        )}
      </div>

      <div className="flex-1 overflow-y-auto p-3.5 space-y-3">
        {status === 'gameover' && (
          <div className="text-sm text-slate-200 rounded-lg bg-slate-950/60 px-3 py-2 border border-slate-800">
            Game over ({result}) — <span className="font-semibold">{gameOverReason}</span>
          </div>
        )}

        {hintMove ? (
          <div className="text-sm text-sky-300">
            Hint: Try <span className="font-mono font-bold">{hintMove.san}</span>
          </div>
        ) : !lastPlayerMove ? (
          <p className="text-sm text-slate-400">Make a move to get feedback</p>
        ) : lastPlayerMove.analyzing ? (
          <div className="space-y-2.5 animate-pulse" aria-label="Analyzing move">
            <div className="h-5 w-36 rounded bg-slate-800" />
            <div className="h-4 w-28 rounded bg-slate-800/80" />
          </div>
        ) : activeMeta ? (
          <div className="space-y-1">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2">
                <span
                  data-testid="feedback-label"
                  className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md border text-sm font-bold ${activeMeta.badgeClass}`}
                >
                  <span>{activeMeta.symbol}</span>
                  <span>{activeMeta.text}</span>
                </span>
                <span className="text-sm font-mono font-semibold text-slate-100">
                  {lastPlayerMove.san}
                </span>
              </div>
              {evalBeforeStr && evalAfterStr && (
                <span className="text-xs font-mono text-slate-400">
                  {evalBeforeStr} → {evalAfterStr}
                </span>
              )}
            </div>

            {lastPlayerMove.label !== 'best' && lastPlayerMove.bestMove && (
              <p className="text-sm text-slate-300 pt-0.5">
                Best was{' '}
                <span className={`font-mono font-semibold ${activeMeta.textClass}`}>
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
        ) : (
          <p className="text-sm text-slate-300">Move played: {lastPlayerMove.san}</p>
        )}

        {isExplaining && !explanation && (
          <div className="rounded-lg border border-indigo-500/20 bg-slate-950/60 p-3 space-y-2 animate-pulse">
            <div className="h-3.5 w-32 rounded bg-slate-800" />
            <div className="h-3 w-full rounded bg-slate-800/80" />
            <div className="h-3 w-5/6 rounded bg-slate-800/80" />
          </div>
        )}

        {explanation && (
          <div
            data-testid="move-explanation"
            className="rounded-xl border border-indigo-500/30 bg-slate-950/70 p-3 space-y-3 text-xs"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-indigo-300">
                Intuition for <span className="font-mono">{explanation.moveSan}</span>
              </span>
              <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-800 text-slate-300 border border-slate-700">
                {explanation.source === 'llm' ? 'AI Coach (Groq)' : 'Engine Line'}
              </span>
            </div>

            <div>
              <p
                className={`text-slate-200 leading-relaxed ${
                  !inBottomSheet && !expanded ? 'line-clamp-3' : ''
                }`}
              >
                {explanation.thoughtProcess}
              </p>
              {!inBottomSheet && (
                <button
                  type="button"
                  onClick={() => setExpanded((v) => !v)}
                  className="mt-1 text-[11px] font-semibold text-indigo-400 hover:text-indigo-300"
                >
                  {expanded ? 'Show less' : 'Show more'}
                </button>
              )}
            </div>

            {explanation.moveBreakdown.length > 0 && (
              <div className="space-y-1.5">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  Multi-order thinking
                </div>
                <div className="space-y-1.5">
                  {explanation.moveBreakdown.map((step, idx) => (
                    <div
                      key={`${step.move}-${idx}`}
                      className="flex items-start gap-1.5 leading-snug"
                    >
                      <span
                        className={`shrink-0 px-1.5 py-0.5 rounded text-[10px] font-semibold ${
                          step.actor === 'You'
                            ? 'bg-sky-500/20 text-sky-300'
                            : 'bg-rose-500/20 text-rose-300'
                        }`}
                      >
                        {step.actor === 'You' ? 'You' : 'Opp'}
                      </span>
                      <span className="font-mono font-semibold text-slate-100 shrink-0">
                        {step.move}
                      </span>
                      <span className="text-slate-300">— {step.why}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="space-y-1">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-amber-300/90">
                Opponent counters
              </div>
              <p className="text-slate-300 leading-relaxed">
                {explanation.opponentCounters}
              </p>
            </div>

            {pvChips.length > 0 && (
              <div className="space-y-1.5 pt-2 border-t border-slate-800">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  Line (hover or tap to preview)
                </div>
                <div className="flex flex-wrap gap-1">
                  {pvChips.map((chip, idx) => (
                    <button
                      key={`${chip.san}-${idx}`}
                      type="button"
                      onMouseEnter={() =>
                        setPreviewArrow({ from: chip.from, to: chip.to })
                      }
                      onMouseLeave={() => setPreviewArrow(null)}
                      onClick={() =>
                        setPreviewArrow({ from: chip.from, to: chip.to })
                      }
                      className="px-1.5 py-0.5 rounded bg-slate-800 hover:bg-indigo-600/40 border border-slate-700 font-mono text-[11px] text-slate-200 transition"
                    >
                      {chip.san}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {explanation.warning && (
              <div className="text-[11px] text-amber-400/90">{explanation.warning}</div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

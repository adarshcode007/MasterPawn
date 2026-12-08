import { useEffect, useRef } from 'react';
import { useGameStore } from '../store/gameStore';
import type { MoveRecord } from '../types';
import { LABEL_META } from './labelMeta';

interface MoveRow {
  moveNumber: number;
  white?: MoveRecord;
  black?: MoveRecord;
}

interface MoveListProps {
  layout?: 'vertical' | 'horizontal';
}

function MoveCell({
  move,
  isActive,
  onSelect,
}: {
  move?: MoveRecord;
  isActive: boolean;
  onSelect: (ply: number) => void;
}) {
  if (!move) return <td className="px-1.5 py-1" />;

  const meta = move.label ? LABEL_META[move.label] : null;

  return (
    <td className="px-1 py-0.5">
      <button
        type="button"
        onClick={() => onSelect(move.ply)}
        className={`w-full px-1.5 py-1 rounded flex items-center justify-between gap-1 text-left transition ${
          isActive
            ? 'bg-sky-500/25 text-white ring-1 ring-sky-400/50'
            : 'hover:bg-slate-800/70 text-slate-200'
        }`}
      >
        <span className="font-mono text-xs font-medium truncate">{move.san}</span>
        {move.by === 'player' && move.analyzing && (
          <span
            className="inline-block w-3 h-3 shrink-0 border-2 border-slate-400 border-t-transparent rounded-full animate-spin"
            title="Analyzing move"
          />
        )}
        {move.by === 'player' && !move.analyzing && meta && (
          <span
            className={`text-[10px] font-bold px-1 py-0.2 rounded border shrink-0 leading-tight ${meta.badgeClass}`}
            title={meta.text}
          >
            {meta.symbol}
          </span>
        )}
      </button>
    </td>
  );
}

export function MoveList({ layout = 'vertical' }: MoveListProps) {
  const moves = useGameStore((s) => s.moves);
  const viewingPly = useGameStore((s) => s.viewingPly);
  const setViewingPly = useGameStore((s) => s.setViewingPly);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  const activePly = viewingPly ?? (moves.length > 0 ? moves[moves.length - 1].ply : null);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el || viewingPly !== null) return;
    if (layout === 'horizontal') {
      el.scrollLeft = el.scrollWidth;
    } else {
      el.scrollTop = el.scrollHeight;
    }
  }, [moves.length, layout, viewingPly]);

  function handleSelectPly(ply: number) {
    if (moves.length > 0 && ply === moves[moves.length - 1].ply) {
      setViewingPly(null);
    } else {
      setViewingPly(ply);
    }
  }

  const rows: MoveRow[] = [];
  for (let i = 0; i < moves.length; i += 2) {
    rows.push({
      moveNumber: Math.floor(i / 2) + 1,
      white: moves[i],
      black: moves[i + 1],
    });
  }

  if (layout === 'horizontal') {
    return (
      <div
        ref={scrollRef}
        className="w-full h-10 px-2.5 rounded-xl border border-slate-800 bg-slate-900/90 flex items-center gap-2 overflow-x-auto whitespace-nowrap"
      >
        {rows.length === 0 ? (
          <span className="text-xs text-slate-400">No moves yet</span>
        ) : (
          rows.map((row) => (
            <div key={row.moveNumber} className="inline-flex items-center gap-1 shrink-0 text-xs">
              <span className="text-slate-500 font-mono">{row.moveNumber}.</span>
              {row.white && (
                <button
                  type="button"
                  onClick={() => handleSelectPly(row.white!.ply)}
                  className={`px-1.5 py-0.5 rounded font-mono inline-flex items-center gap-1 ${
                    activePly === row.white.ply
                      ? 'bg-sky-500/25 text-white'
                      : 'text-slate-200 hover:bg-slate-800'
                  }`}
                >
                  <span>{row.white.san}</span>
                  {row.white.by === 'player' && row.white.label && (
                    <span className={LABEL_META[row.white.label].textClass}>
                      {LABEL_META[row.white.label].symbol}
                    </span>
                  )}
                </button>
              )}
              {row.black && (
                <button
                  type="button"
                  onClick={() => handleSelectPly(row.black!.ply)}
                  className={`px-1.5 py-0.5 rounded font-mono inline-flex items-center gap-1 ${
                    activePly === row.black.ply
                      ? 'bg-sky-500/25 text-white'
                      : 'text-slate-200 hover:bg-slate-800'
                  }`}
                >
                  <span>{row.black.san}</span>
                  {row.black.by === 'player' && row.black.label && (
                    <span className={LABEL_META[row.black.label].textClass}>
                      {LABEL_META[row.black.label].symbol}
                    </span>
                  )}
                </button>
              )}
            </div>
          ))
        )}
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col rounded-xl border border-slate-800 bg-slate-900/90 overflow-hidden">
      <div className="px-3 py-2 border-b border-slate-800 flex items-center justify-between gap-2 shrink-0">
        <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
          Moves
        </span>
        {viewingPly !== null && (
          <button
            type="button"
            onClick={() => setViewingPly(null)}
            className="text-[11px] font-semibold text-sky-400 hover:text-sky-300"
          >
            Back to game
          </button>
        )}
      </div>

      <div ref={scrollRef} className="flex-1 overflow-y-auto">
        {rows.length === 0 ? (
          <div className="h-full min-h-[120px] flex items-center justify-center text-xs text-slate-400 px-3 text-center">
            No moves yet
          </div>
        ) : (
          <table className="w-full border-collapse text-xs">
            <tbody>
              {rows.map((row) => (
                <tr
                  key={row.moveNumber}
                  className="odd:bg-slate-900/40 even:bg-slate-950/35"
                >
                  <td className="w-8 pl-2.5 pr-1 py-1 text-[11px] font-mono text-slate-500 select-none">
                    {row.moveNumber}.
                  </td>
                  <MoveCell
                    move={row.white}
                    isActive={activePly === row.white?.ply}
                    onSelect={handleSelectPly}
                  />
                  <MoveCell
                    move={row.black}
                    isActive={activePly === row.black?.ply}
                    onSelect={handleSelectPly}
                  />
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

import { useEffect, useRef } from 'react';
import { useGameStore } from '../store/gameStore';
import type { MoveRecord } from '../types';
import { LABEL_META } from './labelMeta';

interface MoveRow {
  moveNumber: number;
  white?: MoveRecord;
  black?: MoveRecord;
}

function MoveCell({ move }: { move?: MoveRecord }) {
  if (!move) return <div className="px-2 py-1" />;

  const meta = move.label ? LABEL_META[move.label] : null;

  return (
    <div className="px-2 py-1 flex items-center justify-between gap-1.5 rounded hover:bg-slate-800/60">
      <span className="font-mono text-sm text-slate-100">{move.san}</span>
      {move.by === 'player' && move.analyzing && (
        <span
          className="inline-block w-3 h-3 border-2 border-slate-400 border-t-transparent rounded-full animate-spin"
          title="Analyzing move"
        />
      )}
      {move.by === 'player' && !move.analyzing && meta && (
        <span
          className={`text-[11px] font-semibold px-1.5 py-0.5 rounded border ${meta.badgeClass}`}
          title={meta.text}
        >
          {meta.symbol}
        </span>
      )}
    </div>
  );
}

export function MoveList() {
  const moves = useGameStore((s) => s.moves);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [moves.length]);

  const rows: MoveRow[] = [];
  for (let i = 0; i < moves.length; i += 2) {
    rows.push({
      moveNumber: Math.floor(i / 2) + 1,
      white: moves[i],
      black: moves[i + 1],
    });
  }

  return (
    <div
      ref={scrollRef}
      className="flex-1 min-h-[180px] max-h-[300px] overflow-y-auto rounded-lg border border-slate-800 bg-slate-900/70 p-2"
    >
      {rows.length === 0 ? (
        <div className="h-full flex items-center justify-center text-sm text-slate-500">
          No moves yet
        </div>
      ) : (
        <div className="space-y-0.5">
          {rows.map((row) => (
            <div
              key={row.moveNumber}
              className="grid grid-cols-[2.2rem_1fr_1fr] items-center text-sm"
            >
              <span className="text-xs text-slate-500 font-mono pl-1">{row.moveNumber}.</span>
              <MoveCell move={row.white} />
              <MoveCell move={row.black} />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

import { useMemo } from 'react';
import { getAdvantageForSide, getMaterialInfo } from '../analysis/material';
import { useGameStore } from '../store/gameStore';
import type { Color } from '../types';

interface PlayerBarProps {
  role: 'bot' | 'you';
  botRating?: number;
}

export function PlayerBar({ role, botRating }: PlayerBarProps) {
  const fen = useGameStore((s) => s.fen);
  const moves = useGameStore((s) => s.moves);
  const viewingPly = useGameStore((s) => s.viewingPly);
  const playerColor = useGameStore((s) => s.playerColor);
  const isBotThinking = useGameStore((s) => s.isBotThinking);

  const displayedFen =
    viewingPly !== null && moves[viewingPly - 1] ? moves[viewingPly - 1].fenAfter : fen;

  const sideColor: Color = role === 'you' ? playerColor : playerColor === 'w' ? 'b' : 'w';

  const { captured, advantage } = useMemo(() => {
    const info = getMaterialInfo(displayedFen);
    return {
      captured: sideColor === 'w' ? info.capturedByWhite : info.capturedByBlack,
      advantage: getAdvantageForSide(info, sideColor),
    };
  }, [displayedFen, sideColor]);

  const isBot = role === 'bot';

  return (
    <div className="w-full h-9 px-3 rounded-xl border border-slate-800 bg-slate-900/90 flex items-center justify-between gap-2 text-xs">
      <div className="flex items-center gap-2 min-w-0">
        <span
          className={`w-6 h-6 rounded-lg flex items-center justify-center text-xs font-bold shrink-0 border ${
            isBot
              ? 'bg-slate-800 border-slate-700 text-sky-300'
              : 'bg-sky-600/20 border-sky-500/40 text-sky-300'
          }`}
          aria-hidden="true"
        >
          {isBot ? '🤖' : '♟'}
        </span>
        <span className="font-semibold text-slate-100 truncate">
          {isBot ? `Bot · ${botRating ?? 1500}` : 'You'}
        </span>
        <span className="text-[11px] text-slate-400 hidden sm:inline">
          ({sideColor === 'w' ? 'White' : 'Black'})
        </span>
        {isBot && isBotThinking && (
          <span className="flex items-center gap-1 text-[11px] text-sky-400">
            <span className="inline-block w-2 h-2 border-2 border-sky-400 border-t-transparent rounded-full animate-spin" />
            <span className="hidden sm:inline">thinking…</span>
          </span>
        )}
      </div>

      <div className="flex items-center gap-1.5 shrink-0">
        {captured.length > 0 && (
          <span className="text-sm tracking-tighter text-slate-300 leading-none select-none">
            {captured.join('')}
          </span>
        )}
        {advantage > 0 && (
          <span className="px-1.5 py-0.5 rounded bg-slate-800 border border-slate-700 font-mono text-[11px] font-semibold text-slate-200">
            +{advantage}
          </span>
        )}
      </div>
    </div>
  );
}

import { scoreToWinPercent } from '../analysis/winPercent';
import { useGameStore } from '../store/gameStore';

interface EvalBarProps {
  layout?: 'vertical' | 'horizontal';
}

function formatEvalText(cpWhite: number, mateWhite?: number): string {
  if (mateWhite !== undefined) {
    return `${mateWhite > 0 ? '+' : '-'}M${Math.abs(mateWhite)}`;
  }
  const pawns = cpWhite / 100;
  const sign = pawns > 0.05 ? '+' : '';
  return `${sign}${pawns.toFixed(1)}`;
}

export function EvalBar({ layout = 'vertical' }: EvalBarProps) {
  const cpWhite = useGameStore((s) => s.currentEvalWhite);
  const mateWhite = useGameStore((s) => s.currentMateWhite);
  const orientation = useGameStore((s) => s.boardOrientation);

  const whiteWin = scoreToWinPercent(cpWhite, mateWhite);
  const label = formatEvalText(cpWhite, mateWhite);
  const whiteAdvantage = mateWhite !== undefined ? mateWhite > 0 : cpWhite >= 0;

  if (layout === 'horizontal') {
    const whiteWidth = `${whiteWin}%`;
    return (
      <div
        className="w-full h-6 rounded-md overflow-hidden bg-slate-800 border border-slate-700 flex items-center relative"
        aria-label={`Evaluation ${label}`}
      >
        <div
          className="h-full bg-slate-100 transition-all duration-300"
          style={{ width: whiteWidth }}
        />
        <span
          className={`absolute inset-0 flex items-center justify-center text-xs font-semibold ${
            whiteWin > 55 ? 'text-slate-900' : 'text-slate-100'
          }`}
        >
          {label}
        </span>
      </div>
    );
  }

  const whiteBottom = orientation === 'white';

  return (
    <div
      className="w-8 h-[560px] max-h-full rounded-md overflow-hidden bg-slate-800 border border-slate-700 relative flex flex-col justify-end select-none"
      aria-label={`Evaluation ${label}`}
    >
      <div
        className="w-full bg-slate-100 transition-all duration-300"
        style={{
          height: `${whiteWin}%`,
          order: whiteBottom ? 2 : 1,
        }}
      />
      <div
        className="w-full bg-slate-800 transition-all duration-300"
        style={{
          height: `${100 - whiteWin}%`,
          order: whiteBottom ? 1 : 2,
        }}
      />
      <span
        className={`absolute left-0 right-0 text-center text-[10px] font-bold px-0.5 ${
          whiteAdvantage
            ? whiteBottom
              ? 'bottom-1.5 text-slate-900'
              : 'top-1.5 text-slate-900'
            : whiteBottom
              ? 'top-1.5 text-slate-100'
              : 'bottom-1.5 text-slate-100'
        }`}
      >
        {label}
      </span>
    </div>
  );
}

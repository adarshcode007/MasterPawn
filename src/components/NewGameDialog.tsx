import { useState } from 'react';
import { gameController } from '../game/GameController';
import { useSettingsStore } from '../store/settingsStore';

interface NewGameDialogProps {
  open: boolean;
  onClose: () => void;
}

const RATING_PRESETS = [800, 1000, 1200, 1400, 1600, 1800, 2000, 2400, 2800];

export function NewGameDialog({ open, onClose }: NewGameDialogProps) {
  const currentRating = useSettingsStore((s) => s.botRating);
  const currentColor = useSettingsStore((s) => s.playerColor);
  const updateSettings = useSettingsStore((s) => s.updateSettings);

  const [rating, setRating] = useState(currentRating);
  const [color, setColor] = useState<'w' | 'b' | 'random'>(currentColor);

  if (!open) return null;

  function handleStart() {
    updateSettings({ botRating: rating, playerColor: color });
    void gameController.startNewGame();
    onClose();
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
      <div className="w-full max-w-md rounded-xl border border-slate-700 bg-slate-900 p-5 shadow-2xl space-y-5">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-slate-100">New Game</h2>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-slate-200 text-sm px-2 py-1"
          >
            ✕
          </button>
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between text-sm">
            <label htmlFor="bot-rating-slider" className="text-slate-300 font-medium">
              Bot Rating
            </label>
            <span className="font-mono font-bold text-sky-400">{rating}</span>
          </div>
          <input
            id="bot-rating-slider"
            type="range"
            min={800}
            max={2800}
            step={100}
            value={rating}
            onChange={(e) => setRating(Number(e.target.value))}
            className="w-full accent-sky-500"
          />
          <div className="flex flex-wrap gap-1.5 pt-1">
            {RATING_PRESETS.map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => setRating(preset)}
                className={`px-2 py-0.5 text-xs rounded border ${
                  rating === preset
                    ? 'bg-sky-500/20 border-sky-400 text-sky-300'
                    : 'bg-slate-800 border-slate-700 text-slate-400 hover:text-slate-200'
                }`}
              >
                {preset}
              </button>
            ))}
          </div>
          <p className="text-xs text-slate-500">
            {rating < 1320
              ? 'Uses MultiPV humanizer sampling for realistic sub-1320 play.'
              : 'Uses Stockfish UCI_Elo calibrated strength.'}
          </p>
        </div>

        <div className="space-y-2">
          <span className="block text-sm text-slate-300 font-medium">Play as</span>
          <div className="grid grid-cols-3 gap-2">
            {(
              [
                { value: 'w', label: 'White' },
                { value: 'random', label: 'Random' },
                { value: 'b', label: 'Black' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setColor(opt.value)}
                className={`py-2 rounded-lg border text-sm font-medium transition ${
                  color === opt.value
                    ? 'bg-sky-500/20 border-sky-400 text-sky-300'
                    : 'bg-slate-800 border-slate-700 text-slate-300 hover:bg-slate-700'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg text-sm bg-slate-800 hover:bg-slate-700 text-slate-300"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleStart}
            className="px-4 py-2 rounded-lg text-sm font-semibold bg-sky-600 hover:bg-sky-500 text-white"
          >
            Start Game
          </button>
        </div>
      </div>
    </div>
  );
}

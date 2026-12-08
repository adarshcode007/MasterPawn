import { useSettingsStore } from '../store/settingsStore';
import type { AnalysisTimeMs } from '../types';

interface SettingsPanelProps {
  open: boolean;
  onClose: () => void;
}

const DEPTH_OPTIONS: ReadonlyArray<{ ms: AnalysisTimeMs; label: string; desc: string }> = [
  { ms: 400, label: 'Fast', desc: '400 ms' },
  { ms: 700, label: 'Normal', desc: '700 ms' },
  { ms: 1500, label: 'Deep', desc: '1500 ms' },
];

export function SettingsPanel({ open, onClose }: SettingsPanelProps) {
  const analysisTimeMs = useSettingsStore((s) => s.analysisTimeMs);
  const showBestMoveArrow = useSettingsStore((s) => s.showBestMoveArrow);
  const showEvalBar = useSettingsStore((s) => s.showEvalBar);

  const setAnalysisTimeMs = useSettingsStore((s) => s.setAnalysisTimeMs);
  const setShowBestMoveArrow = useSettingsStore((s) => s.setShowBestMoveArrow);
  const setShowEvalBar = useSettingsStore((s) => s.setShowEvalBar);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
      <div className="w-full max-w-md rounded-xl border border-slate-700 bg-slate-900 p-5 shadow-2xl space-y-5">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-slate-100">Settings</h2>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-slate-200 text-sm px-2 py-1"
          >
            ✕
          </button>
        </div>

        <div className="space-y-2">
          <span className="block text-sm text-slate-300 font-medium">Coach Analysis Depth</span>
          <div className="grid grid-cols-3 gap-2">
            {DEPTH_OPTIONS.map((opt) => (
              <button
                key={opt.ms}
                type="button"
                onClick={() => setAnalysisTimeMs(opt.ms)}
                className={`py-2 px-2 rounded-lg border text-center transition ${
                  analysisTimeMs === opt.ms
                    ? 'bg-sky-500/20 border-sky-400 text-sky-300'
                    : 'bg-slate-800 border-slate-700 text-slate-300 hover:bg-slate-700'
                }`}
              >
                <div className="text-sm font-semibold">{opt.label}</div>
                <div className="text-[11px] text-slate-400">{opt.desc}</div>
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-3">
          <label className="flex items-center justify-between cursor-pointer">
            <span className="text-sm text-slate-300">Show Best-Move Arrow</span>
            <input
              type="checkbox"
              checked={showBestMoveArrow}
              onChange={(e) => setShowBestMoveArrow(e.target.checked)}
              className="w-4 h-4 accent-sky-500"
            />
          </label>

          <label className="flex items-center justify-between cursor-pointer">
            <span className="text-sm text-slate-300">Show Evaluation Bar</span>
            <input
              type="checkbox"
              checked={showEvalBar}
              onChange={(e) => setShowEvalBar(e.target.checked)}
              className="w-4 h-4 accent-sky-500"
            />
          </label>
        </div>

        <div className="flex justify-end pt-1">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg text-sm font-semibold bg-sky-600 hover:bg-sky-500 text-white"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}

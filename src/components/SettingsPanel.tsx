import { useSettingsStore } from '../store/settingsStore';
import type { AnalysisTimeMs, LlmProvider } from '../types';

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
  const llmProvider = useSettingsStore((s) => s.llmProvider);
  const llmApiKey = useSettingsStore((s) => s.llmApiKey);
  const llmModel = useSettingsStore((s) => s.llmModel);
  const llmBaseUrl = useSettingsStore((s) => s.llmBaseUrl);

  const setAnalysisTimeMs = useSettingsStore((s) => s.setAnalysisTimeMs);
  const setShowBestMoveArrow = useSettingsStore((s) => s.setShowBestMoveArrow);
  const setShowEvalBar = useSettingsStore((s) => s.setShowEvalBar);
  const updateSettings = useSettingsStore((s) => s.updateSettings);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
      <div className="w-full max-w-md rounded-xl border border-slate-700 bg-slate-900 p-5 shadow-2xl space-y-5 max-h-[90vh] overflow-y-auto">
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

        <div className="space-y-3 pt-2 border-t border-slate-800">
          <div>
            <span className="block text-sm text-slate-300 font-medium">
              Move Explanation (Explain Button)
            </span>
            <p className="text-xs text-slate-500">
              Grounded in Stockfish&apos;s PV lines. Add an LLM key for richer plain-English reasoning.
            </p>
          </div>

          <div className="grid grid-cols-3 gap-2">
            {(
              [
                { value: 'none', label: 'Engine Only' },
                { value: 'gemini', label: 'Gemini API' },
                { value: 'openai', label: 'OpenAI / Proxy' },
              ] as Array<{ value: LlmProvider; label: string }>
            ).map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => updateSettings({ llmProvider: opt.value })}
                className={`py-1.5 px-2 rounded-lg border text-xs font-medium transition ${
                  llmProvider === opt.value
                    ? 'bg-indigo-500/20 border-indigo-400 text-indigo-300'
                    : 'bg-slate-800 border-slate-700 text-slate-300 hover:bg-slate-700'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {llmProvider !== 'none' && (
            <div className="space-y-2.5">
              <div>
                <label className="block text-xs text-slate-400 mb-1">API Key</label>
                <input
                  type="password"
                  value={llmApiKey}
                  onChange={(e) => updateSettings({ llmApiKey: e.target.value })}
                  placeholder={llmProvider === 'gemini' ? 'AIza...' : 'sk-...'}
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-slate-100"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">Model</label>
                <input
                  type="text"
                  value={llmModel}
                  onChange={(e) => updateSettings({ llmModel: e.target.value })}
                  placeholder={llmProvider === 'gemini' ? 'gemini-2.5-flash' : 'gpt-4o-mini'}
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-slate-100"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">
                  Custom Base URL (optional proxy)
                </label>
                <input
                  type="text"
                  value={llmBaseUrl}
                  onChange={(e) => updateSettings({ llmBaseUrl: e.target.value })}
                  placeholder={
                    llmProvider === 'gemini'
                      ? 'Leave blank for Google AI Studio'
                      : 'https://api.openai.com/v1'
                  }
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-slate-100"
                />
              </div>
            </div>
          )}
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

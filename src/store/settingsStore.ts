import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { AnalysisTimeMs, GameSettings } from '../types';

interface SettingsState extends GameSettings {
  setBotRating: (rating: number) => void;
  setPlayerColor: (color: 'w' | 'b' | 'random') => void;
  setAnalysisTimeMs: (ms: AnalysisTimeMs) => void;
  setShowBestMoveArrow: (show: boolean) => void;
  setShowEvalBar: (show: boolean) => void;
  updateSettings: (partial: Partial<GameSettings>) => void;
}

export const useSettingsStore = create<SettingsState>()(
  persist(
    (set) => ({
      botRating: 1500,
      playerColor: 'w',
      engineMode: 'stockfish',
      analysisTimeMs: 700,
      showBestMoveArrow: true,
      showEvalBar: true,
      llmProvider: 'none',
      llmApiKey: '',
      llmModel: 'gemini-2.5-flash',
      llmBaseUrl: '',

      setBotRating: (botRating) => set({ botRating }),
      setPlayerColor: (playerColor) => set({ playerColor }),
      setAnalysisTimeMs: (analysisTimeMs) => set({ analysisTimeMs }),
      setShowBestMoveArrow: (showBestMoveArrow) => set({ showBestMoveArrow }),
      setShowEvalBar: (showEvalBar) => set({ showEvalBar }),
      updateSettings: (partial) => set((state) => ({ ...state, ...partial })),
    }),
    {
      name: 'chessCoach.settings',
    },
  ),
);

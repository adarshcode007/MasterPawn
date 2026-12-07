import type { SavedGame } from '../types';

const STORAGE_KEY = 'chessCoach.games';
const MAX_SAVED_GAMES = 50;

export function loadSavedGames(): SavedGame[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveGameToStorage(game: SavedGame): SavedGame[] {
  const existing = loadSavedGames().filter((g) => g.id !== game.id);
  const updated = [game, ...existing].slice(0, MAX_SAVED_GAMES);
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
  } catch {
    // Ignore quota errors
  }
  return updated;
}

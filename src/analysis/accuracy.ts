import type { MoveRecord } from '../types';
import { ACCURACY_CONSTANTS } from './thresholds';

/**
 * Computes Lichess-style move accuracy [0, 100] from win-probability loss.
 */
export function moveAccuracy(winLoss: number): number {
  const clampedLoss = Math.max(0, winLoss);
  const acc =
    ACCURACY_CONSTANTS.scale * Math.exp(-ACCURACY_CONSTANTS.decay * clampedLoss) -
    ACCURACY_CONSTANTS.offset;
  return Math.max(0, Math.min(100, acc));
}

/**
 * Averages move accuracy across all analyzed player moves.
 */
export function gameAccuracy(moves: MoveRecord[]): number {
  const playerMoves = moves.filter((m) => m.by === 'player' && m.winLoss !== undefined);
  if (playerMoves.length === 0) return 100;
  const total = playerMoves.reduce((sum, m) => sum + moveAccuracy(m.winLoss!), 0);
  return Math.round((total / playerMoves.length) * 10) / 10;
}

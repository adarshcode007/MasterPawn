import type { Label } from '../types';
import { WIN_LOSS_THRESHOLDS } from './thresholds';

/**
 * Classifies a player's move based on win-probability loss (percentage points)
 * and whether they played the engine's top move.
 */
export function classifyMove(winLoss: number, playedBest: boolean): Label {
  if (playedBest) return 'best';
  if (winLoss < WIN_LOSS_THRESHOLDS.excellent) return 'excellent';
  if (winLoss < WIN_LOSS_THRESHOLDS.good) return 'good';
  if (winLoss < WIN_LOSS_THRESHOLDS.inaccuracy) return 'inaccuracy';
  if (winLoss < WIN_LOSS_THRESHOLDS.mistake) return 'mistake';
  return 'blunder';
}

import { WIN_PERCENT_CLAMP_CP, WIN_PERCENT_MULTIPLIER } from './thresholds';

export interface ScoreInput {
  cp?: number;
  mate?: number;
}

/**
 * Converts a centipawn or mate score into a bounded centipawn value.
 * Mate in fewer moves yields a higher magnitude score.
 */
export function toCp(score: ScoreInput): number {
  if (score.mate !== undefined) {
    if (score.mate === 0) return 10000;
    return score.mate > 0 ? 10000 - score.mate * 10 : -10000 - score.mate * 10;
  }
  return score.cp ?? 0;
}

/**
 * Converts a centipawn score (from White's POV) into White's expected win probability [0, 100].
 * Uses the Lichess logistic curve.
 */
export function winPercent(cpWhite: number): number {
  const clamped = Math.max(-WIN_PERCENT_CLAMP_CP, Math.min(WIN_PERCENT_CLAMP_CP, cpWhite));
  return 50 + 50 * (2 / (1 + Math.exp(-WIN_PERCENT_MULTIPLIER * clamped)) - 1);
}

/**
 * Converts a mate score or centipawn score (White's POV) directly to White's win probability [0, 100].
 */
export function scoreToWinPercent(cpWhite: number, mateWhite?: number): number {
  if (mateWhite !== undefined) {
    return mateWhite > 0 ? 100 : 0;
  }
  return winPercent(cpWhite);
}

/**
 * Computes win-percentage loss from the moving player's point of view (>= 0).
 */
export function computeWinLoss(
  winBeforeWhite: number,
  winAfterWhite: number,
  playerColor: 'w' | 'b',
): number {
  const before = playerColor === 'w' ? winBeforeWhite : 100 - winBeforeWhite;
  const after = playerColor === 'w' ? winAfterWhite : 100 - winAfterWhite;
  return Math.max(0, before - after);
}

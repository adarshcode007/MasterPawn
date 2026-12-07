/**
 * Tunable thresholds and constants for move classification, win probability,
 * accuracy calculation, and sub-1320 opponent humanization.
 */

export const WIN_LOSS_THRESHOLDS = {
  excellent: 2,
  good: 5,
  inaccuracy: 10,
  mistake: 20,
} as const;

export const WIN_PERCENT_MULTIPLIER = 0.00368208;
export const WIN_PERCENT_CLAMP_CP = 1000;

export const ACCURACY_CONSTANTS = {
  scale: 103.1668,
  decay: 0.04354,
  offset: 3.1669,
} as const;

/**
 * Temperature values for MultiPV softmax sampling below Stockfish's UCI_Elo floor (1320).
 * Higher temperature = more randomness / weaker play.
 */
export const TEMPERATURE_BY_RATING: ReadonlyArray<{ rating: number; temp: number; blunderChance: number }> = [
  { rating: 800, temp: 12, blunderChance: 0.06 },
  { rating: 900, temp: 9, blunderChance: 0.045 },
  { rating: 1000, temp: 7, blunderChance: 0.03 },
  { rating: 1100, temp: 5, blunderChance: 0.02 },
  { rating: 1200, temp: 3.5, blunderChance: 0.01 },
  { rating: 1300, temp: 2.2, blunderChance: 0.005 },
];

export const UCI_ELO_MIN = 1320;
export const UCI_ELO_MAX = 2850;
export const BOT_THINK_DELAY_MIN_MS = 300;
export const BOT_THINK_DELAY_MAX_MS = 1200;

import { TEMPERATURE_BY_RATING } from '../analysis/thresholds';
import { scoreToWinPercent } from '../analysis/winPercent';
import type { AnalysisLine, Color } from '../types';

/**
 * Interpolates temperature and blunder chance for a given rating (< 1320).
 */
export function getHumanizerParams(rating: number): { temp: number; blunderChance: number } {
  const table = TEMPERATURE_BY_RATING;
  if (rating <= table[0].rating) {
    return { temp: table[0].temp, blunderChance: table[0].blunderChance };
  }
  const last = table[table.length - 1];
  if (rating >= last.rating) {
    return { temp: last.temp, blunderChance: last.blunderChance };
  }

  for (let i = 0; i < table.length - 1; i++) {
    const low = table[i];
    const high = table[i + 1];
    if (rating >= low.rating && rating <= high.rating) {
      const t = (rating - low.rating) / (high.rating - low.rating);
      return {
        temp: low.temp + t * (high.temp - low.temp),
        blunderChance: low.blunderChance + t * (high.blunderChance - low.blunderChance),
      };
    }
  }

  return { temp: last.temp, blunderChance: last.blunderChance };
}

/**
 * Picks a move from MultiPV candidate lines using softmax weighting over win probability
 * from the bot's point of view, plus a small chance of picking a clearly worse move.
 */
export function pickHumanizedMove(
  lines: AnalysisLine[],
  botColor: Color,
  rating: number,
  rng: () => number = Math.random,
): string | null {
  const validLines = lines.filter((l) => l.pv.length > 0);
  if (validLines.length === 0) return null;
  if (validLines.length === 1) return validLines[0].pv[0];

  const { temp, blunderChance } = getHumanizerParams(rating);

  const candidates = validLines.map((line) => {
    const winWhite = scoreToWinPercent(line.cpWhite, line.mate);
    const winBot = botColor === 'w' ? winWhite : 100 - winWhite;
    return {
      move: line.pv[0],
      winBot,
    };
  });

  candidates.sort((a, b) => b.winBot - a.winBot);
  const bestWin = candidates[0].winBot;

  // Occasional real blunder: pick from the weaker half of candidate moves
  if (rng() < blunderChance && candidates.length >= 3) {
    const worsePool = candidates.slice(Math.floor(candidates.length / 2));
    const idx = Math.floor(rng() * worsePool.length);
    return worsePool[idx].move;
  }

  const weights = candidates.map((c) => Math.exp(-(bestWin - c.winBot) / Math.max(0.01, temp)));
  const totalWeight = weights.reduce((sum, w) => sum + w, 0);

  let roll = rng() * totalWeight;
  for (let i = 0; i < candidates.length; i++) {
    roll -= weights[i];
    if (roll <= 0) {
      return candidates[i].move;
    }
  }

  return candidates[0].move;
}

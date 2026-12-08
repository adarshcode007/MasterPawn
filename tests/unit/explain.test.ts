import { describe, expect, it } from 'vitest';
import { buildFallbackExplanation, uciPvToSan } from '../../src/analysis/explain';

describe('explain', () => {
  it('converts UCI principal variation to SAN moves', () => {
    const startFen = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
    expect(uciPvToSan(startFen, ['e2e4', 'e7e5', 'g1f3', 'b8c6'])).toEqual([
      'e4',
      'e5',
      'Nf3',
      'Nc6',
    ]);
  });

  it('builds a Stockfish-grounded explanation with opponent counters', () => {
    const startFen = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
    const explanation = buildFallbackExplanation({
      fen: startFen,
      moveSan: 'e4',
      targetLabel: 'Best Move',
      playerColor: 'w',
      lines: [
        { multipv: 1, cpWhite: 35, pv: ['e2e4', 'e7e5', 'g1f3'] },
        { multipv: 2, cpWhite: 20, pv: ['d2d4', 'd7d5'] },
      ],
    });

    expect(explanation.source).toBe('engine');
    expect(explanation.pvLine).toEqual(['e4', 'e5', 'Nf3']);
    expect(explanation.thoughtProcess).toContain('e4');
    expect(explanation.moveBreakdown).toHaveLength(3);
    expect(explanation.moveBreakdown[0].actor).toBe('You');
    expect(explanation.moveBreakdown[1].actor).toBe('Opponent');
    expect(explanation.opponentCounters).toContain('e5');
    expect(explanation.opponentCounters).toContain('Nf3');
  });
});

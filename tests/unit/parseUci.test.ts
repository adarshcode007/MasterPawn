import { describe, expect, it } from 'vitest';
import {
  parseBestMoveLine,
  parseInfoLine,
  parseSearchOutput,
  sideToMoveFromFen,
} from '../../src/engine/parseUci';

describe('parseUci', () => {
  it('extracts side to move from FEN', () => {
    expect(sideToMoveFromFen('rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1')).toBe('b');
    expect(sideToMoveFromFen('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1')).toBe('w');
  });

  it('ignores non-score info lines', () => {
    expect(parseInfoLine('info string NNUE evaluation using nn-61e7af4bb97d.nnue', 'w')).toBeNull();
    expect(parseInfoLine('info depth 10 currmove e2e4 currmovenumber 1', 'w')).toBeNull();
    expect(parseInfoLine('bestmove e2e4 ponder e7e5', 'w')).toBeNull();
  });

  it('converts cp scores to White POV for both colors', () => {
    const line = 'info depth 12 seldepth 16 multipv 1 score cp 145 nodes 12345 pv e2e4 e7e5';
    const white = parseInfoLine(line, 'w');
    const black = parseInfoLine(line, 'b');

    expect(white?.cpWhite).toBe(145);
    expect(white?.depth).toBe(12);
    expect(white?.multipv).toBe(1);
    expect(white?.pv).toEqual(['e2e4', 'e7e5']);

    expect(black?.cpWhite).toBe(-145);
  });

  it('handles positive and negative mate scores with POV conversion', () => {
    const matePos = 'info depth 18 multipv 1 score mate 2 pv d1h5 g7g6 h5e5';
    const mateNeg = 'info depth 18 multipv 2 score mate -3 pv a2a3 d8h4';

    expect(parseInfoLine(matePos, 'w')?.mateWhite).toBe(2);
    expect(parseInfoLine(matePos, 'b')?.mateWhite).toBe(-2);
    expect(parseInfoLine(mateNeg, 'w')?.mateWhite).toBe(-3);
    expect(parseInfoLine(mateNeg, 'b')?.mateWhite).toBe(3);
  });

  it('handles lowerbound and upperbound modifiers', () => {
    const line = 'info depth 14 multipv 1 score cp 80 lowerbound nodes 5000 pv g1f3';
    const parsed = parseInfoLine(line, 'w');
    expect(parsed?.cpWhite).toBe(80);
    expect(parsed?.bound).toBe('lowerbound');
    expect(parsed?.pv).toEqual(['g1f3']);
  });

  it('parses bestmove lines', () => {
    expect(parseBestMoveLine('bestmove e2e4 ponder e7e5')).toBe('e2e4');
    expect(parseBestMoveLine('bestmove (none)')).toBe('');
    expect(parseBestMoveLine('info depth 1')).toBeNull();
  });

  it('aggregates search output keeping the deepest line per multipv', () => {
    const raw = [
      'info string NNUE enabled',
      'info depth 8 multipv 1 score cp 20 pv e2e4',
      'info depth 8 multipv 2 score cp 10 pv d2d4',
      'info depth 12 multipv 1 score cp 35 lowerbound pv e2e4 e7e5',
      'info depth 12 multipv 1 score cp 32 pv e2e4 c7c5',
      'info depth 12 multipv 2 score cp 18 pv d2d4 d7d5',
      'bestmove e2e4 ponder c7c5',
    ];

    const res = parseSearchOutput(raw, 'w');
    expect(res.bestMove).toBe('e2e4');
    expect(res.depth).toBe(12);
    expect(res.lines).toHaveLength(2);
    expect(res.lines[0]).toEqual({
      multipv: 1,
      cpWhite: 32,
      mate: undefined,
      pv: ['e2e4', 'c7c5'],
    });
    expect(res.lines[1]).toEqual({
      multipv: 2,
      cpWhite: 18,
      mate: undefined,
      pv: ['d2d4', 'd7d5'],
    });
  });
});

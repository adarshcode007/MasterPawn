import { Chess } from 'chess.js';
import type { Color } from '../types';

const PIECE_VALUES: Record<string, number> = {
  p: 1,
  n: 3,
  b: 3,
  r: 5,
  q: 9,
};

const STARTING_COUNTS: Record<string, number> = {
  p: 8,
  n: 2,
  b: 2,
  r: 2,
  q: 1,
};

const PIECE_ORDER = ['q', 'r', 'b', 'n', 'p'] as const;

const PIECE_UNICODE: Record<'w' | 'b', Record<string, string>> = {
  w: { q: '♕', r: '♖', b: '♗', n: '♘', p: '♙' },
  b: { q: '♛', r: '♜', b: '♝', n: '♞', p: '♟' },
};

export interface MaterialInfo {
  capturedByWhite: string[]; // black pieces captured by White
  capturedByBlack: string[]; // white pieces captured by Black
  whiteAdvantage: number; // positive = White is ahead in material
}

/**
 * Computes captured pieces and material advantage from a FEN string.
 */
export function getMaterialInfo(fen: string): MaterialInfo {
  const chess = new Chess(fen);
  const board = chess.board();

  const current: Record<'w' | 'b', Record<string, number>> = {
    w: { p: 0, n: 0, b: 0, r: 0, q: 0 },
    b: { p: 0, n: 0, b: 0, r: 0, q: 0 },
  };

  let whiteMat = 0;
  let blackMat = 0;

  for (const row of board) {
    for (const sq of row) {
      if (!sq || sq.type === 'k') continue;
      current[sq.color][sq.type] = (current[sq.color][sq.type] ?? 0) + 1;
      const val = PIECE_VALUES[sq.type] ?? 0;
      if (sq.color === 'w') whiteMat += val;
      else blackMat += val;
    }
  }

  const capturedByWhite: string[] = [];
  const capturedByBlack: string[] = [];

  for (const piece of PIECE_ORDER) {
    const missingBlack = Math.max(0, STARTING_COUNTS[piece] - current.b[piece]);
    for (let i = 0; i < missingBlack; i++) {
      capturedByWhite.push(PIECE_UNICODE.b[piece]);
    }
    const missingWhite = Math.max(0, STARTING_COUNTS[piece] - current.w[piece]);
    for (let i = 0; i < missingWhite; i++) {
      capturedByBlack.push(PIECE_UNICODE.w[piece]);
    }
  }

  return {
    capturedByWhite,
    capturedByBlack,
    whiteAdvantage: whiteMat - blackMat,
  };
}

export function getAdvantageForSide(info: MaterialInfo, color: Color): number {
  const diff = color === 'w' ? info.whiteAdvantage : -info.whiteAdvantage;
  return diff > 0 ? diff : 0;
}

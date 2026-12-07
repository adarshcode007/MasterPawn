import { toCp } from '../analysis/winPercent';
import type { AnalysisLine, AnalysisResult, Color } from '../types';

export interface ParsedInfoLine {
  depth: number;
  multipv: number;
  cpWhite: number;
  mateWhite?: number;
  pv: string[];
  bound?: 'lowerbound' | 'upperbound';
}

/**
 * Extracts the side to move ('w' or 'b') from a FEN string.
 */
export function sideToMoveFromFen(fen: string): Color {
  const parts = fen.trim().split(/\s+/);
  return parts[1] === 'b' ? 'b' : 'w';
}

/**
 * Parses a single UCI `info` line. Returns null if the line has no `score` or `pv`
 * (e.g., `info string ...` or currmove lines).
 */
export function parseInfoLine(line: string, sideToMove: Color): ParsedInfoLine | null {
  if (!line.startsWith('info ')) return null;

  const tokens = line.trim().split(/\s+/);
  let depth = 0;
  let multipv = 1;
  let cp: number | undefined;
  let mate: number | undefined;
  let bound: 'lowerbound' | 'upperbound' | undefined;
  let pvIndex = -1;

  for (let i = 1; i < tokens.length; i++) {
    const tok = tokens[i];
    if (tok === 'depth' && i + 1 < tokens.length) {
      depth = Number.parseInt(tokens[++i], 10) || 0;
    } else if (tok === 'multipv' && i + 1 < tokens.length) {
      multipv = Number.parseInt(tokens[++i], 10) || 1;
    } else if (tok === 'score' && i + 2 < tokens.length) {
      const kind = tokens[i + 1];
      const val = Number.parseInt(tokens[i + 2], 10);
      if (!Number.isNaN(val)) {
        if (kind === 'cp') cp = val;
        else if (kind === 'mate') mate = val;
      }
      i += 2;
      const maybeBound = tokens[i + 1];
      if (maybeBound === 'lowerbound' || maybeBound === 'upperbound') {
        bound = maybeBound;
        i += 1;
      }
    } else if (tok === 'pv') {
      pvIndex = i + 1;
      break;
    }
  }

  if ((cp === undefined && mate === undefined) || pvIndex === -1 || pvIndex >= tokens.length) {
    return null;
  }

  const rawCp = toCp({ cp, mate });
  const cpWhite = sideToMove === 'w' ? rawCp : -rawCp;
  const mateWhite = mate !== undefined ? (sideToMove === 'w' ? mate : -mate) : undefined;

  return {
    depth,
    multipv,
    cpWhite,
    mateWhite,
    pv: tokens.slice(pvIndex),
    bound,
  };
}

/**
 * Parses a UCI `bestmove` line and returns the move string (or '' for `(none)`).
 */
export function parseBestMoveLine(line: string): string | null {
  if (!line.startsWith('bestmove ')) return null;
  const tokens = line.trim().split(/\s+/);
  const move = tokens[1];
  if (!move || move === '(none)') return '';
  return move;
}

/**
 * Aggregates raw UCI output lines from a single `go` search into an `AnalysisResult`.
 * Keeps only the deepest/latest `info` line per `multipv`.
 */
export function parseSearchOutput(lines: string[], sideToMove: Color): AnalysisResult {
  const byMultipv = new Map<number, ParsedInfoLine>();
  let bestMove = '';
  let maxDepth = 0;

  for (const line of lines) {
    const bm = parseBestMoveLine(line);
    if (bm !== null) {
      bestMove = bm;
      continue;
    }

    const info = parseInfoLine(line, sideToMove);
    if (!info) continue;

    if (info.depth > maxDepth) {
      maxDepth = info.depth;
    }

    const prev = byMultipv.get(info.multipv);
    // Prefer higher depth, or overwrite at the same depth (exact score follows bound)
    if (!prev || info.depth >= prev.depth) {
      byMultipv.set(info.multipv, info);
    }
  }

  const parsedLines: AnalysisLine[] = Array.from(byMultipv.values())
    .sort((a, b) => a.multipv - b.multipv)
    .map((info) => ({
      multipv: info.multipv,
      cpWhite: info.cpWhite,
      mate: info.mateWhite,
      pv: info.pv,
    }));

  if (!bestMove && parsedLines.length > 0 && parsedLines[0].pv.length > 0) {
    bestMove = parsedLines[0].pv[0];
  }

  return {
    bestMove,
    lines: parsedLines,
    depth: maxDepth,
  };
}

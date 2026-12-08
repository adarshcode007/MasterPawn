import { Chess, type Square } from 'chess.js';
import { useMemo, useState } from 'react';
import { Chessboard } from 'react-chessboard';
import type {
  Arrow,
  PieceDropHandlerArgs,
  PieceHandlerArgs,
  SquareHandlerArgs,
  SquareRenderer,
} from 'react-chessboard';
import { gameController } from '../game/GameController';
import { useGameStore } from '../store/gameStore';
import { useSettingsStore } from '../store/settingsStore';
import { LABEL_META } from './labelMeta';

interface BoardProps {
  boardId?: string;
}

export function Board({ boardId = 'masterpawn-board' }: BoardProps) {
  const fen = useGameStore((s) => s.fen);
  const playerColor = useGameStore((s) => s.playerColor);
  const boardOrientation = useGameStore((s) => s.boardOrientation);
  const status = useGameStore((s) => s.status);
  const isBotThinking = useGameStore((s) => s.isBotThinking);
  const lastMove = useGameStore((s) => s.lastMove);
  const moves = useGameStore((s) => s.moves);
  const hintMove = useGameStore((s) => s.hintMove);
  const viewingPly = useGameStore((s) => s.viewingPly);
  const setViewingPly = useGameStore((s) => s.setViewingPly);
  const previewArrow = useGameStore((s) => s.previewArrow);
  const showBestMoveArrow = useSettingsStore((s) => s.showBestMoveArrow);

  const [selectedSquare, setSelectedSquare] = useState<string | null>(null);

  const isViewingHistory = viewingPly !== null;
  const viewedMove = isViewingHistory ? moves[viewingPly - 1] : undefined;
  const displayedFen = viewedMove ? viewedMove.fenAfter : fen;
  const displayedLastMove = viewedMove
    ? { from: viewedMove.uci.slice(0, 2), to: viewedMove.uci.slice(2, 4) }
    : lastMove;

  const chess = useMemo(() => new Chess(displayedFen), [displayedFen]);
  const isPlayersTurn =
    !isViewingHistory && status === 'playing' && !isBotThinking && chess.turn() === playerColor;

  const legalTargets = useMemo(() => {
    if (!selectedSquare || !isPlayersTurn) return new Set<string>();
    const legal = chess.moves({ square: selectedSquare as Square, verbose: true });
    return new Set(legal.map((m) => m.to));
  }, [chess, selectedSquare, isPlayersTurn]);

  // Badge on destination square of player's last move (or viewed player move)
  const badgeMove = useMemo(() => {
    if (isViewingHistory) {
      return viewedMove && viewedMove.by === 'player' && viewedMove.label ? viewedMove : null;
    }
    const lastPlayer = [...moves].reverse().find((m) => m.by === 'player');
    return lastPlayer && !lastPlayer.analyzing && lastPlayer.label ? lastPlayer : null;
  }, [isViewingHistory, viewedMove, moves]);

  const squareStyles = useMemo(() => {
    const styles: Record<string, React.CSSProperties> = {};

    if (displayedLastMove) {
      styles[displayedLastMove.from] = { backgroundColor: 'rgba(250, 204, 21, 0.25)' };
      styles[displayedLastMove.to] = { backgroundColor: 'rgba(250, 204, 21, 0.35)' };
    }

    if (selectedSquare && isPlayersTurn) {
      styles[selectedSquare] = { backgroundColor: 'rgba(250, 204, 21, 0.32)' };
    }

    return styles;
  }, [displayedLastMove, selectedSquare, isPlayersTurn]);

  const arrows = useMemo<Arrow[]>(() => {
    const list: Arrow[] = [];

    if (previewArrow) {
      list.push({
        startSquare: previewArrow.from,
        endSquare: previewArrow.to,
        color: 'rgba(129, 140, 248, 0.85)',
      });
    } else if (!isViewingHistory && hintMove) {
      list.push({
        startSquare: hintMove.from,
        endSquare: hintMove.to,
        color: 'rgba(56, 189, 248, 0.85)',
      });
    } else if (!isViewingHistory && showBestMoveArrow) {
      const lastPlayerMove = [...moves].reverse().find((m) => m.by === 'player');
      if (
        lastPlayerMove &&
        !lastPlayerMove.analyzing &&
        lastPlayerMove.label &&
        lastPlayerMove.label !== 'best' &&
        lastPlayerMove.bestMoveUci &&
        lastPlayerMove.bestMoveUci.length >= 4
      ) {
        list.push({
          startSquare: lastPlayerMove.bestMoveUci.slice(0, 2),
          endSquare: lastPlayerMove.bestMoveUci.slice(2, 4),
          color: 'rgba(34, 197, 94, 0.75)',
        });
      }
    }

    return list;
  }, [previewArrow, isViewingHistory, hintMove, moves, showBestMoveArrow]);

  const badgeDestSquare = badgeMove ? badgeMove.uci.slice(2, 4) : null;
  const badgeMeta = badgeMove?.label ? LABEL_META[badgeMove.label] : null;

  const squareRenderer: SquareRenderer = ({ square, children }) => {
    const showBadge = badgeDestSquare === square && badgeMeta;
    const isLegalTarget = legalTargets.has(square);
    const hasPieceOnTarget = isLegalTarget && Boolean(chess.get(square as Square));

    return (
      <div className="relative w-full h-full" style={squareStyles[square]}>
        {children}
        {isLegalTarget && !hasPieceOnTarget && (
          <span
            data-testid={`legal-dot-${square}`}
            className="pointer-events-none absolute inset-0 flex items-center justify-center z-10"
          >
            <span className="w-[26%] h-[26%] rounded-full bg-slate-900/25" />
          </span>
        )}
        {isLegalTarget && hasPieceOnTarget && (
          <span
            data-testid={`legal-ring-${square}`}
            className="pointer-events-none absolute inset-[6%] rounded-full border-[4px] border-slate-900/25 z-10"
          />
        )}
        {showBadge && (
          <span
            className="absolute top-0.5 right-0.5 z-20 w-4 h-4 sm:w-5 sm:h-5 rounded-full flex items-center justify-center text-[9px] sm:text-[11px] font-bold text-slate-950 shadow-md pointer-events-none"
            style={{ backgroundColor: badgeMeta.hex }}
            title={badgeMeta.text}
          >
            {badgeMeta.symbol}
          </span>
        )}
      </div>
    );
  };

  function onPieceDrop({ sourceSquare, targetSquare }: PieceDropHandlerArgs): boolean {
    setSelectedSquare(null);
    if (!targetSquare || !isPlayersTurn) return false;
    return gameController.handlePlayerMove(sourceSquare, targetSquare, 'q');
  }

  function onSquareClick({ square }: SquareHandlerArgs): void {
    if (!isPlayersTurn) {
      setSelectedSquare(null);
      return;
    }

    if (selectedSquare && legalTargets.has(square)) {
      const moved = gameController.handlePlayerMove(selectedSquare, square, 'q');
      if (moved) {
        setSelectedSquare(null);
        return;
      }
    }

    const piece = chess.get(square as Square);
    if (piece && piece.color === playerColor) {
      setSelectedSquare(square === selectedSquare ? null : square);
    } else {
      setSelectedSquare(null);
    }
  }

  function canDragPiece({ piece }: PieceHandlerArgs): boolean {
    if (!isPlayersTurn) return false;
    return piece.pieceType.startsWith(playerColor);
  }

  return (
    <div
      data-testid="chess-board"
      className="relative w-full aspect-square rounded-xl overflow-hidden shadow-2xl border border-slate-800 bg-slate-900"
      style={{ touchAction: 'none' }}
    >
      <Chessboard
        options={{
          id: boardId,
          position: displayedFen,
          boardOrientation,
          allowDragging: isPlayersTurn,
          canDragPiece,
          onPieceDrop,
          onSquareClick,
          squareStyles,
          squareRenderer,
          arrows,
          darkSquareStyle: { backgroundColor: '#4b7399' },
          lightSquareStyle: { backgroundColor: '#eae9d2' },
          animationDurationInMs: 180,
        }}
      />

      {isViewingHistory && (
        <div className="absolute bottom-2 left-1/2 -translate-x-1/2 z-30">
          <button
            type="button"
            onClick={() => setViewingPly(null)}
            className="px-3 py-1.5 rounded-full text-xs font-semibold bg-sky-600 hover:bg-sky-500 text-white shadow-lg border border-sky-400/50 transition"
          >
            Back to game
          </button>
        </div>
      )}
    </div>
  );
}

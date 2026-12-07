import { Chess, type Square } from 'chess.js';
import { useMemo, useState } from 'react';
import { Chessboard } from 'react-chessboard';
import type { Arrow, PieceDropHandlerArgs, PieceHandlerArgs, SquareHandlerArgs } from 'react-chessboard';
import { gameController } from '../game/GameController';
import { useGameStore } from '../store/gameStore';
import { useSettingsStore } from '../store/settingsStore';

export function Board() {
  const fen = useGameStore((s) => s.fen);
  const playerColor = useGameStore((s) => s.playerColor);
  const boardOrientation = useGameStore((s) => s.boardOrientation);
  const status = useGameStore((s) => s.status);
  const isBotThinking = useGameStore((s) => s.isBotThinking);
  const lastMove = useGameStore((s) => s.lastMove);
  const moves = useGameStore((s) => s.moves);
  const hintMove = useGameStore((s) => s.hintMove);
  const showBestMoveArrow = useSettingsStore((s) => s.showBestMoveArrow);

  const [selectedSquare, setSelectedSquare] = useState<string | null>(null);

  const chess = useMemo(() => new Chess(fen), [fen]);
  const isPlayersTurn = status === 'playing' && !isBotThinking && chess.turn() === playerColor;

  const legalTargets = useMemo(() => {
    if (!selectedSquare || !isPlayersTurn) return new Set<string>();
    const legal = chess.moves({ square: selectedSquare as Square, verbose: true });
    return new Set(legal.map((m) => m.to));
  }, [chess, selectedSquare, isPlayersTurn]);

  const squareStyles = useMemo(() => {
    const styles: Record<string, React.CSSProperties> = {};

    if (lastMove) {
      styles[lastMove.from] = { backgroundColor: 'rgba(250, 204, 21, 0.25)' };
      styles[lastMove.to] = { backgroundColor: 'rgba(250, 204, 21, 0.35)' };
    }

    if (selectedSquare) {
      styles[selectedSquare] = { backgroundColor: 'rgba(56, 189, 248, 0.4)' };
    }

    for (const target of legalTargets) {
      const hasPiece = Boolean(chess.get(target as Square));
      styles[target] = {
        ...styles[target],
        background: hasPiece
          ? 'radial-gradient(circle, transparent 58%, rgba(56, 189, 248, 0.55) 60%)'
          : 'radial-gradient(circle, rgba(56, 189, 248, 0.5) 22%, transparent 25%)',
      };
    }

    return styles;
  }, [chess, lastMove, selectedSquare, legalTargets]);

  const arrows = useMemo<Arrow[]>(() => {
    const list: Arrow[] = [];

    if (hintMove) {
      list.push({
        startSquare: hintMove.from,
        endSquare: hintMove.to,
        color: 'rgba(56, 189, 248, 0.85)',
      });
    } else if (showBestMoveArrow) {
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
          color: 'rgba(34, 197, 94, 0.85)',
        });
      }
    }

    return list;
  }, [hintMove, moves, showBestMoveArrow]);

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
    <div className="w-full max-w-[560px] aspect-square rounded-lg overflow-hidden shadow-2xl border border-slate-800 bg-slate-900">
      <Chessboard
        options={{
          id: 'masterpawn-board',
          position: fen,
          boardOrientation,
          allowDragging: isPlayersTurn,
          canDragPiece,
          onPieceDrop,
          onSquareClick,
          squareStyles,
          arrows,
          darkSquareStyle: { backgroundColor: '#4b7399' },
          lightSquareStyle: { backgroundColor: '#eae9d2' },
          animationDurationInMs: 180,
        }}
      />
    </div>
  );
}

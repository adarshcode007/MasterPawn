import { Chess } from 'chess.js';
import { create } from 'zustand';
import { loadSavedGames } from '../game/storage';
import type { Color, GameResult, MoveExplanation, MoveRecord, SavedGame } from '../types';

export interface HintMove {
  from: string;
  to: string;
  san: string;
}

export interface LastMoveSquares {
  from: string;
  to: string;
}

interface GameState {
  fen: string;
  pgn: string;
  playerColor: Color;
  boardOrientation: 'white' | 'black';
  moves: MoveRecord[];
  lastMove: LastMoveSquares | null;
  status: 'playing' | 'gameover';
  result: GameResult;
  gameOverReason: string | null;
  isBotThinking: boolean;
  isHintLoading: boolean;
  isExplaining: boolean;
  hintMove: HintMove | null;
  explanation: MoveExplanation | null;
  viewingPly: number | null;
  previewArrow: { from: string; to: string } | null;
  currentEvalWhite: number;
  currentMateWhite: number | undefined;
  engineReady: boolean;
  engineError: string | null;
  savedGames: SavedGame[];
  showSummary: boolean;
  usedHintInGame: boolean;

  setEngineReady: (ready: boolean) => void;
  setEngineError: (err: string | null) => void;
  resetGame: (playerColor: Color, fen: string) => void;
  addMove: (move: MoveRecord, newFen: string, newPgn: string) => void;
  updateMoveAnalysis: (
    ply: number,
    patch: Partial<MoveRecord>,
  ) => void;
  replaceMovesAndPosition: (
    moves: MoveRecord[],
    fen: string,
    pgn: string,
    lastMove: LastMoveSquares | null,
  ) => void;
  setBotThinking: (thinking: boolean) => void;
  setEval: (cpWhite: number, mateWhite?: number) => void;
  setHintMove: (hint: HintMove | null) => void;
  setHintLoading: (loading: boolean) => void;
  setExplanation: (explanation: MoveExplanation | null) => void;
  setExplaining: (explaining: boolean) => void;
  setViewingPly: (ply: number | null) => void;
  setPreviewArrow: (arrow: { from: string; to: string } | null) => void;
  markHintUsed: () => void;
  flipBoard: () => void;
  setGameOver: (result: GameResult, reason: string) => void;
  setSavedGames: (games: SavedGame[]) => void;
  setShowSummary: (show: boolean) => void;
}

const INITIAL_FEN = new Chess().fen();

export const useGameStore = create<GameState>((set) => ({
  fen: INITIAL_FEN,
  pgn: '',
  playerColor: 'w',
  boardOrientation: 'white',
  moves: [],
  lastMove: null,
  status: 'playing',
  result: '*',
  gameOverReason: null,
  isBotThinking: false,
  isHintLoading: false,
  isExplaining: false,
  hintMove: null,
  explanation: null,
  viewingPly: null,
  previewArrow: null,
  currentEvalWhite: 20,
  currentMateWhite: undefined,
  engineReady: false,
  engineError: null,
  savedGames: loadSavedGames(),
  showSummary: false,
  usedHintInGame: false,

  setEngineReady: (engineReady) => set({ engineReady }),
  setEngineError: (engineError) => set({ engineError }),

  resetGame: (playerColor, fen) =>
    set({
      fen,
      pgn: '',
      playerColor,
      boardOrientation: playerColor === 'w' ? 'white' : 'black',
      moves: [],
      lastMove: null,
      status: 'playing',
      result: '*',
      gameOverReason: null,
      isBotThinking: false,
      isHintLoading: false,
      isExplaining: false,
      hintMove: null,
      explanation: null,
      viewingPly: null,
      previewArrow: null,
      currentEvalWhite: 20,
      currentMateWhite: undefined,
      showSummary: false,
      usedHintInGame: false,
    }),

  addMove: (move, fen, pgn) =>
    set((state) => ({
      fen,
      pgn,
      moves: [...state.moves, move],
      lastMove: { from: move.uci.slice(0, 2), to: move.uci.slice(2, 4) },
      hintMove: null,
      explanation: null,
      viewingPly: null,
      previewArrow: null,
    })),

  updateMoveAnalysis: (ply, patch) =>
    set((state) => ({
      moves: state.moves.map((m) => (m.ply === ply ? { ...m, ...patch } : m)),
    })),

  replaceMovesAndPosition: (moves, fen, pgn, lastMove) =>
    set({
      moves,
      fen,
      pgn,
      lastMove,
      status: 'playing',
      result: '*',
      gameOverReason: null,
      isBotThinking: false,
      hintMove: null,
      explanation: null,
      viewingPly: null,
      previewArrow: null,
      showSummary: false,
    }),

  setBotThinking: (isBotThinking) => set({ isBotThinking }),
  setEval: (currentEvalWhite, currentMateWhite) =>
    set({ currentEvalWhite, currentMateWhite }),
  setHintMove: (hintMove) => set({ hintMove, explanation: null }),
  setHintLoading: (isHintLoading) => set({ isHintLoading }),
  setExplanation: (explanation) => set({ explanation, previewArrow: null }),
  setExplaining: (isExplaining) => set({ isExplaining }),
  setViewingPly: (viewingPly) => set({ viewingPly }),
  setPreviewArrow: (previewArrow) => set({ previewArrow }),
  markHintUsed: () => set({ usedHintInGame: true }),
  flipBoard: () =>
    set((state) => ({
      boardOrientation: state.boardOrientation === 'white' ? 'black' : 'white',
    })),

  setGameOver: (result, gameOverReason) =>
    set({
      status: 'gameover',
      result,
      gameOverReason,
      isBotThinking: false,
      showSummary: true,
    }),

  setSavedGames: (savedGames) => set({ savedGames }),
  setShowSummary: (showSummary) => set({ showSummary }),
}));

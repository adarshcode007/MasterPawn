export type Color = 'w' | 'b';

export type Label =
  | 'best'
  | 'excellent'
  | 'good'
  | 'inaccuracy'
  | 'mistake'
  | 'blunder';

export type AnalysisTimeMs = 400 | 700 | 1500;

export type LlmProvider = 'none' | 'gemini' | 'openai';

export interface GameSettings {
  botRating: number; // 800 to 2800
  playerColor: 'w' | 'b' | 'random';
  engineMode: 'stockfish';
  analysisTimeMs: AnalysisTimeMs;
  showBestMoveArrow: boolean;
  showEvalBar: boolean;
  llmProvider: LlmProvider;
  llmApiKey: string;
  llmModel: string;
  llmBaseUrl: string;
}

export interface MoveExplanation {
  moveSan: string;
  targetLabel: string;
  whyItWorks: string;
  opponentCounters: string;
  pvLine: string[];
  source: 'engine' | 'llm';
  warning?: string;
}

export interface MoveRecord {
  ply: number;
  san: string;
  uci: string;
  by: 'player' | 'bot';
  fenBefore: string;
  fenAfter: string;
  evalBefore?: number; // cp, White's view
  evalAfter?: number; // cp, White's view
  mateBefore?: number; // mate in N from White's view (+ = white mates, - = black mates)
  mateAfter?: number;
  bestMove?: string; // SAN of the engine's best move
  bestMoveUci?: string; // UCI of the engine's best move
  winLoss?: number; // percentage points (0..100)
  label?: Label;
  analyzing?: boolean;
  assisted?: boolean;
}

export type GameResult = '1-0' | '0-1' | '1/2-1/2' | '*';

export interface SavedGame {
  id: string;
  date: string;
  settings: Omit<GameSettings, 'llmProvider' | 'llmApiKey' | 'llmModel' | 'llmBaseUrl'>;
  playerColor: Color;
  pgn: string;
  moves: MoveRecord[];
  result: GameResult;
  accuracy: number;
}

export interface AnalysisLine {
  multipv: number;
  cpWhite: number; // already converted to White's view
  mate?: number; // signed from White's view (+ = white mates, - = black mates)
  pv: string[]; // principal variation in UCI
}

export interface AnalysisResult {
  bestMove: string; // UCI format, e.g. "e2e4"
  lines: AnalysisLine[];
  depth: number;
}

import { Chess } from 'chess.js';
import { gameAccuracy } from '../analysis/accuracy';
import { classifyMove } from '../analysis/classify';
import { buildFallbackExplanation, fetchGroqExplanation } from '../analysis/explain';
import { computeWinLoss, scoreToWinPercent } from '../analysis/winPercent';
import { CoachEngine } from '../engine/coach';
import { OpponentEngine } from '../engine/opponent';
import { useGameStore } from '../store/gameStore';
import { useSettingsStore } from '../store/settingsStore';
import type { AnalysisTimeMs, Color, GameResult, MoveRecord } from '../types';
import { saveGameToStorage } from './storage';

function uciToMoveObject(uci: string): { from: string; to: string; promotion?: string } {
  return {
    from: uci.slice(0, 2),
    to: uci.slice(2, 4),
    promotion: uci.length > 4 ? uci[4] : undefined,
  };
}

function uciToSan(fen: string, uci: string): string {
  if (!uci || uci.length < 4) return uci;
  try {
    const temp = new Chess(fen);
    const move = temp.move(uciToMoveObject(uci));
    return move ? move.san : uci;
  } catch {
    return uci;
  }
}

function getGameOverInfo(chess: Chess): { result: GameResult; reason: string } | null {
  if (!chess.isGameOver()) return null;
  if (chess.isCheckmate()) {
    const winner = chess.turn() === 'w' ? '0-1' : '1-0';
    return { result: winner, reason: 'Checkmate' };
  }
  if (chess.isStalemate()) return { result: '1/2-1/2', reason: 'Stalemate' };
  if (chess.isThreefoldRepetition()) return { result: '1/2-1/2', reason: 'Threefold repetition' };
  if (chess.isInsufficientMaterial()) return { result: '1/2-1/2', reason: 'Insufficient material' };
  return { result: '1/2-1/2', reason: 'Draw by 50-move rule' };
}

class GameController {
  private chess = new Chess();
  private coach = new CoachEngine();
  private opponent = new OpponentEngine();
  private generation = 0;
  private botAbortController: AbortController | null = null;
  private initStarted = false;

  async init(): Promise<void> {
    if (this.initStarted) return;
    this.initStarted = true;

    const store = useGameStore.getState();
    try {
      await Promise.all([this.coach.init(), this.opponent.init()]);
      store.setEngineReady(true);
      // Warm up eval cache on starting position
      const settings = useSettingsStore.getState();
      const res = await this.coach.evaluate(this.chess.fen(), settings.analysisTimeMs);
      if (this.generation === 0 && res.lines[0]) {
        store.setEval(res.lines[0].cpWhite, res.lines[0].mate);
      }
    } catch (err) {
      store.setEngineError(
        err instanceof Error ? err.message : 'Failed to initialize chess engine.',
      );
    }
  }

  async startNewGame(): Promise<void> {
    this.cancelInFlight();
    const gen = this.generation;

    const settings = useSettingsStore.getState();
    const resolvedColor: Color =
      settings.playerColor === 'random'
        ? Math.random() < 0.5
          ? 'w'
          : 'b'
        : settings.playerColor;

    this.chess = new Chess();
    useGameStore.getState().resetGame(resolvedColor, this.chess.fen());

    await Promise.all([this.coach.newGame(), this.opponent.newGame()]);
    if (gen !== this.generation) return;

    const startFen = this.chess.fen();
    if (resolvedColor === 'b') {
      // Bot plays White's first move; also pre-eval start position in background
      void this.coach.evaluate(startFen, settings.analysisTimeMs);
      await this.runBotTurn(gen, startFen, settings.botRating, settings.analysisTimeMs);
    } else {
      const res = await this.coach.evaluate(startFen, settings.analysisTimeMs);
      if (gen === this.generation && res.lines[0]) {
        useGameStore.getState().setEval(res.lines[0].cpWhite, res.lines[0].mate);
      }
    }
  }

  handlePlayerMove(from: string, to: string, promotion: string = 'q'): boolean {
    const store = useGameStore.getState();
    if (store.status !== 'playing' || store.isBotThinking) return false;
    if (this.chess.turn() !== store.playerColor) return false;

    const fenBefore = this.chess.fen();
    let move;
    try {
      move = this.chess.move({ from, to, promotion });
    } catch {
      return false;
    }
    if (!move) return false;

    const fenAfter = this.chess.fen();
    const uci = `${move.from}${move.to}${move.promotion ?? ''}`;
    const ply = this.chess.history().length;
    const settings = useSettingsStore.getState();
    const gen = this.generation;

    const record: MoveRecord = {
      ply,
      san: move.san,
      uci,
      by: 'player',
      fenBefore,
      fenAfter,
      analyzing: true,
    };

    store.addMove(record, fenAfter, this.chess.pgn());

    // Run coach analysis on player's move
    const coachPromise = this.evaluatePlayerMove(
      gen,
      ply,
      fenBefore,
      fenAfter,
      uci,
      store.playerColor,
      settings.analysisTimeMs,
    );

    const overInfo = getGameOverInfo(this.chess);
    if (overInfo) {
      void coachPromise.then(() => {
        if (gen === this.generation) {
          this.finishGame(overInfo.result, overInfo.reason);
        }
      });
      return true;
    }

    // Run opponent turn in parallel with coach analysis
    void this.runBotTurn(gen, fenAfter, settings.botRating, settings.analysisTimeMs);
    return true;
  }

  private async evaluatePlayerMove(
    gen: number,
    ply: number,
    fenBefore: string,
    fenAfter: string,
    playedUci: string,
    playerColor: Color,
    analysisTimeMs: AnalysisTimeMs,
  ): Promise<void> {
    try {
      const beforeRes = await this.coach.evaluate(fenBefore, analysisTimeMs);
      if (gen !== this.generation) return;

      // Check if fenAfter is already terminal (e.g. checkmate)
      const afterChess = new Chess(fenAfter);
      let cpAfter = 0;
      let mateAfter: number | undefined;

      if (afterChess.isCheckmate()) {
        // Side to move is checkmated
        mateAfter = afterChess.turn() === 'w' ? -1 : 1;
        cpAfter = mateAfter > 0 ? 10000 : -10000;
      } else if (afterChess.isDraw()) {
        cpAfter = 0;
      } else {
        const afterRes = await this.coach.evaluate(fenAfter, analysisTimeMs);
        if (gen !== this.generation) return;
        const topAfter = afterRes.lines[0];
        cpAfter = topAfter?.cpWhite ?? 0;
        mateAfter = topAfter?.mate;
      }

      const topBefore = beforeRes.lines[0];
      const cpBefore = topBefore?.cpWhite ?? 0;
      const mateBefore = topBefore?.mate;

      const winBeforeWhite = scoreToWinPercent(cpBefore, mateBefore);
      const winAfterWhite = scoreToWinPercent(cpAfter, mateAfter);
      const winLoss = computeWinLoss(winBeforeWhite, winAfterWhite, playerColor);

      const bestMoveUci = beforeRes.bestMove || topBefore?.pv[0] || '';
      const playedBest = bestMoveUci === playedUci;
      const label = classifyMove(winLoss, playedBest);
      const bestMoveSan = bestMoveUci ? uciToSan(fenBefore, bestMoveUci) : undefined;

      const store = useGameStore.getState();
      store.updateMoveAnalysis(ply, {
        evalBefore: cpBefore,
        evalAfter: cpAfter,
        mateBefore,
        mateAfter,
        bestMove: bestMoveSan,
        bestMoveUci,
        winLoss,
        label,
        analyzing: false,
      });

      // Only update EvalBar if no newer move has already superseded it
      if (useGameStore.getState().moves.length === ply) {
        store.setEval(cpAfter, mateAfter);
      }
    } catch {
      if (gen === this.generation) {
        useGameStore.getState().updateMoveAnalysis(ply, { analyzing: false });
      }
    }
  }

  private async runBotTurn(
    gen: number,
    fen: string,
    botRating: number,
    analysisTimeMs: AnalysisTimeMs,
  ): Promise<void> {
    const store = useGameStore.getState();
    store.setBotThinking(true);
    this.botAbortController = new AbortController();

    try {
      const botUci = await this.opponent.pickMove(
        fen,
        botRating,
        this.botAbortController.signal,
      );
      if (gen !== this.generation) return;

      const fenBefore = this.chess.fen();
      if (fenBefore !== fen) return;

      const move = this.chess.move(uciToMoveObject(botUci));
      if (!move) return;

      const fenAfter = this.chess.fen();
      const ply = this.chess.history().length;

      const record: MoveRecord = {
        ply,
        san: move.san,
        uci: `${move.from}${move.to}${move.promotion ?? ''}`,
        by: 'bot',
        fenBefore,
        fenAfter,
      };

      store.addMove(record, fenAfter, this.chess.pgn());
      store.setBotThinking(false);

      const overInfo = getGameOverInfo(this.chess);
      if (overInfo) {
        this.finishGame(overInfo.result, overInfo.reason);
        return;
      }

      // Pre-evaluate the new position in background so player's next evalBefore is cached
      const evalRes = await this.coach.evaluate(fenAfter, analysisTimeMs);
      if (gen === this.generation && evalRes.lines[0]) {
        useGameStore.getState().setEval(evalRes.lines[0].cpWhite, evalRes.lines[0].mate);
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
      if (gen === this.generation) {
        useGameStore.getState().setBotThinking(false);
      }
    }
  }

  undoMove(): void {
    const store = useGameStore.getState();
    if (store.moves.length === 0) return;

    this.cancelInFlight();
    const gen = this.generation;

    // Pop back to player's turn: if last move was by bot, pop 2; if by player, pop 1
    const lastMove = store.moves[store.moves.length - 1];
    const popCount = lastMove.by === 'bot' ? 2 : 1;

    // Don't pop past the bot's opening move if player is Black and only 1 ply exists
    if (store.playerColor === 'b' && store.moves.length === 1 && lastMove.by === 'bot') {
      return;
    }

    let popped = 0;
    while (popped < popCount && this.chess.history().length > 0) {
      this.chess.undo();
      popped++;
    }

    const remainingMoves = store.moves.slice(0, store.moves.length - popped);
    const prevLast = remainingMoves[remainingMoves.length - 1];
    const lastSquares = prevLast
      ? { from: prevLast.uci.slice(0, 2), to: prevLast.uci.slice(2, 4) }
      : null;

    const newFen = this.chess.fen();
    store.replaceMovesAndPosition(remainingMoves, newFen, this.chess.pgn(), lastSquares);

    // Refresh eval bar for restored position
    const settings = useSettingsStore.getState();
    void this.coach.evaluate(newFen, settings.analysisTimeMs).then((res) => {
      if (gen === this.generation && res.lines[0]) {
        useGameStore.getState().setEval(res.lines[0].cpWhite, res.lines[0].mate);
      }
    });
  }

  async requestHint(): Promise<void> {
    const store = useGameStore.getState();
    if (store.status !== 'playing' || store.isBotThinking) return;
    if (this.chess.turn() !== store.playerColor) return;

    const gen = this.generation;
    const fen = this.chess.fen();
    const settings = useSettingsStore.getState();

    store.setHintLoading(true);
    try {
      const res = await this.coach.evaluate(fen, settings.analysisTimeMs);
      if (gen !== this.generation || this.chess.fen() !== fen) return;
      const uci = res.bestMove || res.lines[0]?.pv[0];
      if (uci && uci.length >= 4) {
        store.markHintUsed();
        store.setHintMove({
          from: uci.slice(0, 2),
          to: uci.slice(2, 4),
          san: uciToSan(fen, uci),
        });
      }
    } finally {
      if (gen === this.generation) {
        useGameStore.getState().setHintLoading(false);
      }
    }
  }

  resign(): void {
    const store = useGameStore.getState();
    if (store.status !== 'playing') return;
    this.cancelInFlight();
    const result: GameResult = store.playerColor === 'w' ? '0-1' : '1-0';
    this.finishGame(result, 'Resigned');
  }

  async explainCurrentMove(): Promise<void> {
    const store = useGameStore.getState();
    const settings = useSettingsStore.getState();
    const gen = this.generation;

    const lastPlayerMove = [...store.moves].reverse().find((m) => m.by === 'player');

    let targetFen = '';
    let moveSan = '';
    let targetLabel = '';
    let playedSan: string | undefined;

    if (store.hintMove) {
      targetFen = store.fen;
      moveSan = store.hintMove.san;
      targetLabel = 'Engine Hint';
    } else if (lastPlayerMove && !lastPlayerMove.analyzing) {
      targetFen = lastPlayerMove.fenBefore;
      if (lastPlayerMove.label !== 'best' && lastPlayerMove.bestMove) {
        moveSan = lastPlayerMove.bestMove;
        targetLabel = 'Best Move';
        playedSan = lastPlayerMove.san;
      } else {
        moveSan = lastPlayerMove.san;
        targetLabel = lastPlayerMove.label
          ? lastPlayerMove.label.charAt(0).toUpperCase() + lastPlayerMove.label.slice(1)
          : 'Played Move';
      }
    } else {
      return;
    }

    store.setExplaining(true);
    try {
      const res = await this.coach.evaluate(targetFen, settings.analysisTimeMs);
      if (gen !== this.generation) return;

      const historyUpToTarget = store.hintMove
        ? store.moves.slice(-8).map((m) => m.san)
        : store.moves
            .slice(0, Math.max(0, (lastPlayerMove?.ply ?? 1) - 1))
            .slice(-8)
            .map((m) => m.san);

      const input = {
        fen: targetFen,
        moveSan,
        targetLabel,
        playerColor: store.playerColor,
        lines: res.lines,
        playedSan,
        recentHistory: historyUpToTarget,
      };

      const groqApiKey =
        (import.meta.env.VITE_GROQ_API_KEY as string | undefined)?.trim() ?? '';

      const explanation = groqApiKey
        ? await fetchGroqExplanation(input, groqApiKey)
        : buildFallbackExplanation(input);

      if (gen !== this.generation) return;
      useGameStore.getState().setExplanation(explanation);
    } finally {
      if (gen === this.generation) {
        useGameStore.getState().setExplaining(false);
      }
    }
  }

  private finishGame(result: GameResult, reason: string): void {
    const store = useGameStore.getState();
    const settings = useSettingsStore.getState();
    store.setGameOver(result, reason);

    const accuracy = gameAccuracy(store.moves);
    const saved = saveGameToStorage({
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      date: new Date().toISOString(),
      settings: {
        botRating: settings.botRating,
        playerColor: settings.playerColor,
        engineMode: settings.engineMode,
        analysisTimeMs: settings.analysisTimeMs,
        showBestMoveArrow: settings.showBestMoveArrow,
        showEvalBar: settings.showEvalBar,
      },
      playerColor: store.playerColor,
      pgn: this.chess.pgn(),
      moves: store.moves,
      result,
      accuracy,
    });
    store.setSavedGames(saved);
  }

  private cancelInFlight(): void {
    this.generation += 1;
    this.botAbortController?.abort();
    this.botAbortController = null;
    this.coach.stop();
    this.opponent.stop();
  }
}

export const gameController = new GameController();

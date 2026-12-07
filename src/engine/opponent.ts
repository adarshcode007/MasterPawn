import {
  BOT_THINK_DELAY_MAX_MS,
  BOT_THINK_DELAY_MIN_MS,
  UCI_ELO_MAX,
  UCI_ELO_MIN,
} from '../analysis/thresholds';
import { pickHumanizedMove } from './humanizer';
import { sideToMoveFromFen } from './parseUci';
import { UciEngine } from './UciEngine';

/**
 * Weakened Stockfish instance playing as the opponent.
 * Uses UCI_Elo for ratings >= 1320 and MultiPV softmax humanizer below 1320.
 */
export class OpponentEngine {
  private engine = new UciEngine();
  private initPromise: Promise<void> | null = null;

  init(): Promise<void> {
    if (!this.initPromise) {
      this.initPromise = this.engine.init();
    }
    return this.initPromise;
  }

  async pickMove(fen: string, rating: number, signal?: AbortSignal): Promise<string> {
    await this.init();
    if (signal?.aborted) throw new DOMException('Aborted', 'AbortError');

    const startTime = performance.now();
    let chosenMove = '';

    if (rating >= UCI_ELO_MIN) {
      const clampedElo = Math.min(UCI_ELO_MAX, Math.round(rating));
      await this.engine.setOption('UCI_LimitStrength', true);
      await this.engine.setOption('UCI_Elo', clampedElo);
      const res = await this.engine.analyze(fen, { movetime: 500, multipv: 1 });
      chosenMove = res.bestMove;
    } else {
      await this.engine.setOption('UCI_LimitStrength', false);
      const res = await this.engine.analyze(fen, { depth: 10, multipv: 5 });
      const botColor = sideToMoveFromFen(fen);
      chosenMove = pickHumanizedMove(res.lines, botColor, rating) ?? res.bestMove;
    }

    if (signal?.aborted) throw new DOMException('Aborted', 'AbortError');

    // Add a natural 300-1200ms total delay so bot replies don't feel instant
    const targetDelay =
      BOT_THINK_DELAY_MIN_MS +
      Math.random() * (BOT_THINK_DELAY_MAX_MS - BOT_THINK_DELAY_MIN_MS);
    const elapsed = performance.now() - startTime;
    const remaining = targetDelay - elapsed;
    if (remaining > 0) {
      await waitWithAbort(remaining, signal);
    }

    return chosenMove;
  }

  async newGame(): Promise<void> {
    await this.init();
    this.engine.stop();
    await this.engine.newGame();
  }

  stop(): void {
    this.engine.stop();
  }

  terminate(): void {
    this.engine.terminate();
    this.initPromise = null;
  }
}

function waitWithAbort(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new DOMException('Aborted', 'AbortError'));
      return;
    }
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      reject(new DOMException('Aborted', 'AbortError'));
    };
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

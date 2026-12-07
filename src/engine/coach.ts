import { UciEngine } from './UciEngine';
import type { AnalysisResult, AnalysisTimeMs } from '../types';

/**
 * Full-strength Stockfish instance used to evaluate positions and judge player moves.
 * Caches results by (fen, analysisTimeMs) so post-move evals are reused as the next pre-move eval.
 */
export class CoachEngine {
  private engine = new UciEngine();
  private cache = new Map<string, AnalysisResult>();
  private initPromise: Promise<void> | null = null;

  init(): Promise<void> {
    if (!this.initPromise) {
      this.initPromise = (async () => {
        await this.engine.init();
        await this.engine.setOption('UCI_LimitStrength', false);
        await this.engine.setOption('MultiPV', 2);
      })();
    }
    return this.initPromise;
  }

  async evaluate(fen: string, analysisTimeMs: AnalysisTimeMs = 700): Promise<AnalysisResult> {
    const cacheKey = `${fen}|${analysisTimeMs}`;
    const cached = this.cache.get(cacheKey);
    if (cached) return cached;

    await this.init();
    const result = await this.engine.analyze(fen, {
      movetime: analysisTimeMs,
      depth: 16,
      multipv: 2,
    });

    if (result.lines.length > 0) {
      this.cache.set(cacheKey, result);
    }
    return result;
  }

  getCached(fen: string, analysisTimeMs: AnalysisTimeMs): AnalysisResult | undefined {
    return this.cache.get(`${fen}|${analysisTimeMs}`);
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
    this.cache.clear();
  }
}

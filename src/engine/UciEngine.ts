import { parseSearchOutput, sideToMoveFromFen } from './parseUci';
import type { AnalysisResult } from '../types';

export interface AnalyzeOptions {
  movetime?: number;
  depth?: number;
  multipv?: number;
}

const DEFAULT_WORKER_URL = '/engine/stockfish-lite-single.js';

/**
 * Promise-based wrapper around a Stockfish Web Worker speaking the UCI protocol.
 * Serializes searches so only one `go` command runs at a time per worker.
 */
export class UciEngine {
  private worker: Worker | null = null;
  private workerUrl: string;
  private lineListeners = new Set<(line: string) => void>();
  private queue: Promise<void> = Promise.resolve();
  private initialized = false;
  private isSearching = false;
  private currentMultiPv = 1;

  constructor(workerUrl: string = DEFAULT_WORKER_URL) {
    this.workerUrl = workerUrl;
  }

  async init(): Promise<void> {
    if (this.initialized) return;

    this.worker = new Worker(this.workerUrl);
    this.worker.onmessage = (event: MessageEvent<string>) => {
      const text = typeof event.data === 'string' ? event.data : String(event.data);
      for (const line of text.split(/\r?\n/)) {
        const trimmed = line.trim();
        if (trimmed) {
          for (const listener of this.lineListeners) {
            listener(trimmed);
          }
        }
      }
    };

    await this.enqueue(async () => {
      await this.sendAndWait('uci', (l) => l === 'uciok');
      await this.sendAndWait('isready', (l) => l === 'readyok');
      this.initialized = true;
    });
  }

  setOption(name: string, value: string | number | boolean): Promise<void> {
    return this.enqueue(async () => {
      this.post(`setoption name ${name} value ${value}`);
      if (name.toLowerCase() === 'multipv') {
        this.currentMultiPv = Number(value) || 1;
      }
    });
  }

  newGame(): Promise<void> {
    return this.enqueue(async () => {
      this.post('ucinewgame');
      await this.sendAndWait('isready', (l) => l === 'readyok');
    });
  }

  analyze(fen: string, opts: AnalyzeOptions = {}): Promise<AnalysisResult> {
    return this.enqueue(async () => {
      const targetMultiPv = opts.multipv ?? 1;
      if (targetMultiPv !== this.currentMultiPv) {
        this.post(`setoption name MultiPV value ${targetMultiPv}`);
        this.currentMultiPv = targetMultiPv;
      }

      this.post(`position fen ${fen}`);

      const goParts = ['go'];
      if (opts.depth !== undefined) goParts.push(`depth ${opts.depth}`);
      if (opts.movetime !== undefined) goParts.push(`movetime ${opts.movetime}`);
      if (opts.depth === undefined && opts.movetime === undefined) {
        goParts.push('movetime 700');
      }

      const collected: string[] = [];
      this.isSearching = true;
      try {
        await this.sendAndWait(goParts.join(' '), (line) => {
          collected.push(line);
          return line.startsWith('bestmove ');
        });
      } finally {
        this.isSearching = false;
      }

      return parseSearchOutput(collected, sideToMoveFromFen(fen));
    });
  }

  stop(): void {
    if (this.worker && this.isSearching) {
      this.post('stop');
    }
  }

  terminate(): void {
    this.lineListeners.clear();
    if (this.worker) {
      this.worker.terminate();
      this.worker = null;
    }
    this.initialized = false;
    this.isSearching = false;
  }

  private post(cmd: string): void {
    this.worker?.postMessage(cmd);
  }

  private enqueue<T>(task: () => Promise<T>): Promise<T> {
    const next = this.queue.then(task, task);
    this.queue = next.then(
      () => undefined,
      () => undefined,
    );
    return next;
  }

  private sendAndWait(cmd: string, predicate: (line: string) => boolean): Promise<void> {
    return new Promise<void>((resolve, reject) => {
      if (!this.worker) {
        reject(new Error('UciEngine worker is not initialized'));
        return;
      }
      const onLine = (line: string) => {
        if (predicate(line)) {
          this.lineListeners.delete(onLine);
          resolve();
        }
      };
      this.lineListeners.add(onLine);
      this.post(cmd);
    });
  }
}

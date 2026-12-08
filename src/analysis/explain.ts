import { Chess } from 'chess.js';
import type { AnalysisLine, Color, LlmProvider, MoveExplanation } from '../types';

export interface ExplainInput {
  fen: string;
  moveSan: string;
  targetLabel: string;
  playerColor: Color;
  lines: AnalysisLine[];
  playedSan?: string;
}

export interface LlmConfig {
  provider: LlmProvider;
  apiKey: string;
  model: string;
  baseUrl: string;
}

function uciToMoveObj(uci: string) {
  return {
    from: uci.slice(0, 2),
    to: uci.slice(2, 4),
    promotion: uci.length > 4 ? uci[4] : undefined,
  };
}

export function uciPvToSan(fen: string, pvUci: string[], maxMoves: number = 6): string[] {
  const chess = new Chess(fen);
  const sans: string[] = [];

  for (const uci of pvUci.slice(0, maxMoves)) {
    if (uci.length < 4) break;
    try {
      const move = chess.move(uciToMoveObj(uci));
      if (!move) break;
      sans.push(move.san);
    } catch {
      break;
    }
  }

  return sans;
}

function formatEvalFromPlayerPov(
  cpWhite: number,
  mateWhite: number | undefined,
  playerColor: Color,
): string {
  if (mateWhite !== undefined) {
    const signedMate = playerColor === 'w' ? mateWhite : -mateWhite;
    return signedMate > 0 ? `forced mate in ${signedMate}` : `opponent mates in ${Math.abs(signedMate)}`;
  }
  const cpPlayer = playerColor === 'w' ? cpWhite : -cpWhite;
  const pawns = cpPlayer / 100;
  const sign = pawns > 0.05 ? '+' : '';
  return `${sign}${pawns.toFixed(1)} pawns`;
}

function describeMotifs(fen: string, pvUci: string[]): string[] {
  const chess = new Chess(fen);
  const motifs: string[] = [];
  const limit = Math.min(pvUci.length, 5);

  for (let i = 0; i < limit; i++) {
    const uci = pvUci[i];
    if (uci.length < 4) break;
    try {
      const move = chess.move(uciToMoveObj(uci));
      if (!move) break;
      const isPlayerMove = i % 2 === 0;
      if (isPlayerMove) {
        if (chess.isCheckmate()) motifs.push(`leads to checkmate with ${move.san}`);
        else if (chess.inCheck()) motifs.push(`delivers check (${move.san})`);
        if (move.captured) motifs.push(`captures on ${move.to} (${move.san})`);
        if (move.promotion) motifs.push(`promotes a pawn (${move.san})`);
        if (move.san === 'O-O' || move.san === 'O-O-O') motifs.push('safeguards the king by castling');
      }
    } catch {
      break;
    }
  }

  return Array.from(new Set(motifs));
}

export function buildFallbackExplanation(input: ExplainInput): MoveExplanation {
  const primary = input.lines[0];
  const secondary = input.lines[1];

  const pvUci = primary?.pv ?? [];
  const pvSan = uciPvToSan(input.fen, pvUci, 6);
  const evalText = primary
    ? formatEvalFromPlayerPov(primary.cpWhite, primary.mate, input.playerColor)
    : 'balanced';

  const motifs = describeMotifs(input.fen, pvUci);
  const motifText =
    motifs.length > 0
      ? `In the main continuation, it ${motifs.slice(0, 3).join(', ')}.`
      : 'It improves piece activity and maintains control over key squares.';

  const whyItWorks = `${input.moveSan} gives an evaluation of ${evalText}. ${motifText}`;

  let opponentCounters = 'No strong counter-play found in the immediate engine line.';
  if (pvSan.length >= 2) {
    const reply = pvSan[1];
    const followUp = pvSan[2];
    opponentCounters = followUp
      ? `The opponent's strongest reply is ${reply}, after which you can continue with ${followUp}.`
      : `The opponent's best practical reply is ${reply}.`;
  } else if (secondary && secondary.pv.length > 0) {
    const altSan = uciPvToSan(input.fen, secondary.pv, 3);
    if (altSan.length > 0) {
      opponentCounters = `An alternative line for comparison starts with ${altSan.join(' ')}.`;
    }
  }

  return {
    moveSan: input.moveSan,
    targetLabel: input.targetLabel,
    whyItWorks,
    opponentCounters,
    pvLine: pvSan,
    source: 'engine',
  };
}

export async function fetchLlmExplanation(
  input: ExplainInput,
  config: LlmConfig,
): Promise<MoveExplanation> {
  const fallback = buildFallbackExplanation(input);
  const primary = input.lines[0];
  const secondary = input.lines[1];

  const pv1San = primary ? uciPvToSan(input.fen, primary.pv, 6) : [];
  const pv2San = secondary ? uciPvToSan(input.fen, secondary.pv, 6) : [];
  const eval1 = primary
    ? formatEvalFromPlayerPov(primary.cpWhite, primary.mate, input.playerColor)
    : 'unknown';

  const systemPrompt =
    'You are a concise chess coach. Explain ONLY using the provided FEN and Stockfish lines—never invent illegal moves. Respond in valid JSON with two string fields: "whyItWorks" (2-3 sentences on the long-term tactical/strategic plan) and "opponentCounters" (1-2 sentences on the opponent\'s best replies and how to meet them).';

  const userPrompt = [
    `FEN: ${input.fen}`,
    `Side to move: ${input.playerColor === 'w' ? 'White' : 'Black'}`,
    `Move to explain: ${input.moveSan} (${input.targetLabel})`,
    input.playedSan && input.playedSan !== input.moveSan
      ? `Player actually played: ${input.playedSan}`
      : null,
    `Engine evaluation after ${input.moveSan}: ${eval1}`,
    `Stockfish best continuation (SAN): ${pv1San.join(' ') || input.moveSan}`,
    pv2San.length > 0 ? `Stockfish 2nd line (SAN): ${pv2San.join(' ')}` : null,
  ]
    .filter(Boolean)
    .join('\n');

  try {
    let rawText = '';

    if (config.provider === 'gemini') {
      const model = config.model.trim() || 'gemini-2.5-flash';
      const base =
        config.baseUrl.trim() ||
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
      const url = base.includes('key=')
        ? base
        : `${base}${base.includes('?') ? '&' : '?'}key=${encodeURIComponent(config.apiKey.trim())}`;

      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemPrompt }] },
          contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
          generationConfig: { responseMimeType: 'application/json', temperature: 0.3 },
        }),
      });
      if (!res.ok) throw new Error(`Gemini HTTP ${res.status}`);
      const data = (await res.json()) as {
        candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
      };
      rawText = data.candidates?.[0]?.content?.parts?.[0]?.text ?? '';
    } else if (config.provider === 'openai') {
      const model = config.model.trim() || 'gpt-4o-mini';
      const base = (config.baseUrl.trim() || 'https://api.openai.com/v1').replace(/\/$/, '');
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (config.apiKey.trim()) {
        headers.Authorization = `Bearer ${config.apiKey.trim()}`;
      }
      const res = await fetch(`${base}/chat/completions`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          model,
          temperature: 0.3,
          response_format: { type: 'json_object' },
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: userPrompt },
          ],
        }),
      });
      if (!res.ok) throw new Error(`OpenAI HTTP ${res.status}`);
      const data = (await res.json()) as {
        choices?: Array<{ message?: { content?: string } }>;
      };
      rawText = data.choices?.[0]?.message?.content ?? '';
    } else {
      return fallback;
    }

    const parsed = JSON.parse(rawText) as {
      whyItWorks?: string;
      opponentCounters?: string;
    };

    if (!parsed.whyItWorks || !parsed.opponentCounters) {
      throw new Error('Incomplete LLM JSON response');
    }

    return {
      ...fallback,
      whyItWorks: parsed.whyItWorks,
      opponentCounters: parsed.opponentCounters,
      source: 'llm',
    };
  } catch (err) {
    return {
      ...fallback,
      warning: `LLM unavailable (${err instanceof Error ? err.message : 'error'}); showing Stockfish line analysis.`,
    };
  }
}

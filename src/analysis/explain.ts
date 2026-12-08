import { Chess } from 'chess.js';
import type { AnalysisLine, Color, MoveExplanation, MoveStepReason } from '../types';

export interface ExplainInput {
  fen: string;
  moveSan: string;
  targetLabel: string;
  playerColor: Color;
  lines: AnalysisLine[];
  playedSan?: string;
  recentHistory?: string[];
}

const GROQ_CHAT_URL = 'https://api.groq.com/openai/v1/chat/completions';
const GROQ_MODEL = 'openai/gpt-oss-120b';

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

function buildStepBreakdown(fen: string, pvUci: string[], maxMoves: number = 5): MoveStepReason[] {
  const chess = new Chess(fen);
  const steps: MoveStepReason[] = [];

  for (let i = 0; i < Math.min(pvUci.length, maxMoves); i++) {
    const uci = pvUci[i];
    if (uci.length < 4) break;
    try {
      const move = chess.move(uciToMoveObj(uci));
      if (!move) break;

      const actor: 'You' | 'Opponent' = i % 2 === 0 ? 'You' : 'Opponent';
      const reasons: string[] = [];

      if (chess.isCheckmate()) {
        reasons.push('delivers checkmate');
      } else if (chess.inCheck()) {
        reasons.push('gives check, forcing a response');
      }
      if (move.captured) {
        reasons.push(`captures on ${move.to}`);
      }
      if (move.promotion) {
        reasons.push('promotes a pawn');
      }
      if (move.san === 'O-O' || move.san === 'O-O-O') {
        reasons.push('tucks the king to safety and activates the rook');
      }

      if (reasons.length === 0) {
        reasons.push(
          actor === 'You'
            ? 'improves piece coordination and advances the plan'
            : 'defends against the immediate threat',
        );
      }

      steps.push({
        move: move.san,
        actor,
        why: reasons.join(' and '),
      });
    } catch {
      break;
    }
  }

  return steps;
}

export function buildFallbackExplanation(input: ExplainInput): MoveExplanation {
  const primary = input.lines[0];
  const secondary = input.lines[1];

  const pvUci = primary?.pv ?? [];
  const pvSan = uciPvToSan(input.fen, pvUci, 6);
  const moveBreakdown = buildStepBreakdown(input.fen, pvUci, 5);
  const evalText = primary
    ? formatEvalFromPlayerPov(primary.cpWhite, primary.mate, input.playerColor)
    : 'balanced';

  const hasSacrificeOrCapture = moveBreakdown[0]?.why.includes('captures') ?? false;
  const thoughtProcess = hasSacrificeOrCapture
    ? `${input.moveSan} initiates concrete forcing play (${evalText}) to seize the initiative and open lines against the opponent.`
    : `${input.moveSan} sets up a strong long-term plan (${evalText}) by improving piece activity and controlling key squares.`;

  let opponentCounters = 'No strong counter-play found in the immediate engine line.';
  if (pvSan.length >= 2) {
    const reply = pvSan[1];
    const followUp = pvSan[2];
    opponentCounters = followUp
      ? `The opponent's toughest reply is ${reply}, which you meet with ${followUp}.`
      : `The opponent's most resilient reply is ${reply}.`;
  } else if (secondary && secondary.pv.length > 0) {
    const altSan = uciPvToSan(input.fen, secondary.pv, 3);
    if (altSan.length > 0) {
      opponentCounters = `An alternative defensive try starts with ${altSan.join(' ')}.`;
    }
  }

  return {
    moveSan: input.moveSan,
    targetLabel: input.targetLabel,
    thoughtProcess,
    moveBreakdown,
    opponentCounters,
    pvLine: pvSan,
    source: 'engine',
  };
}

export async function fetchGroqExplanation(
  input: ExplainInput,
  apiKey: string,
): Promise<MoveExplanation> {
  const fallback = buildFallbackExplanation(input);
  if (!apiKey.trim()) {
    return {
      ...fallback,
      warning: 'VITE_GROQ_API_KEY not found in .env; showing Stockfish line analysis.',
    };
  }

  const primary = input.lines[0];
  const secondary = input.lines[1];

  const pv1San = primary ? uciPvToSan(input.fen, primary.pv, 6) : [];
  const pv2San = secondary ? uciPvToSan(input.fen, secondary.pv, 6) : [];
  const eval1 = primary
    ? formatEvalFromPlayerPov(primary.cpWhite, primary.mate, input.playerColor)
    : 'unknown';

  const systemPrompt = [
    'You are an intuitive, human-like Grandmaster chess coach helping a student build real chess intuition and multi-order thinking.',
    'Explain the WHY behind every move in plain, vivid English: what the player was thinking, any short-term sacrifice to execute a long-term plan (like opening diagonals, dragging out the king, or exploiting an undefended piece), and how 1st-order -> 2nd-order -> 3rd-order consequences unfold.',
    'CRITICAL GROUNDING RULE: Only reference moves that are legal from the given FEN and grounded in the provided Stockfish lines. Never invent illegal moves or raw engine jargon like "centipawns".',
    'Respond strictly in valid JSON with this exact shape:',
    '{',
    '  "thoughtProcess": "2-3 sentences explaining the big-picture intuition, what we were thinking, and any short-term sacrifice for a long-term plan.",',
    '  "moveBreakdown": [{ "move": "Bxh7+", "actor": "You", "why": "short intuitive reason for this specific move in the sequence" }],',
    '  "opponentCounters": "2 sentences on the opponent\'s best defensive counters (including alternatives if they decline or defend) and how you answer them."',
    '}',
  ].join('\n');

  const numberedLine = pv1San
    .map((san, idx) => `${idx % 2 === 0 ? 'You' : 'Opponent'}: ${san}`)
    .join(' -> ');

  const userPrompt = [
    `FEN: ${input.fen}`,
    `Your color: ${input.playerColor === 'w' ? 'White' : 'Black'}`,
    input.recentHistory && input.recentHistory.length > 0
      ? `Recent moves leading here: ${input.recentHistory.join(' ')}`
      : null,
    `Move to explain: ${input.moveSan} (${input.targetLabel})`,
    input.playedSan && input.playedSan !== input.moveSan
      ? `What you actually played: ${input.playedSan} (explain briefly why ${input.moveSan} was stronger)`
      : null,
    `Resulting advantage after ${input.moveSan}: ${eval1}`,
    `Stockfish verified main continuation: ${numberedLine || input.moveSan}`,
    pv2San.length > 0 ? `Stockfish 2nd alternative line: ${pv2San.join(' ')}` : null,
  ]
    .filter(Boolean)
    .join('\n');

  try {
    const res = await fetch(GROQ_CHAT_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey.trim()}`,
      },
      body: JSON.stringify({
        model: GROQ_MODEL,
        temperature: 0.35,
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
      }),
    });

    if (!res.ok) {
      const errBody = await res.text().catch(() => '');
      throw new Error(`Groq HTTP ${res.status}${errBody ? `: ${errBody.slice(0, 120)}` : ''}`);
    }

    const data = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const rawText = data.choices?.[0]?.message?.content ?? '';
    const parsed = JSON.parse(rawText) as {
      thoughtProcess?: string;
      moveBreakdown?: Array<{ move?: string; actor?: string; why?: string }>;
      opponentCounters?: string;
    };

    if (!parsed.thoughtProcess || !parsed.opponentCounters) {
      throw new Error('Incomplete LLM JSON response');
    }

    const breakdown: MoveStepReason[] = Array.isArray(parsed.moveBreakdown)
      ? parsed.moveBreakdown
          .filter((s) => s.move && s.why)
          .map((s) => ({
            move: String(s.move),
            actor: s.actor === 'Opponent' ? 'Opponent' : 'You',
            why: String(s.why),
          }))
      : fallback.moveBreakdown;

    return {
      ...fallback,
      thoughtProcess: parsed.thoughtProcess,
      moveBreakdown: breakdown.length > 0 ? breakdown : fallback.moveBreakdown,
      opponentCounters: parsed.opponentCounters,
      source: 'llm',
    };
  } catch (err) {
    return {
      ...fallback,
      warning: `Groq unavailable (${err instanceof Error ? err.message : 'error'}); showing Stockfish line analysis.`,
    };
  }
}

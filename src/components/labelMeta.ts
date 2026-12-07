import type { Label } from '../types';

export interface LabelMeta {
  text: string;
  symbol: string;
  badgeClass: string;
  textClass: string;
}

export const LABEL_META: Record<Label, LabelMeta> = {
  best: {
    text: 'Best',
    symbol: '★',
    badgeClass: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40',
    textClass: 'text-emerald-400',
  },
  excellent: {
    text: 'Excellent',
    symbol: '!',
    badgeClass: 'bg-lime-500/20 text-lime-300 border-lime-500/40',
    textClass: 'text-lime-400',
  },
  good: {
    text: 'Good',
    symbol: '✓',
    badgeClass: 'bg-teal-500/20 text-teal-300 border-teal-500/40',
    textClass: 'text-teal-400',
  },
  inaccuracy: {
    text: 'Inaccuracy',
    symbol: '?!',
    badgeClass: 'bg-yellow-500/20 text-yellow-300 border-yellow-500/40',
    textClass: 'text-yellow-400',
  },
  mistake: {
    text: 'Mistake',
    symbol: '?',
    badgeClass: 'bg-orange-500/20 text-orange-300 border-orange-500/40',
    textClass: 'text-orange-400',
  },
  blunder: {
    text: 'Blunder',
    symbol: '??',
    badgeClass: 'bg-red-500/20 text-red-300 border-red-500/40',
    textClass: 'text-red-400',
  },
};

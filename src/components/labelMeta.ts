import type { Label } from '../types';

export interface LabelMeta {
  text: string;
  symbol: string;
  badgeClass: string;
  textClass: string;
  leftBorderClass: string;
  hex: string;
}

export const LABEL_META: Record<Label, LabelMeta> = {
  best: {
    text: 'Best',
    symbol: '★',
    badgeClass: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40',
    textClass: 'text-emerald-400',
    leftBorderClass: 'border-l-emerald-500',
    hex: '#22c55e',
  },
  excellent: {
    text: 'Excellent',
    symbol: '!',
    badgeClass: 'bg-lime-500/20 text-lime-300 border-lime-500/40',
    textClass: 'text-lime-400',
    leftBorderClass: 'border-l-lime-500',
    hex: '#84cc16',
  },
  good: {
    text: 'Good',
    symbol: '✓',
    badgeClass: 'bg-teal-500/20 text-teal-300 border-teal-500/40',
    textClass: 'text-teal-400',
    leftBorderClass: 'border-l-teal-500',
    hex: '#14b8a6',
  },
  inaccuracy: {
    text: 'Inaccuracy',
    symbol: '?!',
    badgeClass: 'bg-yellow-500/20 text-yellow-300 border-yellow-500/40',
    textClass: 'text-yellow-400',
    leftBorderClass: 'border-l-yellow-500',
    hex: '#eab308',
  },
  mistake: {
    text: 'Mistake',
    symbol: '?',
    badgeClass: 'bg-orange-500/20 text-orange-300 border-orange-500/40',
    textClass: 'text-orange-400',
    leftBorderClass: 'border-l-orange-500',
    hex: '#f97316',
  },
  blunder: {
    text: 'Blunder',
    symbol: '??',
    badgeClass: 'bg-red-500/20 text-red-300 border-red-500/40',
    textClass: 'text-red-400',
    leftBorderClass: 'border-l-red-500',
    hex: '#ef4444',
  },
};

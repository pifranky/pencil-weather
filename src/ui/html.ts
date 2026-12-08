import { SUIT_MARKS, rankLabel, rankOf, suitOf } from '../engine/cards';
import type { Card } from '../engine/cards';

export function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[character] ?? character);
}

export function cardFace(card: Card): string {
  const rank = rankLabel(rankOf(card));
  const suit = suitOf(card);
  const mark = SUIT_MARKS[suit];
  const rankName = ({ A: 'Ace', K: 'King', Q: 'Queen', J: 'Jack' } as Record<string, string>)[rank] ?? rank;
  return `<div class="card card-face suit-${suit}" role="img" aria-label="${rankName} of ${suit}">
    <span class="card-index" aria-hidden="true">${rank}<span>${mark}</span></span>
    <span class="card-suit" aria-hidden="true">${mark}</span>
    <span class="card-index card-index-end" aria-hidden="true">${rank}<span>${mark}</span></span>
  </div>`;
}

export function cardBack(kind: 'private' | 'fog' | 'covered' | 'empty'): string {
  if (kind === 'empty') return '<div class="card card-empty" role="img" aria-label="Undealt card"></div>';
  const label = kind === 'fog' ? 'Fogged sky card' : kind === 'covered' ? 'Covered sky card' : 'Private card';
  const pattern = kind === 'fog'
    ? '<path d="M9 22q13-5 24 0t18 0M5 32q15-5 26 0t23-1M11 42q10-4 20 0t18 0M19 51q10-3 22 0"/>'
    : '<path d="M30 11 48 35 30 59 12 35ZM30 18l12 17-12 17-12-17ZM30 28v14m-7-7h14"/>';
  return `<div class="card card-back card-${kind}" role="img" aria-label="${label}">
    <svg viewBox="0 0 60 70" aria-hidden="true">${pattern}</svg>
  </div>`;
}

export function logo(): string {
  return `<svg class="logo" viewBox="0 0 44 44" aria-hidden="true" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round">
    <path d="M5 23l11-4 12 4 11-4-2 16-10 4-12-4-11 4zm11-4-1 16m13-12-1 16" stroke-width="1.45"/>
    <path d="M11 15c-4 .2-5-5 .2-6.3 1.6-6.8 10.1-6.7 12.3-1.5 4.3-1.4 8.2 1.4 7 5.5-1 3.4-6.1 3.2-9.6 3.2L11 15Z" stroke-width="1.55"/>
    <path d="M7 29l5-2m18 5 4-1M19 27l4 1" opacity=".52"/>
  </svg>`;
}

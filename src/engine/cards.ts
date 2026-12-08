export const SUITS = ['hearts', 'diamonds', 'clubs', 'spades'] as const;
export type Suit = (typeof SUITS)[number];

export const PANEL_RANKS = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13] as const;
export type PanelRank = (typeof PANEL_RANKS)[number];
export type Rank = PanelRank | 14;

declare const cardBrand: unique symbol;
/** A card's index in the deck, with 13 consecutive ranks per suit. */
export type Card = number & { readonly [cardBrand]: true };
export type Pocket = readonly [Card, Card];

export const DECK: readonly Card[] = Array.from({ length: 52 }, (_, index) => index as Card);

export function card(rank: Rank, suit: Suit): Card {
  return (SUITS.indexOf(suit) * 13 + rank - 2) as Card;
}

export function rankOf(card: Card): Rank {
  return ((card % 13) + 2) as Rank;
}

export function suitIndex(card: Card): number {
  return Math.floor(card / 13);
}

export function suitOf(card: Card): Suit {
  return SUITS[suitIndex(card)];
}

export function rankLabel(rank: Rank): string {
  return ({ 11: 'J', 12: 'Q', 13: 'K', 14: 'A' } as Partial<Record<Rank, string>>)[rank] ?? String(rank);
}

export const SUIT_MARKS: Record<Suit, string> = {
  hearts: '♥',
  diamonds: '♦',
  clubs: '♣',
  spades: '♠',
};

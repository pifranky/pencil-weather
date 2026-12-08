# Pencil Weather — Rules

*A two-player card game for slow, strange tabletop nights.*
*The deck tells the landscape, and the landscape wins the hand.*

You and one opponent play hands of a stripped-down hold'em on a paper map folded into twelve panels. Every hand is fought over one panel of that map. You bet **territory tokens**, not chips. The cards in your hand are scored against the ground you're fighting on, and the hand you win with changes the weather. You record that weather in pencil, and it stays on the map until something erases it.

---

## Components

- One standard 52-card deck (no jokers)
- One sheet of paper folded into **3 rows × 4 columns = 12 panels** (print the map from the app's *Print & Play* page, or fold any A4/Letter sheet)
- A pencil and an eraser
- About 40 small tokens (coins, beans, buttons): the **territory tokens**

## The map

Each panel is named by a card rank:

```
            North's edge
  ┌─────┬─────┬─────┬─────┐
  │  2  │  3  │  4  │  5  │   row 1 — North's home row
  ├─────┼─────┼─────┼─────┤
  │  6  │  7  │  8  │  9  │   row 2 — the middle valley
  ├─────┼─────┼─────┼─────┤
  │ 10  │  J  │  Q  │  K  │   row 3 — South's home row
  └─────┴─────┴─────┴─────┘
            South's edge
```

Two panels are **adjacent** when they share an edge. Diagonals don't count.

### Terrain: suits are ground

| Suit | Terrain | Pencil mark |
| --- | --- | --- |
| ♥ Hearts | Meadow | `"` short grass strokes |
| ♦ Diamonds | Hills | `^` |
| ♣ Clubs | Forest | `♣`-ish little trees |
| ♠ Spades | Marsh | `~` reeds |

## Setup

1. **Draw the land.** Shuffle the deck and deal one card face up onto each panel, from 2 through K. The card's **suit** becomes that panel's terrain, so pencil in its mark. Ranks don't matter here. If one terrain ends up on more than 5 panels, deal again. Then gather all 52 cards and shuffle them.
2. **Choose homes.** North picks one panel in row 1 as their **home**, then South picks one in row 3. Write your initial in the panel and circle it. A home can never be captured.
3. **Take tokens.** Each player starts with **10 territory tokens**. Put the rest aside as the supply.
4. **Pick the first dealer** however you like. The dealer role alternates every hand.

## Playing a hand

### 1. Harvest
Each player takes **1 token** from the supply. Also take **+1** for each panel you own that has a **River** (max +3 total harvest per hand).

### 2. Ante
Each player puts **1 token** into the pot. If you can't pay the ante, you lose the game.

### 3. Deal
Deal **2 private cards** to each player. These are your *hand cards*.

### 4. The Forecast (first betting round)
Deal **3 shared cards** face up in a row: the *sky*.

- The **first sky card names the contested panel.** A 7 means you are fighting over panel 7.
- If that card is an **Ace**, or it names a **home** panel, the sky is *open*. The player who owns fewer panels picks any non-home panel to contest. On a tie, the non-dealer picks.
- If the contested panel has **Fog**, deal the third sky card **face down**. Nobody looks at it until showdown, and it still counts for both players.

Then bet (see *Betting*). The non-dealer acts first in every round.

### 5. Noon (second betting round)
Deal a 4th sky card face up. Bet.

### 6. Dusk (third betting round)
Deal a 5th sky card face up. Bet.

### 7. Showdown
If nobody folded, reveal hand cards and any fogged card, then compare **Weather Scores** (below).

## Betting

On your turn in a round:

- If there's no bet to you: **check**, or **bet 1–3 tokens**.
- If there's a bet to you: **fold**, **call**, or **raise** by 1–3 tokens on top of the call.
- Each round allows **at most 2 raises**. The round ends when both players have checked or when a bet or raise is called.
- **All-in:** if you can't cover a call, push what you have. The extra the other player bet beyond that comes back to them.
- **Frost** on the contested panel caps every bet and raise at **1 token**, and raises aren't allowed.

If a player folds, the other player wins the hand without a showdown.

## Weather Score: the landscape wins the hand

At showdown, each player makes their best ordinary five-card poker hand from their 2 hand cards plus the 5 sky cards. Score it like this:

**Hand value**

| Hand | Value |
| --- | --- |
| High card | 0 |
| Pair | 1 |
| Two pair | 2 |
| Three of a kind | 3 |
| Straight | 4 |
| Flush | 5 |
| Full house | 6 |
| Four of a kind | 7 |
| Straight flush | 8 |

**Landscape points** count only your **2 hand cards**. Sky cards are shared, so they would cancel out:

- **+1** for each hand card whose suit matches the contested panel's terrain.
- **River** on the panel: another **+1** for each ♠ hand card (water runs to water).
- **Hearth** on the panel: **+1** to whoever currently owns that panel.
- **Frost** on the panel: the ground is frozen, so landscape points (Hearth included) are **0** for both players.

**Weather Score = hand value + landscape points.** The higher score wins.
On a tie, compare the two poker hands by normal poker rules. If it's still tied, split the pot. If the pot is odd, the extra token stays in the pot for the next hand. On a split, nobody claims the panel and the weather doesn't change.

> Example: The fight is over panel 8, which is Marsh with a River. You hold a pair (value 1) with ♠9 ♠3 in hand: +1 +1 for Marsh and +1 +1 for the River, for a total of **5**. Your opponent shows a flush (5) with ♥K ♥4, which earns 0 landscape points, for a total of **5**. The scores tie, so poker rules decide and the flush beats the pair. If you had held a third spade, the marsh would have carried you.

## After the hand: claim and weather

1. **Claim.** The winner takes the pot and writes their initial on the contested panel, erasing the opponent's initial if there was one.
2. **Weather.** The hand changes the panel. Pencil in the mark:

| How the hand was won | Weather | Effect |
| --- | --- | --- |
| By a fold (nobody saw the cards) | **Fog** `∴` | *A bluff fogs the valley.* Next time this panel is contested, one sky card is dealt face down. |
| Flush | **River** `≈` | *A flush raises a river.* Permanent. Its owner harvests +1 each hand, and ♠ hand cards score +1 here. If the panel already has a River, it **floods**: the winner extends the River to an adjacent panel that has none. |
| Straight | **Wind** | Erase all Fog and Frost on this panel and every adjacent panel. |
| Three of a kind | **Frost** `✻` | Next time this panel is contested, landscape points are 0 and bets are capped at 1. |
| Full house | **Hearth** `⌂` | Permanent, one per panel. The panel's current owner gets +1 landscape point here. |
| Four of a kind | **Uplift** `▲` | The ground rises. The panel's terrain becomes Hills (♦) and any River on it is erased. |
| Straight flush | **Rainbow** | The winner also claims **one more** non-home panel of their choice. |
| High card, pair, two pair | **Clear skies** | Nothing new is drawn. |

**Fog and Frost are spent** after the next hand contested on that panel, so erase them before the new weather is drawn. River and Hearth last until something removes them.

## Winning

- Own **7 panels** (your home counts) and you win at once.
- If your opponent can't pay an ante, you win.
- After **13 hands**, a year of moons, whoever owns more panels wins. On a tie, more tokens wins. If that's tied too, you share the map.

## Why it works (designer's notes)

- **Only hand cards earn landscape points.** Sky cards are shared, so landscape points measure what *you* brought to the ground. That keeps the math small enough to do in your head.
- **Landscape points sit on the same scale as hand value.** A pair held in two spades on a River marsh scores 1 + 4 = 5 and beats a bare straight (4), but it can't beat a full house (6) without a Hearth behind it. The terrain swings close hands without making poker meaningless.
- **Weather is memory.** Every mark on the map records how a hand ended, and each mark changes how the next hand on that panel plays: hidden cards, frozen bets, richer harvests. After a few hands the map reads like a diary of the night.
- **Harvest equals ante.** A careful player never bleeds out, and rivers are the only real economy, so flushes are worth chasing for the long game as well as for the pot.

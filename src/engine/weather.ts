import type { PanelRank } from './cards';
import { adjacentRanks, changePanel, panelAt } from './map';
import type { Panel, Player } from './map';
import { HandValue } from './poker';

export type WeatherChoice = 'flood' | 'rainbow';
export type WeatherEvent =
  | { readonly kind: 'fog' | 'river' | 'wind' | 'frost' | 'hearth' | 'uplift' | 'clear' | 'split' }
  | { readonly kind: WeatherChoice; readonly target: PanelRank | null };

export function spendWeather(panels: readonly Panel[], rank: PanelRank): readonly Panel[] {
  const panel = panelAt(panels, rank);
  return panel.fog || panel.frost ? changePanel(panels, rank, { fog: false, frost: false }) : panels;
}

export function weatherTargets(
  panels: readonly Panel[], rank: PanelRank, winner: Player, choice: WeatherChoice,
): readonly PanelRank[] {
  if (choice === 'flood') return adjacentRanks(rank).filter((target) => !panelAt(panels, target).river);
  return panels.filter((panel) => !panel.home && panel.owner !== winner).map((panel) => panel.rank);
}

export function applyWeather(
  panels: readonly Panel[], rank: PanelRank, category: HandValue | null,
): { readonly panels: readonly Panel[]; readonly event: WeatherEvent } {
  switch (category) {
    case null:
      return { panels: changePanel(panels, rank, { fog: true }), event: { kind: 'fog' } };
    case HandValue.Flush:
      if (panelAt(panels, rank).river) return { panels, event: { kind: 'flood', target: null } };
      return { panels: changePanel(panels, rank, { river: true }), event: { kind: 'river' } };
    case HandValue.Straight: {
      const affected = [rank, ...adjacentRanks(rank)];
      const swept = panels.map((panel) => affected.includes(panel.rank) && (panel.fog || panel.frost)
        ? { ...panel, fog: false, frost: false }
        : panel);
      return { panels: swept, event: { kind: 'wind' } };
    }
    case HandValue.Trips:
      return { panels: changePanel(panels, rank, { frost: true }), event: { kind: 'frost' } };
    case HandValue.FullHouse:
      return { panels: changePanel(panels, rank, { hearth: true }), event: { kind: 'hearth' } };
    case HandValue.Quads:
      return { panels: changePanel(panels, rank, { terrain: 'diamonds', river: false }), event: { kind: 'uplift' } };
    case HandValue.StraightFlush:
      return { panels, event: { kind: 'rainbow', target: null } };
    default:
      return { panels, event: { kind: 'clear' } };
  }
}

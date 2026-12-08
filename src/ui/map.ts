import { PANEL_RANKS, SUITS, SUIT_MARKS, rankLabel } from '../engine/cards';
import type { PanelRank, Suit } from '../engine/cards';
import { PLAYER_NAMES, TERRAINS, panelAt } from '../engine/map';
import type { Panel } from '../engine/map';

const WIDTH = 660;
const HEIGHT = 448;
const LEFT = 24;
const TOP = 51;
const PANEL_WIDTH = 153;
const PANEL_HEIGHT = 112;
const RIGHT = LEFT + 4 * PANEL_WIDTH;
const BOTTOM = TOP + 3 * PANEL_HEIGHT;

const terrainPaths: Record<Suit, string> = {
  hearts: 'M3 32l-3-7m6 7 4-9m5 18-3-11m7 11 5-8m-3-10-3-6m7 8 5-8m2 19 2-10m0 10 7-5m-3-9 3-7m4 17 6-5m-15 13 4-5M7 16l-2-6m3 6 4-5',
  diamonds: 'M0 35 14 17l9 13m-14-6 5 2 4-3m0 14L34 8l19 29M29 17l6 4 4-4M3 41q11 0 23 1m10 0 18-1',
  clubs: 'M0 34l9-16 10 15-18 .5m8 1v6m5-10L25 9l12 22-23 .6m11-.3-.3 12M33 35l9-16 10 16-19 .3m9 .3v5',
  spades: 'M0 25c7-6 12 5 20 0s13-4 20 0 10 0 13-2M2 35c8-4 12 4 20 0s12-4 19 0 10-1 12-2M11 18l1-9m3 9 4-6m20 6-2-10m5 10 5-7',
};

const weather = {
  river: { label: 'River', path: 'M0 6c4-6 8 5 13 1s6-3 8-3M0 13c4-5 8 5 13 1s6-3 8-3' },
  fog: { label: 'Fog', path: 'M10 4v.3M3 12v.3m14-.3v.3' },
  frost: { label: 'Frost', path: 'M10 1v16M3 5l14 8M3 13l14-8M7 3l3 3 3-3m-6 12 3-3 3 3' },
  hearth: { label: 'Hearth', path: 'M1 9l9-7 9 7M4 7v10h12V7m-8 10v-5h4v5' },
} as const;

type Mark = keyof typeof weather;
const MARKS: readonly Mark[] = ['river', 'fog', 'frost', 'hearth'];

interface MapOptions {
  readonly name: 'table' | 'sample' | 'print';
  readonly panels?: readonly Panel[];
  readonly previous?: readonly Panel[];
  readonly contested?: PanelRank | null;
  readonly choices?: readonly PanelRank[];
}

function describePanel(panel: Panel): string {
  const owner = panel.owner ? `${PLAYER_NAMES[panel.owner]}${panel.home ? ' home' : ''}` : 'unclaimed';
  return [`Panel ${rankLabel(panel.rank)}`, TERRAINS[panel.terrain], owner, ...MARKS.filter((mark) => panel[mark]).map((mark) => weather[mark].label)].join(', ');
}

function terrainMark(suit: Suit, transform: string, change = ''): string {
  return `<g class="terrain-mark ${change}" transform="${transform}">
    <path class="pencil echo" d="${terrainPaths[suit]}" transform="translate(.7 .5)"/>
    <path class="pencil" pathLength="1" d="${terrainPaths[suit]}"/>
  </g>`;
}

function ownerMark(panel: Panel, change = ''): string {
  if (!panel.owner) return '';
  const initial = panel.owner === 'north' ? 'M-7 8l1-18L7 8l1-18' : 'M7-8c-6-5-15 1-11 6 2 3 12 1 11 7-1 6-9 8-15 4';
  return `<g class="owner-mark ${change}" transform="translate(117 30)">
    ${panel.home ? '<path class="pencil" pathLength="1" d="M1-20c-12-1-19 6-18 18 0 10 7 17 18 16 12-.1 18-9 16-19-1-8-7-13-16-14Z"/>' : ''}
    <path class="pencil" pathLength="1" d="${initial}"/>
  </g>`;
}

function weatherMark(mark: Mark, index: number, change = ''): string {
  return `<g class="weather-mark ${mark}-mark ${change}" transform="translate(${14 + index * 30} 86)">
    <path class="pencil" pathLength="1" d="${weather[mark].path}"/>
  </g>`;
}

function drawing(panel: Panel, previous: Panel | undefined): string {
  const transform = `translate(47 30) rotate(${panel.rank % 5 - 2} 27 25) scale(1.1)`;
  const groundChanged = Boolean(previous && previous.terrain !== panel.terrain);
  const ownerChanged = Boolean(previous && previous.owner !== panel.owner);
  return `
    ${groundChanged && previous ? terrainMark(previous.terrain, transform, 'erased') : ''}
    ${terrainMark(panel.terrain, transform, groundChanged ? 'sketched' : '')}
    ${ownerChanged && previous ? ownerMark(previous, 'erased') : ''}
    ${ownerMark(panel, ownerChanged ? 'sketched' : '')}
    ${MARKS.map((mark, index) => {
      if (panel[mark]) return weatherMark(mark, index, previous && !previous[mark] ? 'sketched' : '');
      return previous?.[mark] ? weatherMark(mark, index, 'erased') : '';
    }).join('')}`;
}

function folds(): string {
  const vertical = [1, 2, 3].map((col) => {
    const x = LEFT + col * PANEL_WIDTH;
    return `M${x} ${TOP}l.8 109-1.2 112 .9 115`;
  });
  const horizontal = [1, 2].map((row) => {
    const y = TOP + row * PANEL_HEIGHT;
    return `M${LEFT} ${y}l151 .7 155-1.1 155 1.2 151-.8`;
  });
  const path = [...vertical, ...horizontal].join(' ');
  return `<path class="crease-shadow" d="${path}" transform="translate(1.5 1.5)"/>
    <path class="crease" d="${path}"/>`;
}

export function renderMap({ name, panels, previous, contested, choices = [] }: MapOptions): string {
  const print = name === 'print';
  const label = print ? 'Blank folding map with twelve rank panels' : 'Folded map with twelve rank panels';
  return `<div class="map-sheet map-${name}">
    <svg class="map-svg" viewBox="0 0 ${WIDTH} ${HEIGHT}" role="img" aria-label="${label}">
      ${print ? '' : `<defs><filter id="grain-${name}" x="0" y="0" width="100%" height="100%">
        <feTurbulence baseFrequency=".68" numOctaves="3" type="fractalNoise" seed="19" stitchTiles="stitch"/>
      </filter></defs>`}
      <path class="map-paper" d="M11 12 648 9 652 438 11 441 8 303Z"/>
      ${print ? '' : `<rect class="paper-grain" x="12" y="13" width="636" height="424" filter="url(#grain-${name})"/>`}
      <text class="map-edge" x="330" y="37" text-anchor="middle">North’s edge</text>
      <text class="map-edge" x="330" y="418" text-anchor="middle">South’s edge</text>
      ${PANEL_RANKS.map((rank, index) => {
        const x = LEFT + (index % 4) * PANEL_WIDTH;
        const y = TOP + Math.floor(index / 4) * PANEL_HEIGHT;
        const panel = panels && panelAt(panels, rank);
        return `<g transform="translate(${x} ${y})">
          ${panel ? `<title>${describePanel(panel)}</title>` : ''}
          ${rank === contested ? '<path class="contested-wash" d="M2 1l149 .7.6 108.7L1.7 110Z"/>' : ''}
          <text class="map-rank" x="13" y="31">${rankLabel(rank)}</text>
          ${panel ? drawing(panel, previous && panelAt(previous, rank)) : ''}
        </g>`;
      }).join('')}
      <path class="grid-border" d="M${LEFT} ${TOP} ${RIGHT} ${TOP + 0.6} ${RIGHT - 0.7} ${BOTTOM} ${LEFT + 0.6} ${BOTTOM - 0.5}Z"/>
      ${folds()}
    </svg>
    ${name === 'table' && panels ? `<ul class="sr-only">${panels.map((panel) => `<li>${describePanel(panel)}${panel.rank === contested ? ', contested' : ''}</li>`).join('')}</ul>` : ''}
    ${choices.length && panels ? `<div class="map-choices" style="inset:${TOP / HEIGHT * 100}% ${(WIDTH - RIGHT) / WIDTH * 100}% ${(HEIGHT - BOTTOM) / HEIGHT * 100}% ${LEFT / WIDTH * 100}%">
      ${choices.map((rank) => `<button type="button" class="map-choice" data-panel="${rank}" data-focus="panel-${rank}"
        style="grid-column:${(rank - 2) % 4 + 1};grid-row:${Math.floor((rank - 2) / 4) + 1}"
        aria-label="Choose ${describePanel(panelAt(panels, rank))}"></button>`).join('')}
    </div>` : ''}
  </div>`;
}

export function renderLegend(includeWeather = true): string {
  return `<div class="map-legend" aria-label="Map legend">
    <div class="legend-row">${SUITS.map((suit) => `<span class="legend-entry"><span class="legend-suit" aria-hidden="true">${SUIT_MARKS[suit]}</span>
      <svg viewBox="-2 4 58 42" aria-hidden="true">${terrainMark(suit, '')}</svg>${TERRAINS[suit]}</span>`).join('')}</div>
    ${includeWeather ? `<div class="legend-row legend-weather">${MARKS.map((mark) => `<span class="legend-entry">
      <svg viewBox="-2 -1 26 20" aria-hidden="true"><path class="pencil ${mark}-mark" d="${weather[mark].path}"/></svg>${weather[mark].label}</span>`).join('')}</div>` : ''}
  </div>`;
}

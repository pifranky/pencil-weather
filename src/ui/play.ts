import { rankLabel } from '../engine/cards';
import { MAX_HANDS, activePlayer, handNumber, legalActions, visibleSky } from '../engine/game';
import type { GameState, HandRecord } from '../engine/game';
import { PLAYER_NAMES, PLAYERS, TERRAINS, panelAt, panelCount } from '../engine/map';
import type { Panel, Player } from '../engine/map';
import { HAND_NAMES } from '../engine/poker';
import { renderAlmanac, weatherName } from './almanac';
import { cardBack, cardFace, escapeHtml, logo } from './html';
import { renderLegend, renderMap } from './map';

export type Mode = 'solo' | 'hotseat';

interface PlayView {
  readonly state: GameState;
  readonly mode: Mode;
  readonly viewer: Player | null;
  readonly handoff: Player | null;
  readonly size: number;
  readonly previous?: readonly Panel[];
  readonly storageAvailable: boolean;
}

function seatName(player: Player, mode: Mode): string {
  return mode === 'solo' && player === 'south' ? 'The Cartographer' : PLAYER_NAMES[player];
}

export function turnText(state: GameState, mode: Mode): { title: string; detail: string } {
  const phase = state.phase;
  switch (phase.kind) {
    case 'home':
      return {
        title: 'Choose a home',
        detail: `${seatName(phase.player, mode)} chooses a panel on ${PLAYER_NAMES[phase.player]}’s edge.`,
      };
    case 'ready':
      return { title: 'The first harvest', detail: 'Both homes are marked. Harvest, ante, and deal the first hand.' };
    case 'open-sky':
      return { title: 'Open sky', detail: `${seatName(phase.player, mode)} chooses any panel outside the homes.` };
    case 'betting': {
      const ground = panelAt(state.panels, state.hand!.panel!);
      const panel = `Panel ${rankLabel(ground.rank)} is contested.`;
      const turn = `${seatName(phase.player, mode)} to act.`;
      return { title: phase.street, detail: `${panel} ${turn}` };
    }
    case 'weather':
      return phase.choice === 'flood'
        ? { title: 'The river floods', detail: `${seatName(phase.player, mode)} extends the River to a neighboring panel.` }
        : { title: 'A rainbow crosses', detail: `${seatName(phase.player, mode)} claims one more panel.` };
    case 'review': {
      const record = state.history[state.history.length - 1];
      return {
        title: record.scores ? 'Showdown' : 'The hand folds',
        detail: `The contest for panel ${rankLabel(record.ground.rank)} has ended.`,
      };
    }
    case 'finished': {
      const { winner, reason } = phase.outcome;
      const title = winner ? `${seatName(winner, mode)} wins the map` : 'The map is shared';
      const detail = reason === 'panels' ? 'Seven panels are held.'
        : reason === 'ante' ? 'The game ended at the ante.'
        : `The year is over. North holds ${panelCount(state.panels, 'north')} panels and South holds ${panelCount(state.panels, 'south')}.`;
      return { title, detail };
    }
  }
}

function renderSky(state: GameState): string {
  const sky = visibleSky(state);
  const street = state.phase.kind === 'betting' ? state.phase.street : '';
  return `<section class="sky-section" aria-labelledby="sky-title">
    <div class="line-heading"><h2 id="sky-title">Sky</h2><span class="handwritten">${street}</span></div>
    <div class="sky-cards">${Array.from({ length: 5 }, (_, index) => {
      const card = sky[index];
      if (card === undefined) return cardBack('empty');
      if (card === null) return cardBack(state.phase.kind === 'open-sky' ? 'covered' : 'fog');
      return cardFace(card);
    }).join('')}</div>
  </section>`;
}

function renderHands(view: PlayView, showdown: boolean): string {
  const { state, mode, viewer } = view;
  return `<div class="table-hands">${PLAYERS.map((player) => {
    const hand = state.hand?.pockets[player];
    const faceUp = showdown || viewer === player;
    const dealer = state.phase.kind !== 'home' && state.dealer === player;
    const active = activePlayer(state) === player;
    const count = panelCount(state.panels, player);
    const tokens = state.tokens[player];
    return `<section class="table-seat ${active ? 'seat-active' : ''}" aria-label="${PLAYER_NAMES[player]} hand">
      <div class="line-heading seat-heading"><h2>${PLAYER_NAMES[player]}</h2>${dealer ? '<span class="dealer-mark">Dealer</span>' : ''}</div>
      ${mode === 'solo' ? `<div class="seat-role">${player === 'south' ? 'The Cartographer' : 'You'}</div>` : ''}
      <div class="seat-cards">${hand ? hand.map((card) => faceUp ? cardFace(card) : cardBack('private')).join('') : cardBack('empty').repeat(2)}</div>
      <div class="seat-counts"><span><strong>${tokens}</strong> ${tokens === 1 ? 'token' : 'tokens'}</span>
        <span><strong>${count}</strong> ${count === 1 ? 'panel' : 'panels'}</span></div>
    </section>`;
  }).join('')}</div>`;
}

function resultTitle(record: HandRecord, mode: Mode): string {
  if (!record.winner) return 'The pot splits';
  return `${seatName(record.winner, mode)} wins${record.scores ? '' : ' by fold'}`;
}

function potResult(record: HandRecord): string {
  if (record.winner) return `${record.pot} tokens won`;
  const odd = record.pot % 2 === 1 ? ' · 1 carries over' : '';
  return `${Math.floor(record.pot / 2)} tokens each${odd}`;
}

function signed(points: number): string {
  if (points === 0) return '0';
  return points < 0 ? `−${Math.abs(points)}` : `+${points}`;
}

function renderShowdown(view: PlayView, record: HandRecord): string {
  const scores = record.scores;
  if (!scores) return renderHands(view, false);
  return `<section class="showdown" aria-labelledby="showdown-title">
    <div class="result-heading">
      <h2 id="showdown-title">${resultTitle(record, view.mode)}</h2>
      <p>${potResult(record)} <span aria-hidden="true">·</span> ${weatherName(record.weather)}</p>
    </div>
    ${renderHands(view, true)}
    <table class="score-table">
      <caption class="sr-only">Weather Score breakdown for panel ${rankLabel(record.ground.rank)}</caption>
      <thead><tr><th scope="col">Score</th><th scope="col">North</th><th scope="col">South</th></tr></thead>
      <tbody>
        <tr class="best-hands"><th scope="row">Best five</th>${PLAYERS.map((player) => `<td><div class="mini-cards">${scores[player].poker.best.map(cardFace).join('')}</div></td>`).join('')}</tr>
        <tr><th scope="row">Hand value</th>${PLAYERS.map((player) => `<td>${HAND_NAMES[scores[player].poker.category]} <strong>${scores[player].poker.category}</strong></td>`).join('')}</tr>
        <tr><th scope="row">Terrain <small>${TERRAINS[record.ground.terrain]}</small></th>${PLAYERS.map((player) => `<td>${signed(scores[player].landscape.terrain)}</td>`).join('')}</tr>
        ${(['river', 'hearth', 'frost'] as const).map((field) => `<tr><th scope="row">${field[0].toUpperCase() + field.slice(1)}</th>${PLAYERS.map((player) => `<td>${signed(scores[player].landscape[field])}</td>`).join('')}</tr>`).join('')}
        <tr class="score-total"><th scope="row">Weather Score</th><td>${scores.north.total}</td><td>${scores.south.total}</td></tr>
      </tbody>
    </table>
    ${record.ground.frost ? '<p class="score-note">Frost cancels the landscape points.</p>' : ''}
    ${scores.north.total === scores.south.total && record.winner ? '<p class="score-note">The poker hand breaks the tie.</p>' : ''}
  </section>`;
}

export function maxWager(state: GameState): number {
  return legalActions(state).reduce((max, action) => 'amount' in action ? Math.max(max, action.amount) : max, 0);
}

function renderControls(view: PlayView, interactive: boolean): string {
  const { state, mode, size } = view;
  const phase = state.phase;
  const pot = `<div class="pot"><span>Pot</span><strong>${state.pot}</strong> <span>${state.pot === 1 ? 'token' : 'tokens'}</span></div>`;
  if (phase.kind === 'ready' || phase.kind === 'review') {
    return `<div class="turn-controls">${pot}
      <button type="button" class="button primary" data-command="deal" data-focus="deal">Deal hand ${state.history.length + 1}</button>
    </div>`;
  }
  if (phase.kind !== 'betting') return `<div class="turn-controls">${pot}</div>`;

  const limit = maxWager(state);
  const wagerSize = Math.min(size, limit || 1);
  const facing = phase.toCall > 0;
  const frost = panelAt(state.panels, state.hand!.panel!).frost;
  const price = Math.min(phase.toCall, state.tokens[phase.player]);
  const disabled = interactive ? '' : 'disabled';
  const waiting = !interactive && mode === 'solo';
  const callCopy = price < phase.toCall ? `Call all-in ${price}` : `Call ${price}`;
  return `<section class="turn-controls betting" aria-label="Betting controls">
    ${pot}
    <div class="bet-actions">
      <button type="button" class="button" data-command="fold" data-focus="fold" ${facing ? disabled : 'disabled'}>Fold <kbd>F</kbd></button>
      <button type="button" class="button" data-command="check-call" data-focus="check-call" ${disabled}>${facing ? callCopy : 'Check'} <kbd>C</kbd></button>
      <button type="button" class="button primary" data-command="wager" data-focus="wager" ${limit ? disabled : 'disabled'}>${facing ? 'Raise' : 'Bet'} ${wagerSize} <kbd>B</kbd></button>
    </div>
    <div class="bet-tools">
      <div class="wager-stepper" role="group" aria-label="Wager size">
        <button type="button" data-command="smaller" data-focus="smaller" aria-label="Decrease wager" ${interactive && wagerSize > 1 ? '' : 'disabled'}>←</button>
        <output aria-label="Wager size">${limit ? wagerSize : '–'}</output>
        <button type="button" data-command="larger" data-focus="larger" aria-label="Increase wager" ${interactive && wagerSize < limit ? '' : 'disabled'}>→</button>
      </div>
      <span class="quiet">${waiting ? 'The Cartographer is thinking.' : frost ? 'Frost caps bets at 1.' : phase.raises === 2 ? 'Both raises have been used.' : 'Wager size'}</span>
    </div>
  </section>`;
}

export function renderPlay(view: PlayView): string {
  const { state, mode, viewer, handoff, previous, storageAvailable } = view;
  const actor = activePlayer(state);
  const interactive = actor !== null && actor === viewer && !handoff;
  const choices = interactive ? legalActions(state).filter((action) => 'panel' in action).map((action) => action.panel) : [];
  const { title, detail } = turnText(state, mode);
  const resolved = ['review', 'weather', 'finished'].includes(state.phase.kind);
  const currentRecord = resolved ? state.history.at(-1) : undefined;
  return `<main id="content" class="play-page" tabindex="-1" ${handoff ? 'inert' : ''}>
    <header class="play-heading">
      <div><h1 id="turn-title" tabindex="-1">${title}</h1><p>${detail}</p></div>
      <div class="hand-count"><span>Hand</span> <strong>${handNumber(state) || '–'}</strong><span> / ${MAX_HANDS}</span></div>
    </header>
    <div class="play-layout">
      <section class="map-column" aria-label="Game map">
        ${renderMap({ name: 'table', panels: state.panels, previous, contested: state.hand?.panel, choices })}
        ${renderLegend()}
        <div class="map-footer"><span>${mode === 'solo' ? 'vs The Cartographer' : 'Pass &amp; Play'}</span>
          <span class="seed">Seed <code>${escapeHtml(state.seed)}</code></span></div>
        ${storageAvailable ? '' : '<p class="quiet">Local storage is unavailable. This game can be played in this tab.</p>'}
      </section>
      <div class="table-column">
        ${renderSky(state)}
        ${currentRecord?.scores ? renderShowdown(view, currentRecord) : renderHands(view, false)}
        ${currentRecord && !currentRecord.scores ? `<div class="result-heading fold-result"><h2>${resultTitle(currentRecord, mode)}</h2>
          <p>${potResult(currentRecord)} <span aria-hidden="true">·</span> ${weatherName(currentRecord.weather)}</p></div>` : ''}
        ${renderControls(view, interactive)}
      </div>
      ${renderAlmanac(state.seed, state.history)}
    </div>
  </main>`;
}

export function renderHandoff(player: Player): string {
  const name = PLAYER_NAMES[player];
  return `<div class="handoff" role="dialog" aria-modal="true" aria-labelledby="handoff-title">
    <div class="handoff-note">${logo()}
      <h2 id="handoff-title">Hand the map to ${name}</h2>
      <p>Continue when only ${name} can see the screen.</p>
      <button type="button" class="button primary" data-command="handoff" data-focus="handoff">I’m ${name}</button>
    </div>
  </div>`;
}

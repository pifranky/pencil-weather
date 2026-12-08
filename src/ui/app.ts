import { chooseAction } from '../ai/cartographer';
import { activePlayer, apply, createGame, legalActions } from '../engine/game';
import type { Action, GameState } from '../engine/game';
import type { Panel, Player } from '../engine/map';
import { logo } from './html';
import { renderPrint, renderRules, renderTitle } from './pages';
import { maxWager, renderHandoff, renderPlay, turnText } from './play';
import type { Mode } from './play';

type Route = 'title' | 'play' | 'rules' | 'print';

interface SavedGame {
  readonly version: 1;
  readonly mode: Mode;
  readonly state: GameState;
}

const SAVE_KEY = 'pencil-weather.save';

function routeFor(hash: string): Route {
  switch (hash) {
    case '#/play': return 'play';
    case '#/rules': return 'rules';
    case '#/print': return 'print';
    default: return 'title';
  }
}

function readSave(): SavedGame | null {
  const raw = localStorage.getItem(SAVE_KEY);
  if (raw === null) return null;
  const saved = JSON.parse(raw) as Partial<SavedGame> | null;
  const state = saved?.state;
  if (saved?.version !== 1 || (saved.mode !== 'solo' && saved.mode !== 'hotseat') || !state) return null;
  if (typeof state.seed !== 'string' || typeof state.randomState !== 'number' || !state.tokens || !state.phase
    || !Array.isArray(state.deck) || !Array.isArray(state.panels) || state.panels.length !== 12
    || !Array.isArray(state.history)) return null;
  return saved as SavedGame;
}

function randomSeed(): string {
  return crypto.getRandomValues(new Uint32Array(1))[0].toString(36).padStart(7, '0');
}

function navigation(route: Route, resume: boolean, covered: boolean): string {
  return `<header class="masthead" ${covered ? 'inert' : ''}>
    <a class="brand" href="#/" aria-label="Pencil Weather home">${logo()}<span>Pencil Weather</span></a>
    <nav aria-label="Main navigation">
      ${resume && (route === 'rules' || route === 'print') ? '<a href="#/play">Play</a>' : ''}
      <a href="#/rules" ${route === 'rules' ? 'aria-current="page"' : ''}>Rules</a>
      <a href="#/print" ${route === 'print' ? 'aria-current="page"' : ''}>Print &amp; Play</a>
      ${route === 'play' && resume ? '<a class="new-game" href="#/">New game</a>' : ''}
    </nav>
  </header>`;
}

export function mountApp(root: HTMLElement): void {
  const requestedSeed = new URLSearchParams(location.search).get('seed') || null;
  const live = document.createElement('div');
  live.className = 'sr-only';
  live.setAttribute('role', 'status');
  root.after(live);

  let game: SavedGame | null = null;
  let storageAvailable = true;
  try {
    const saved = readSave();
    if (saved && (requestedSeed === null || saved.state.seed === requestedSeed)) game = saved;
  } catch {
    // An invalid save can be replaced. Storage access is checked when writing.
  }

  let viewer: Player | null = null;
  let size = 1;
  let timer: number | undefined;
  let route = routeFor(location.hash);

  function save(): void {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(game));
      storageAvailable = true;
    } catch {
      storageAvailable = false;
    }
  }

  function canAct(): boolean {
    if (route !== 'play' || !game) return false;
    const actor = activePlayer(game.state);
    return actor !== null && actor === (game.mode === 'solo' ? 'north' : viewer);
  }

  function dispatch(action: Action): void {
    if (!game) return;
    const previous = game.state.panels;
    game = { ...game, state: apply(game.state, action) };
    if (activePlayer(game.state) === null) viewer = null;
    save();
    render(previous);
  }

  function render(previous?: readonly Panel[], focusPage = false): void {
    window.clearTimeout(timer);
    const lastFocus = document.activeElement instanceof HTMLElement ? document.activeElement.dataset.focus : undefined;
    const showingGame = route === 'play' && game;
    let body: string;
    let handoff: Player | null = null;
    if (showingGame) {
      const { state, mode } = showingGame;
      const actor = activePlayer(state);
      if (mode === 'hotseat' && actor !== viewer) handoff = actor;
      body = renderPlay({ state, mode, viewer: mode === 'solo' ? 'north' : handoff ? null : viewer, handoff, size, previous, storageAvailable });
      const { title, detail } = turnText(state, mode);
      live.textContent = handoff ? '' : `${title}. ${detail}`;
      if (mode === 'solo' && actor === 'south') {
        timer = window.setTimeout(() => dispatch(chooseAction(state)), 120);
      }
    } else {
      if (route === 'rules') body = renderRules();
      else if (route === 'print') body = renderPrint();
      else body = renderTitle(Boolean(game), requestedSeed);
      live.textContent = '';
    }
    document.title = route === 'rules' ? 'Rules | Pencil Weather' : route === 'print' ? 'Print & Play | Pencil Weather' : 'Pencil Weather';
    document.body.classList.toggle('has-handoff', Boolean(handoff));
    root.innerHTML = navigation(route, Boolean(game), Boolean(handoff)) + body + (handoff ? renderHandoff(handoff) : '');

    const focus = handoff ? '[data-focus="handoff"]' : lastFocus ? `[data-focus="${lastFocus}"]:not(:disabled)` : '';
    const target = focus ? root.querySelector<HTMLElement>(focus) : null;
    if (target) target.focus({ preventScroll: true });
    else if (showingGame && (lastFocus || focusPage)) root.querySelector<HTMLElement>('#turn-title')?.focus({ preventScroll: true });
    else if (focusPage) root.querySelector<HTMLElement>('#content')?.focus({ preventScroll: true });
  }

  function start(mode: Mode): void {
    game = { version: 1, mode, state: createGame(requestedSeed ?? randomSeed()) };
    viewer = null;
    size = 1;
    save();
    if (location.hash !== '#/play') location.hash = '#/play';
    else render(undefined, true);
  }

  function doBetCommand(command: string): void {
    if (!game || !canAct() || game.state.phase.kind !== 'betting') return;
    const actions = legalActions(game.state);
    const limit = maxWager(game.state);
    if (command === 'larger' || command === 'smaller') {
      if (limit === 0) return;
      const next = Math.min(limit, Math.max(1, Math.min(size, limit) + (command === 'larger' ? 1 : -1)));
      if (next !== size) {
        size = next;
        render();
      }
      return;
    }
    const action = actions.find((action) => {
      if (command === 'check-call') return action.type === 'call' || action.type === 'check';
      if (command === 'wager') return 'amount' in action && action.amount === Math.min(size, limit);
      return action.type === command;
    });
    if (action) dispatch(action);
  }

  root.addEventListener('click', (event) => {
    if (!(event.target instanceof Element)) return;
    const button = event.target.closest<HTMLButtonElement>('button');
    if (!button || button.disabled) return;
    const { mode, command, panel } = button.dataset;
    if (mode === 'solo' || mode === 'hotseat') {
      start(mode);
      return;
    }
    if (command === 'print') {
      window.print();
      return;
    }
    if (!game || route !== 'play') return;
    if (command === 'handoff' && game.mode === 'hotseat') {
      viewer = activePlayer(game.state);
      render(undefined, true);
    } else if (command === 'deal') {
      const deal = legalActions(game.state).find((action) => action.type === 'deal');
      if (deal) dispatch(deal);
    } else if (panel && canAct()) {
      const move = legalActions(game.state).find((action) => 'panel' in action && action.panel === Number(panel));
      if (move) dispatch(move);
    } else if (command) {
      doBetCommand(command);
    }
  });

  const shortcuts: Partial<Record<string, string>> = { f: 'fold', c: 'check-call', b: 'wager', arrowleft: 'smaller', arrowright: 'larger' };
  window.addEventListener('keydown', (event) => {
    if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey || event.isComposing) return;
    if (event.target instanceof HTMLElement && event.target.closest('input, textarea, select, [contenteditable="true"]')) return;
    if (!canAct() || game?.state.phase.kind !== 'betting') return;
    const command = shortcuts[event.key.toLowerCase()];
    if (command) {
      event.preventDefault();
      doBetCommand(command);
    }
  });

  window.addEventListener('hashchange', () => {
    route = routeFor(location.hash);
    viewer = null;
    window.scrollTo(0, 0);
    render(undefined, true);
  });
  render();
}

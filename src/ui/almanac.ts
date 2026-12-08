import { rankLabel } from '../engine/cards';
import type { HandRecord } from '../engine/game';
import { PLAYER_NAMES } from '../engine/map';
import { hashSeed } from '../engine/random';
import type { WeatherEvent } from '../engine/weather';

const eventNames: Record<WeatherEvent['kind'], string> = {
  fog: 'Fog', river: 'River', flood: 'River flood', wind: 'Wind', frost: 'Frost',
  hearth: 'Hearth', uplift: 'Uplift', rainbow: 'Rainbow', clear: 'Clear skies', split: 'Split pot',
};

const dispatches = {
  fog: ['The cards stayed down. Fog gathered along the fold.', 'A low mist crept in after the fold.', 'By the time the pot moved, the valley was mist.'],
  river: ['A thin river took the lower ground.', 'Water found its way through the paper.', 'A new river ran where the pencil paused.'],
  flood: ['Water crossed the fold into panel {target}.', 'The river reached panel {target} before dawn.', 'The bank gave way toward panel {target}.'],
  bank: ['The river pressed against the fold.', 'The water rose to the edge of its banks.', 'Water gathered in the bends.'],
  wind: ['Wind scoured this panel and the ground beside it.', 'A hard wind passed over the nearby folds.', 'The wind swept the valley clean.'],
  frost: ['Frost caught at the edges of the panel.', 'The ground froze in the space between two breaths.', 'A thin crust of frost settled over the ground.'],
  hearth: ['A hearth was marked where the ground held.', 'A small fire took hold after dark.', 'There was light at the edge of the fold.'],
  uplift: ['The ground rose into hills.', 'The land buckled into a new ridge.', 'A line of hills broke the old ground.'],
  rainbow: ['A pale bow reached as far as panel {target}.', 'The light found a second landing on panel {target}.', 'The rainbow fell across the fold at panel {target}.'],
  bow: ['A pale bow held above the panel.', 'A band of light crossed the sky.', 'A rainbow lingered over the map.'],
  clear: ['The sky stayed clear over the paper.', 'The ground changed hands under a still sky.', 'The clouds passed and left the paper dry.'],
  split: ['The pot divided under a quiet sky.', 'Both hands held. The panel stayed where it was.', 'Each side took a share beneath the same sky.'],
} as const;

export function weatherName(event: WeatherEvent): string {
  const name = eventNames[event.kind];
  return 'target' in event && event.target !== null ? `${name} reaches panel ${rankLabel(event.target)}` : name;
}

function line(seed: string, record: HandRecord): string {
  const event = record.weather;
  let kind: keyof typeof dispatches = event.kind;
  if (event.kind === 'flood' && event.target === null) kind = 'bank';
  if (event.kind === 'rainbow' && event.target === null) kind = 'bow';
  const choices = dispatches[kind];
  const index = hashSeed(`${seed}/${record.number}/${kind}`) % choices.length;
  const target = 'target' in event && event.target !== null ? rankLabel(event.target) : '';
  return `Panel ${rankLabel(record.ground.rank)}. ${choices[index].replace('{target}', target)}`;
}

export function renderAlmanac(seed: string, history: readonly HandRecord[]): string {
  return `<section class="almanac" aria-labelledby="almanac-title">
    <h2 id="almanac-title">Almanac</h2>
    ${history.length ? `<ol reversed start="${history.length}" class="almanac-list">
      ${[...history].reverse().map((record) => `<li value="${record.number}">
        <div class="almanac-note"><span>${record.winner ? `${PLAYER_NAMES[record.winner]} wins` : 'Split pot'}</span>
          <span>${weatherName(record.weather)}</span></div><p>${line(seed, record)}</p>
      </li>`).join('')}
    </ol>` : '<p class="quiet">The first entry will appear after a hand is played.</p>'}
  </section>`;
}

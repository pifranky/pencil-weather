import rules from '../../RULES.md?raw';
import { createGame } from '../engine/game';
import { escapeHtml } from './html';
import { renderLegend, renderMap } from './map';

const samplePanels = createGame('first-edition').panels.map((panel) => {
  switch (panel.rank) {
    case 3: return { ...panel, owner: 'north', home: true } as const;
    case 5: return { ...panel, owner: 'north', hearth: true } as const;
    case 7: return { ...panel, owner: 'south', fog: true } as const;
    case 8: return { ...panel, terrain: 'spades', river: true, owner: 'north' } as const;
    case 10: return { ...panel, frost: true } as const;
    case 12: return { ...panel, owner: 'south', home: true } as const;
    default: return panel;
  }
});

export function renderTitle(hasSave: boolean, seed: string | null): string {
  return `<main id="content" class="title-page" tabindex="-1">
    <div class="title-copy">
      <h1>Pencil<br/> Weather</h1>
      <p class="tagline">The deck tells the landscape, and the landscape wins the hand.</p>
      <p class="title-description">A two-player card game on a folded map. Win ground, follow the weather, and leave a year of marks in pencil.</p>
      <div class="game-modes" aria-label="Game modes">
        ${hasSave ? '<a class="button primary resume" href="#/play">Resume game</a>' : ''}
        <div class="new-modes">
          <button type="button" class="button ${hasSave ? '' : 'primary'}" data-mode="solo">vs The Cartographer</button>
          <button type="button" class="button" data-mode="hotseat">Pass &amp; Play</button>
        </div>
      </div>
      ${hasSave ? '<p class="quiet mode-note">Starting a new game replaces the saved map.</p>' : ''}
      ${seed === null ? '' : `<p class="quiet mode-note seed">Seed <code>${escapeHtml(seed)}</code></p>`}
      <a class="shipped-badge" href="https://www.wildpi.com/shipped/pencil-weather?ref=badge" target="_blank" rel="noopener"><img src="https://www.wildpi.com/badge/pencil-weather.svg" alt="Shipped on WildPi" width="250" height="54" /></a>
    </div>
    <figure class="title-map" aria-label="Illustrated Pencil Weather map">
      ${renderMap({ name: 'sample', panels: samplePanels, contested: 7 })}
    </figure>
  </main>`;
}

function inline(text: string): string {
  return text.split(/(`[^`]+`)/).map((part) => {
    if (part.startsWith('`') && part.endsWith('`')) return `<code>${escapeHtml(part.slice(1, -1))}</code>`;
    return escapeHtml(part).replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>').replace(/\*([^*]+)\*/g, '<em>$1</em>');
  }).join('');
}

function cells(line: string, tag: 'td' | 'th'): string {
  return line.trim().slice(1, -1).split('|').map((value) => `<${tag}>${inline(value.trim())}</${tag}>`).join('');
}

function markdown(source: string): string {
  const lines = source.trim().split(/\r?\n/);
  const parts: string[] = [];
  const listPattern = /^(?:- |\d+\. )/;
  const blockStart = /^(?:#{1,6} |---$|```|> |\||- |\d+\. )/;
  let index = 0;
  while (index < lines.length) {
    const line = lines[index];
    index += 1;
    if (!line.trim()) continue;

    const heading = /^(#{1,6}) (.+)$/.exec(line);
    if (heading) {
      const level = heading[1].length;
      parts.push(`<h${level}>${inline(heading[2])}</h${level}>`);
    } else if (line === '---') {
      parts.push('<hr/>');
    } else if (line.startsWith('```')) {
      const code: string[] = [];
      while (index < lines.length && !lines[index].startsWith('```')) code.push(lines[index++]);
      index += 1;
      parts.push(`<pre><code>${escapeHtml(code.join('\n'))}</code></pre>`);
    } else if (line.startsWith('|') && /^\|\s*:?-/.test(lines[index] ?? '')) {
      index += 1;
      const rows: string[] = [];
      while (index < lines.length && lines[index].startsWith('|')) rows.push(`<tr>${cells(lines[index++], 'td')}</tr>`);
      parts.push(`<div class="rules-table"><table><thead><tr>${cells(line, 'th')}</tr></thead><tbody>${rows.join('')}</tbody></table></div>`);
    } else if (listPattern.test(line)) {
      const prefix = line.startsWith('- ') ? /^- / : /^\d+\. /;
      const tag = line.startsWith('- ') ? 'ul' : 'ol';
      const items = [line.replace(prefix, '')];
      while (index < lines.length && prefix.test(lines[index])) items.push(lines[index++].replace(prefix, ''));
      parts.push(`<${tag}>${items.map((item) => `<li>${inline(item)}</li>`).join('')}</${tag}>`);
    } else if (line.startsWith('> ')) {
      const quote = [line.slice(2)];
      while (index < lines.length && lines[index].startsWith('> ')) quote.push(lines[index++].slice(2));
      parts.push(`<blockquote><p>${inline(quote.join(' '))}</p></blockquote>`);
    } else {
      const paragraph = [line];
      while (index < lines.length && lines[index].trim() && !blockStart.test(lines[index])) paragraph.push(lines[index++]);
      parts.push(`<p>${paragraph.map(inline).join('<br/>')}</p>`);
    }
  }
  return parts.join('\n');
}

export function renderRules(): string {
  return `<main id="content" class="rules-page" tabindex="-1"><article>${markdown(rules)}</article></main>`;
}

export function renderPrint(): string {
  return `<main id="content" class="print-page" tabindex="-1">
    <header class="print-toolbar"><div><h1>Print &amp; Play</h1><p>Two landscape pages for A4 or Letter paper.</p></div>
      <button type="button" class="button primary" data-command="print" data-focus="print">Print sheets</button></header>
    <section class="print-map-page">
      <header class="print-heading"><h2>Pencil Weather</h2><p>Fold on the dotted lines.</p></header>
      ${renderMap({ name: 'print' })}
      ${renderLegend(false)}
    </section>
    <section class="print-reference">
      <header class="print-heading"><h2>Pencil Weather</h2><p>Table reference</p></header>
      <div class="reference-grid">
        <div>
          <h3>Draw the land</h3>
          <p>Deal a standard deck card onto each panel from 2 to K. Its suit sets the terrain. Redeal if a suit appears more than five times. Gather and shuffle the cards. North chooses a home on 2–5, then South on 10–K. Circle homes and start with 10 tokens each. Homes stay owned.</p>
          <h3>Harvest and deal</h3>
          <ol>
            <li>Take 1 token plus 1 per owned River, up to 3 total. Ante 1 each.</li>
            <li>Deal two private cards each and three shared sky cards. The first sky rank picks the contested panel. On Ace or a home, the player with fewer panels picks any non-home. Ties go to the non-dealer. Cover the third card if the panel has Fog.</li>
            <li>Bet at the Forecast, at Noon with the fourth sky card, and at Dusk with the fifth. Non-dealer first each time.</li>
          </ol>
          <h3>Betting</h3>
          <p>Check or bet 1–3. Facing a bet, fold, call, or add a raise of 1–3 after the call. Two raises per round. Two checks or a call end a round. A short call is all-in. Refund any excess. Frost allows a bet of 1 and bars raises. Alternate dealers each hand.</p>
          <h3>Win the map</h3>
          <p>Win at 7 panels or when your opponent cannot ante. After 13 hands compare panels, then tokens. A final tie shares the map.</p>
        </div>
        <div>
          <h3>Weather Score</h3>
          <p>Reveal the hands and the covered sky. Score the best five cards from your hand and the sky. Add 1 per private card matching terrain, 1 per private ♠ on a River, and 1 if you own the contested Hearth. Frost cancels all three bonuses.</p>
          <p>Compare Weather Score, then poker rank and kickers. An exact tie splits the pot and leaves the odd token for the next hand. The winner takes the pot and claims the panel.</p>
          <table class="reference-weather">
            <thead><tr><th>Winning hand</th><th>Value</th><th>Weather</th></tr></thead>
            <tbody>
              <tr><td>Fold</td><td>–</td><td>Fog. Cover the third sky card next time.</td></tr>
              <tr><td>High card, pair, two pair</td><td>0–2</td><td>Clear skies.</td></tr>
              <tr><td>Three of a kind</td><td>3</td><td>Frost. Freeze bonuses and cap bets next time.</td></tr>
              <tr><td>Straight</td><td>4</td><td>Wind erases Fog and Frost here and on edge neighbors.</td></tr>
              <tr><td>Flush</td><td>5</td><td>River. If there is one here, extend it to an edge neighbor without one.</td></tr>
              <tr><td>Full house</td><td>6</td><td>Hearth. The current owner gets a bonus here.</td></tr>
              <tr><td>Four of a kind</td><td>7</td><td>Uplift turns this terrain to Hills and erases its River.</td></tr>
              <tr><td>Straight flush</td><td>8</td><td>Rainbow. Claim one more non-home panel.</td></tr>
            </tbody>
          </table>
          <p>Erase spent Fog and Frost after their next contest. A split draws no new marks.</p>
        </div>
      </div>
    </section>
  </main>`;
}

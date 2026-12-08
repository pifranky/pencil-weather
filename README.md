# Pencil Weather

*The deck tells the landscape, and the landscape wins the hand.*

Pencil Weather is a two-player card game played on a map folded into twelve panels. Bet territory tokens on a hand of hold’em, score your private cards against the contested ground, and pencil in the weather left by the winning hand. Play solo against The Cartographer, pass the screen between two players, or print the map and play with a physical deck.

Play online: **https://pencil-weather.pages.dev**

<a href="https://www.wildpi.com/shipped/pencil-weather?ref=badge" target="_blank"><img src="https://www.wildpi.com/badge/pencil-weather.svg" alt="Shipped on WildPi" width="250" height="54" /></a>

![A showdown in hand 7: a full house ties a flush plus forest terrain on Weather Score, wins on poker rank, and builds a hearth on panel Q.](docs/shipped-showdown.jpg)

## How to play

1. Choose a home at your edge of the map. At the start of each hand, harvest tokens and ante one.
2. The first card in the sky names the contested panel. Ace or a home opens the sky for a player to choose the panel. Bet at the Forecast, Noon, and Dusk as the sky fills in.
3. At showdown, add terrain and weather bonuses to the value of your best five-card poker hand. The winner claims the panel and draws the weather. A fold leaves Fog.
4. Hold seven panels to win immediately. After thirteen hands, compare panels, then tokens.

See the [full rules](RULES.md). In the browser, use `F` to fold, `C` to check or call, `B` to bet or raise, and `←` or `→` to set the wager. Games save in the current browser. Set `?seed=your-seed` before the hash to reproduce a deal sequence.

## Development

Use Node 24 and npm.

```sh
npm install
npm run dev
```

```sh
npm run typecheck
npm test
npm run build
```

The build writes `dist/` for a static host. The hosted copy is a Cloudflare Pages project; `npm run deploy` builds and uploads `dist/` with Wrangler (`wrangler login` first, and change `--project-name` to publish your own). The game, rules, and print sheets run in the browser with bundled fonts and no runtime network services; the only outside request is the WildPi badge image on the title page.

## Project structure

- `src/engine/` contains the deterministic reducer, the shuffled deck, poker ranking, and the map and weather rules.
- `src/ai/` contains The Cartographer’s card sampling and decisions.
- `src/ui/` contains the interface, pencil drawings, routes, and print layout.
- `public/` contains the favicon and font licenses.

## License

The game is [MIT licensed](LICENSE). [Caveat](public/licenses/Caveat.txt) uses the SIL Open Font License 1.1 and [Caladea](public/licenses/Caladea.txt) uses Apache 2.0.

## 中文

《铅笔天气》是一款在十二格折纸地图上进行的双人卡牌游戏。每局争夺一块地盘，手牌可凭地形和天气加分。赢家占领地盘，并在地图上留下天气记号。可与电脑对战、两人轮流使用同一屏幕，或打印地图后用实体扑克牌游玩。规则见 [RULES.md](RULES.md)。

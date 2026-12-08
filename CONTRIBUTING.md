# Contributing

Use Node 24 and run `npm ci` to install dependencies. Before opening a pull request, run `npm run typecheck`, `npm test`, and `npm run build`.

Keep game logic in `src/engine/`, where it can run without the browser. Use a reproducible seed and the smallest move sequence you can find when reporting a game bug. For a rules question, cite the relevant passage in [RULES.md](RULES.md) and describe the position and expected outcome.

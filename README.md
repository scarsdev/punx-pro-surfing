# Breakwater — surf game prototype

Three.js + TypeScript + Vite. Run `npm install`, then `npm run dev`, and open
http://127.0.0.1:5173/?surfer=authored&graphics=5&look=r186&water=5&break=snapper

## Development gate

| Command | What it does |
| --- | --- |
| `npm run check` | Full-project typecheck (app, tests, scripts), the whole test suite, and the production build. Run before every commit. |
| `npm run smoke` | Boots Vite and loads the game and main entry pages in headless Chrome. Fails on page errors or a stalled game loop. Run after changes to `main.ts`, rendering or UI. |
| `npm test` | Test suite only (~2,000 tests). Tests marked `todo` are open design decisions; see `KNOWN_ISSUES.md`. |
| `node --import tsx bench/wave-frame.bench.ts 2 jbay column` | Per-frame wave rebuild timing; also used for byte-for-byte equivalence checks. |

Work in git, one commit per task (see `AGENTS.md`).

## Where things are documented
- `AGENTS.md`: rules for coding agents working in this repo.
- `KNOWN_ISSUES.md`: gameplay and tuning questions waiting on a decision.
- `docs/ARCHITECTURE-PLAN.md`: frame-budget numbers, the GPU water path, the `main.ts` split order and the experiments to keep or remove.
- `PLACEHOLDER_ASSETS.md`: music, likeness and photo assets to clear before any public build.
- The `*.md` files in the root are design and study notes from individual passes.

# Browser evaluation and original example

The default module comes from `master:static/index.html` (duplicate detection and statistics), with an `analyze` adapter for fixed acceptance cases. The planner is directed toward implementation/optimization, supplemental tests and documentation rather than a generic analysis-only detour. The existing planner budgets, artifact validation and bounded repair loop remain in force.

`frontend/src/lib/evaluate.ts` handles evaluation requests. It creates an iframe with only `sandbox="allow-scripts"`, so its origin is opaque. A dedicated MessageChannel communicates with the frame; arbitrary window messages are not accepted as results. The frame owns a disposable worker. Pyodide 0.28.3 runtime assets are copied from the pinned npm dependency during both build and development startup. No runtime CDN is required.

Execution CSP permits only static runtime resources and the worker bootstrap. API origin checks reject the sandbox’s null origin. Runtime asset CORS is public without credentials. The parent controls initialization and execution timeouts and removes the entire execution frame after every attempt. The application server never executes candidate Python. Browser reports remain explicitly untrusted, since candidate code or a modified client can fabricate browser-side evidence.

The eight checks cover duplicates, unique values, empty input, negatives and summary statistics. Supplemental agent-generated test artifacts are displayed but are not substitutes for the fixed suite. These checks establish behavior, not asymptotic performance. Source editing remains limited to curated examples.

Validation: `npm run check`, `npm run build`, and `node scripts/smoke-evaluation.mjs` from `frontend/` against the local server on port 8765. The browser smoke uses no model calls: the original raises ZeroDivisionError in the empty statistics case; a candidate with the empty-input guard passes all eight cases. A rendered screenshot is saved under `docs/screenshots/refactoring.png`.

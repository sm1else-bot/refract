# REFRACT

[Open Refract](https://projects.jessenth.com/refract/) · [Execution Lab](https://projects.jessenth.com/refract/lab/)

Ten recorded code-refactoring runs across Python, JavaScript, TypeScript, SQL and Lua. Pick a program, replay its specialist pipeline, inspect each revision and view the executed acceptance checks.

[Browse all recordings and source](archives/README.md) · [Download the archive](archives/refract-recordings.zip)

## Programs

| Language | Programs |
|---|---|
| Python | Invoice reconciliation; weighted delivery routing |
| JavaScript | Calendar availability; LRU cache |
| TypeScript | Build dependency ordering; shopping basket pricing |
| SQL | Warehouse inventory; cumulative daily revenue |
| Lua | Command-line tokenization; island flood fill |

The pipeline follows the original Refract sequence: Lead Programmer → Syntax Fixer → Performance Optimizer → Test Generator → Docstring Writer. Formatting, optimization and documentation each produce a separate source revision; generated cases execute with the fixed acceptance suite. Blue, orange and pink source annotations retain each surviving line’s author across later passes. Generated tests open in a green test view.

The collection contains real Codestral runs through Lava, complete event traces, original source, every code revision, all artifacts and acceptance results. Recordings play without inference calls or API keys. The source repository is linked in both application views.

## Run locally

Python 3.13 and Node.js 22:

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe scripts/build.py
.\.venv\Scripts\python.exe scripts/serve.py
```

Open http://127.0.0.1:8000. `PORT` overrides the local port. FastAPI serves the frontend, API, SSE and execution runtime assets. Docker is not used.

For frontend development, run `npm run dev` in `frontend/` alongside the backend on port 8000. Vite proxies API and execution resources.

## Archive workflow

`ARCHIVE_MODE=true` is the default. The application exposes recordings and blocks paid-run creation. Playback requires no secrets.

The repository-owned capture tools use the configured Lava-compatible credentials in an ignored `.env`. `scripts/prepare_archive.py` writes the ten inputs, `scripts/capture_archive.py` captures real engine runs and executes acceptance cases in the isolated browser runtimes, and `scripts/package_archive.py` writes the index, checksums and ZIP. Existing captures are reused. Budgets and the bounded repair loop apply to every capture.

## Implementation

Svelte, TypeScript, Monaco and FastAPI. The execution context uses an opaque-origin iframe and disposable workers: Pyodide for Python, native JavaScript, the TypeScript compiler, SQLite WASM for SQL and Fengari for Lua. Runtime files are bundled locally. Generated code executes in the browser.

The original prototype remains on `master` at `64f243f79da055990e1bf494ce1b18edbecf0aa2`. The application and archive live on `main`.

## GitHub Pages

The `main` branch publishes the recording viewer through `.github/workflows/pages.yml`. Both the primary view and `/lab/` are built from the same Svelte application and share the same recordings and session state. A physical `lab/index.html` supports direct links and refreshes.

`npm run build:pages` in `frontend/` writes `frontend/pages-dist/`, exporting the ten recordings, experiment metadata and public configuration as static JSON. `VITE_SITE_BASE` defaults to `/refract/`; the workflow derives it from Pages configuration. No backend, model calls or API secrets are needed for playback. The regular FastAPI development build remains separate in `frontend/dist/`.

For a local Pages preview, build it and run `python scripts/preview_pages.py`, then open `http://127.0.0.1:8766/refract/`. `node scripts/smoke-pages.mjs` from `frontend/` checks playback and direct Lab routing; `PAGES_URL` selects the deployed URL instead.

UI copy, controls and the full ten-program verification workflow are documented in [docs/ui-cleanup.md](docs/ui-cleanup.md). The latest local audit is saved in [docs/ui-cleanup-verification.json](docs/ui-cleanup-verification.json).

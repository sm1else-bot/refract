# REFRACT 2.0

An educational multi-agent code experiment, with a source editor and specialist pipeline at `/` and an advanced Execution Lab at `/lab`.

Both interfaces share one execution engine, event history, source lineage, replay controller and SSE connection. The original prototype is preserved on `master` at `64f243f79da055990e1bf494ce1b18edbecf0aa2`.

## Run locally

Requires Python 3.13 and Node.js 22. No Docker is required. Stop Vite before a clean build on Windows so npm can replace native bindings.

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe scripts/build.py
.\.venv\Scripts\python.exe scripts/serve.py
```

Open `http://127.0.0.1:8000`. `PORT` and `HOST` can override the local address. The application serves its compiled frontend, API, worker assets and SSE from one FastAPI process.

For independent development:

```powershell
.\.venv\Scripts\python.exe -m uvicorn app.main:app --app-dir backend --host 127.0.0.1 --port 8000 --no-proxy-headers
```

In another terminal, run `npm run dev` in `frontend/`. Vite serves port 5173 and proxies relative `/api` requests.

## Execution modes

The default provider is a deterministic development double. No API key is required and no real model calls occur. The recorded fixture is captured from the real engine with mock inference and test-double evaluation receipts, visibly identified in both interfaces.

Python checks execute in a disposable Pyodide worker inside an opaque-origin sandboxed iframe. The pinned runtime is bundled locally; its execution context cannot access application cookies or API endpoints. A time limit destroys the execution frame. Results remain browser-reported, rather than server-attested. Generated code never executes on the application host. Source editing is currently restricted to curated experiments.

The default example restores the original prototype’s duplicate-finder and statistics module: formatting, linear-time duplicate detection, empty-input repair, supplemental tests and documentation. Eight fixed acceptance cases run against each candidate; actual failures feed the existing bounded repair loop. The interval example remains available through the selector.

`.env.example` documents optional OpenRouter and production settings. A model must be explicitly selected and verified as free before inference is enabled. There is no paid fallback.

## Tests

```powershell
.\.venv\Scripts\python.exe -m pytest -q
cd frontend
npm test
npm run check
npm run build
npm run test:e2e
```

Browser tests expect the local development server by default. Set `REFRACT_TEST_URL` to test unified FastAPI serving instead. Install the Playwright browser once with `npx playwright install chromium`.

## Documentation

- [Implemented architecture](docs/architecture.md)
- [Primary experience redesign](docs/primary-experience-redesign.md)
- [Prototype preservation](docs/preservation.md)
- [Versioned contracts](docs/protocol.schema.json)
- [Desktop screenshots](docs/screenshots/)

Railway uses native Railpack configuration and the same build/serve scripts. No deployment or DNS change has been performed.

## Configured local inference

The local `.env` now selects Lava with `codestral-2508`, a non-reasoning Mistral coding model. Credentials remain ignored by Git. Set `LLM_PROVIDER=openai_compatible` and `ALLOW_PAID_INFERENCE=true` to enable this explicit paid provider; no alternative-model fallback is configured. Existing call reservations, quotas, timeouts and execution security remain enforced.

The real end-to-end HTTP/SSE smoke test completed with three upstream calls and a code revision. Evaluation was unavailable because the isolated Python runtime is not implemented. `fixtures/flagship.live.events.json` contains this genuine execution; the live app serves it instead of the deterministic fixture. Test doubles remain for offline automated tests only.

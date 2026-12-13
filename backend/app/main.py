import asyncio
import hashlib
import json
import logging
import secrets
from contextlib import asynccontextmanager
from pathlib import Path
import httpx
from fastapi import FastAPI, Request, HTTPException
from fastapi.responses import FileResponse, JSONResponse, StreamingResponse
from fastapi.staticfiles import StaticFiles
from .config import Settings
from .contracts import RunRequest, EvaluationReport
from .engine import Run
from .experiments import load_experiments, ROOT
from .persistence import Ledger, LimitExceeded
from .inference.mock import MockProvider
from .inference.provider import OpenRouter, OpenAICompatible
from .logging_config import configure_logging

configure_logging()


def create_app(settings: Settings | None = None, provider=None):
    settings = settings or Settings()
    ledger = Ledger(settings.database_path)
    experiments = load_experiments()
    inference = provider or (MockProvider(delay=.4) if settings.archive_mode or settings.llm_provider == 'mock' else OpenAICompatible(settings) if settings.llm_provider == 'openai_compatible' else OpenRouter(settings))
    runs: dict[str, Run] = {}
    slots = asyncio.Semaphore(settings.max_concurrent_model_calls)

    @asynccontextmanager
    async def lifespan(app):
        try:
            if isinstance(inference, OpenRouter):
                await inference.eligible()
            yield
        finally:
            await asyncio.gather(*(r.cancel() for r in runs.values()))
            if isinstance(inference, OpenRouter):
                await inference.close()

    app = FastAPI(title='REFRACT Laboratory', lifespan=lifespan, docs_url=None if settings.environment == 'production' else '/docs', redoc_url=None, openapi_url=None if settings.environment == 'production' else '/openapi.json')
    app.state.runs, app.state.ledger = runs, ledger

    @app.middleware('http')
    async def boundaries(request: Request, call_next):
        origin = request.headers.get('origin')
        allowed_origins = {settings.public_origin}
        if settings.environment != 'production':
            allowed_origins.add(str(request.base_url).rstrip('/'))
        # Vite proxies development requests. Production needs no CORS middleware.
        if request.url.path.startswith('/api/') and origin and origin not in allowed_origins:
            return JSONResponse({'detail':'Origin not allowed'}, status_code=403)
        if request.url.path.startswith('/api/runs'):
            peer = hashlib.sha256((request.client.host if request.client else 'unknown').encode()).hexdigest()
            try:
                ledger.endpoint(peer)
            except LimitExceeded as exc:
                return JSONResponse({'detail':str(exc)}, status_code=429, headers={'Retry-After':'60'})
        if request.method in {'POST','PUT','PATCH'}:
            content_length = request.headers.get('content-length')
            if content_length and (not content_length.isdigit() or int(content_length) > 32768):
                return JSONResponse({'detail':'Request body too large'}, status_code=413)
            body = bytearray()
            async for chunk in request.stream():
                body.extend(chunk)
                if len(body) > 32768:
                    return JSONResponse({'detail':'Request body too large'}, status_code=413)
            request._body = bytes(body)
        response = await call_next(request)
        response.headers['X-Content-Type-Options'] = 'nosniff'
        response.headers['Referrer-Policy'] = 'no-referrer'
        response.headers['Permissions-Policy'] = 'camera=(), microphone=(), geolocation=()'
        response.headers['Content-Security-Policy'] = "default-src 'self'; script-src 'self' https://challenges.cloudflare.com; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; worker-src 'self' blob:; connect-src 'self'; frame-src https://challenges.cloudflare.com; object-src 'none'; base-uri 'self'; frame-ancestors 'none'"
        if request.url.path.startswith(('/execution/', '/runtime/')):
            base = settings.public_origin if settings.environment == 'production' else str(request.base_url).rstrip('/')
            response.headers['Access-Control-Allow-Origin'] = '*'
            origins = {base} if settings.environment == 'production' else {base, settings.public_origin}
            scripts = ' '.join(f'{origin}/{folder}/' for origin in origins for folder in ('execution', 'runtime'))
            connections = ' '.join(f'{origin}/runtime/ {origin}/execution/worker.js' for origin in origins)
            response.headers['Content-Security-Policy'] = f"default-src 'none'; script-src {scripts} 'unsafe-eval' 'wasm-unsafe-eval'; connect-src {connections}; worker-src blob:; frame-ancestors 'self'; base-uri 'none'; form-action 'none'"
        else:
            response.headers['Content-Security-Policy'] = response.headers['Content-Security-Policy'].replace('frame-src https:', "frame-src 'self' https:")
        if request.url.path.startswith('/api/'):
            response.headers['Cache-Control'] = 'no-store'
        return response

    def owned(run_id, request):
        run = runs.get(run_id)
        if not run or not secrets.compare_digest(run.owner, request.cookies.get('refract_session','')):
            raise HTTPException(404, 'Run not found')
        return run

    @app.get('/api/health')
    async def health():
        return {'status':'ok'}

    @app.get('/api/config')
    async def config():
        return {'mode':'archive' if (ROOT/'archives/manifest.json').exists() else 'development_fixture' if inference.is_mock else 'live', 'turnstile_site_key':settings.turnstile_site_key, 'evaluation_enabled':True, 'provider':settings.llm_provider, 'model':json.loads((ROOT/'archives/manifest.json').read_text(encoding='utf-8'))[0]['model'] if settings.archive_mode and (ROOT/'archives/manifest.json').exists() else None if inference.is_mock else inference.model}

    @app.get('/api/experiments')
    async def list_experiments():
        return [e.model_dump() for e in experiments.values()]

    @app.get('/api/recordings')
    async def recordings():
        path = ROOT / 'archives' / 'manifest.json'
        return json.loads(path.read_text(encoding='utf-8')) if path.exists() else []

    @app.get('/api/recordings/archive/{recording_id}')
    async def archived_recording(recording_id: str):
        if not recording_id.replace('-', '').isalnum():
            raise HTTPException(404, 'Recording not found')
        path = ROOT / 'archives' / recording_id / 'events.json'
        if not path.is_file():
            raise HTTPException(404, 'Recording not found')
        return FileResponse(path, media_type='application/json')

    @app.get('/api/recordings/flagship')
    async def recording():
        path = ROOT / 'fixtures' / ('flagship.events.json' if inference.is_mock else 'flagship.live.events.json')
        if not path.exists():
            raise HTTPException(404, 'No captured execution available')
        return json.loads(path.read_text(encoding='utf-8'))

    @app.post('/api/runs', status_code=201)
    async def start_run(body: RunRequest, request: Request):
        if settings.archive_mode:
            raise HTTPException(403, 'Recording playback mode')
        experiment = experiments.get(body.experiment_id)
        if not experiment:
            raise HTTPException(404, 'Unknown experiment')
        if not (settings.environment != 'production' and settings.development_verification):
            async with httpx.AsyncClient(timeout=10) as client:
                try:
                    result = await client.post('https://challenges.cloudflare.com/turnstile/v0/siteverify', data={'secret':settings.turnstile_secret, 'response':body.turnstile_token})
                    result.raise_for_status()
                    verification = result.json()
                except (httpx.HTTPError, ValueError):
                    raise HTTPException(503, 'Verification service unavailable')
                from urllib.parse import urlparse
                if not verification.get('success') or verification.get('hostname') != urlparse(settings.public_origin).hostname or verification.get('action') != 'run':
                    raise HTTPException(403, 'Verification required')
        owner = request.cookies.get('refract_session') or secrets.token_urlsafe(32)
        # Request.client is the direct peer. Forwarded headers are not read here.
        ip = hashlib.sha256((request.client.host if request.client else 'unknown').encode()).hexdigest()
        run = Run(experiment, owner, ledger, settings, inference, slots)
        try:
            ledger.admit(run.id, ip, hashlib.sha256(owner.encode()).hexdigest(), settings.max_runs_per_hour, settings.max_concurrent_runs, settings.max_run_duration_seconds)
        except LimitExceeded as exc:
            raise HTTPException(429, str(exc))
        for key in list(runs):
            if len(runs) < 100:
                break
            if runs[key].terminal:
                del runs[key]
        runs[run.id] = run
        run.job = asyncio.create_task(run.execute())
        response = JSONResponse({'run_id':run.id}, status_code=201)
        response.set_cookie('refract_session', owner, httponly=True, secure=settings.environment == 'production', samesite='strict', max_age=3600)
        return response

    @app.get('/api/runs/{run_id}/events')
    async def events(run_id: str, request: Request):
        run = owned(run_id, request)
        try:
            after = max(0, int(request.headers.get('last-event-id','0')))
        except ValueError:
            raise HTTPException(400, 'Invalid event cursor')

        async def stream():
            nonlocal after
            while True:
                for event in run.events[after:]:
                    yield f'id: {event.sequence}\ndata: {event.model_dump_json()}\n\n'
                    after = event.sequence
                if run.terminal or await request.is_disconnected():
                    return
                heartbeat = False
                async with run.changed:
                    # Recheck under the condition lock to avoid a lost wakeup.
                    if len(run.events) > after:
                        continue
                    try:
                        await asyncio.wait_for(run.changed.wait(), timeout=10)
                    except TimeoutError:
                        heartbeat = True
                if heartbeat:
                    yield ': heartbeat\n\n'
        return StreamingResponse(stream(), media_type='text/event-stream', headers={'Cache-Control':'no-cache', 'X-Accel-Buffering':'no'})

    @app.post('/api/runs/{run_id}/cancel')
    async def cancel(run_id: str, request: Request):
        await owned(run_id, request).cancel()
        return {'status':'cancelled'}

    @app.post('/api/runs/{run_id}/evaluation')
    async def evaluation(run_id: str, body: EvaluationReport, request: Request):
        run = owned(run_id, request)
        try:
            run.submit_evaluation(body)
        except ValueError as exc:
            raise HTTPException(409, str(exc))
        return {'status':'accepted'}

    # Exact API miss handler precedes SPA fallback, including /api itself.
    @app.api_route('/api/{path:path}', methods=['GET','POST','PUT','DELETE','PATCH','OPTIONS'])
    async def missing_api(path: str):
        raise HTTPException(404, 'API route not found')

    dist = Path(settings.frontend_dist)
    for folder in ('execution', 'runtime'):
        if (dist / folder).is_dir():
            app.mount('/' + folder, StaticFiles(directory=dist / folder), name=folder)
    if (dist / 'assets').is_dir():
        app.mount('/assets', StaticFiles(directory=dist / 'assets'), name='assets')

    @app.get('/{path:path}')
    async def frontend(path: str):
        if path in {'api','docs','redoc'} or path.startswith(('api/','assets/','runtime/')) or '.' in path or not (dist / 'index.html').exists():
            raise HTTPException(404, 'Resource not found')
        return FileResponse(dist / 'index.html')
    return app


app = create_app()

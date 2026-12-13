import asyncio
import json
from pathlib import Path
import httpx
import pytest
from app.config import Settings
from app.main import create_app


@pytest.fixture
def app(tmp_path):
    dist = tmp_path/'dist'
    (dist/'assets').mkdir(parents=True)
    (dist/'index.html').write_text('<html>REFRACT</html>')
    (dist/'assets'/'editor.worker.js').write_text('/* bundled */')
    return create_app(Settings(_env_file=None, database_path=str(tmp_path/'db.sqlite'),frontend_dist=str(dist),max_runs_per_hour=100))


async def test_routing_security_and_origin(app):
    async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app),base_url='http://test') as c:
        assert (await c.get('/api/health')).json() == {'status':'ok'}
        assert (await c.get('/experiments/interval-union')).status_code == 200
        assert (await c.get('/api/missing')).status_code == 404
        assert (await c.get('/api')).status_code == 404
        assert (await c.get('/assets/missing.js')).status_code == 404
        assert (await c.get('/runtime/missing.wasm')).status_code == 404
        assert (await c.get('/assets/editor.worker.js')).status_code == 200
        assert (await c.post('/api/runs',json={'experiment_id':'interval-union'},headers={'Origin':'https://evil.example'})).status_code == 403
        assert (await c.post('/api/runs',content='a'*33000)).status_code == 413
        assert (await c.post('/api/runs',json={'experiment_id':'interval-union','code':'x'})).status_code == 422
        assert (await c.get('/api/test-run')).status_code == 404
        response = await c.get('/')
        assert "object-src 'none'" in response.headers['content-security-policy']


async def test_cancel_ownership_and_sse_reconnection(app):
    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport,base_url='http://test') as c:
        response = await c.post('/api/runs',json={'experiment_id':'interval-union'})
        assert response.status_code == 201
        run_id = response.json()['run_id']
        assert 'httponly' in response.headers['set-cookie'].lower()
        await asyncio.sleep(.01)
        async with httpx.AsyncClient(transport=transport,base_url='http://test') as stranger:
            assert (await stranger.post(f'/api/runs/{run_id}/cancel')).status_code == 404
        assert (await c.post(f'/api/runs/{run_id}/cancel')).status_code == 200
        response = await c.get(f'/api/runs/{run_id}/events',headers={'Last-Event-ID':'2'})
        data = [json.loads(line[6:]) for line in response.text.splitlines() if line.startswith('data: ')]
        assert data[0]['sequence'] == 3
        assert data[-1]['type'] == 'run.cancelled'
        assert (await c.get(f'/api/runs/{run_id}/events',headers={'Last-Event-ID':'oops'})).status_code == 400


def test_no_host_execution_or_secret_leaks():
    sources = '\n'.join(p.read_text() for p in (Path(__file__).parents[1]/'app').rglob('*.py'))
    assert 'subprocess' not in sources
    assert 'exec(' not in sources and 'eval(' not in sources
    assert 'shell=True' not in sources

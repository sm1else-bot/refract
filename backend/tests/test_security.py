import asyncio
from concurrent.futures import ThreadPoolExecutor
from urllib.parse import urlparse
import httpx
import pytest
from fastapi.testclient import TestClient
from app.config import Settings
from app.main import create_app
from app.inference.mock import MockProvider
from app.persistence import Ledger, LimitExceeded
from app.engine import Run
from app.experiments import load_experiments


def test_transport_rate_limiter_is_atomic(tmp_path):
    ledger=Ledger(str(tmp_path/'db.sqlite'))
    def attempt(_):
        try: ledger.endpoint('peer',7);return True
        except LimitExceeded: return False
    with ThreadPoolExecutor(max_workers=12) as pool:
        assert sum(pool.map(attempt,range(30)))==7
    with pytest.raises(LimitExceeded): Ledger(ledger.path).endpoint('peer',7)


async def test_immediate_cancellation_releases_admission(tmp_path):
    settings=Settings(_env_file=None, database_path=str(tmp_path/'db.sqlite'))
    ledger=Ledger(settings.database_path)
    run=Run(load_experiments()['interval-union'],'owner',ledger,settings,MockProvider(),asyncio.Semaphore(1))
    ledger.admit(run.id,'ip','visitor',3,1,180)
    run.job=asyncio.create_task(run.execute())
    await run.cancel()
    assert run.events[-1].type=='run.cancelled'
    ledger.admit('next','ip','visitor',3,1,180)


def production_settings(tmp_path):
    return Settings(_env_file=None, environment='production',development_verification=False,public_origin='https://refract.jessenth.com',turnstile_secret='test-secret',turnstile_site_key='test-site-key',llm_provider='openrouter',openrouter_api_key='test-provider-secret',openrouter_model='explicit/free',database_path=str(tmp_path/'db.sqlite'))


@pytest.mark.parametrize('verification',[{'success':False},{'success':True,'hostname':'evil.example','action':'run'},{'success':True,'hostname':'refract.jessenth.com','action':'other'}])
def test_production_cannot_bypass_verification(tmp_path,monkeypatch,verification):
    class Verifier:
        async def __aenter__(self): return self
        async def __aexit__(self,*_): pass
        async def post(self,*_,**__): return httpx.Response(200,json=verification,request=httpx.Request('POST','https://challenges.cloudflare.com/turnstile/v0/siteverify'))
    monkeypatch.setattr('app.main.httpx.AsyncClient',lambda **_:Verifier())
    app=create_app(production_settings(tmp_path),provider=MockProvider())
    with TestClient(app,base_url='https://refract.jessenth.com') as client:
        result=client.post('/api/runs',json={'experiment_id':'interval-union'})
        assert result.status_code==403
        assert app.state.runs=={}
        public=client.get('/api/config').text+client.get('/api/health').text
        assert 'test-provider-secret' not in public and 'test-secret' not in public
        assert client.get('/docs').status_code==404
        assert client.get('/openapi.json').status_code==404

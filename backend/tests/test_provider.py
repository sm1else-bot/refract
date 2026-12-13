import asyncio
import json
import httpx
import pytest
from app.config import Settings
from app.inference.provider import OpenRouter, ProviderError
from app.inference.mock import MockProvider
from app.persistence import Ledger
from app.experiments import load_experiments
from app.engine import Run


class Fragments(httpx.AsyncByteStream):
    def __init__(self, data): self.data=data
    async def __aiter__(self):
        encoded=self.data.encode()
        for index in range(0,len(encoded),3):
            yield encoded[index:index+3]


async def ignore(_): pass


def stream_data(finish='stop', done=True):
    chunks=[{'model':'selected/free','choices':[{'delta':{'content':'{"summary":"café"}'},'finish_reason':None}]}, {'choices':[{'delta':{},'finish_reason':finish}]}, {'usage':{'prompt_tokens':10,'completion_tokens':8,'total_tokens':18},'choices':[]}]
    return ''.join('data: '+json.dumps(c,ensure_ascii=False)+'\n\n' for c in chunks)+('data: [DONE]\n\n' if done else '')


async def provider_with(response):
    provider=OpenRouter(Settings(_env_file=None, openrouter_model='selected/free',openrouter_api_key='test-only'))
    await provider.client.aclose()
    provider.client=httpx.AsyncClient(transport=httpx.MockTransport(lambda _:response))
    return provider


async def test_fragmented_utf8_stream_usage_and_model():
    provider=await provider_with(httpx.Response(200,stream=Fragments(stream_data())))
    received=[]
    async def delta(text): received.append(text)
    result=await provider.complete('debugger',{},delta)
    assert result.text=='{"summary":"café"}'
    assert result.model=='selected/free'
    assert result.usage['total_tokens']==18
    assert ''.join(received)==result.text
    await provider.close()


@pytest.mark.parametrize('finish,done,code',[('length',True,'truncated_output'),('stop',False,'interrupted_stream')])
async def test_incomplete_or_truncated_stream(finish,done,code):
    provider=await provider_with(httpx.Response(200,stream=Fragments(stream_data(finish,done))))
    with pytest.raises(ProviderError,match=code): await provider.complete('debugger',{},ignore)
    await provider.close()


@pytest.mark.parametrize('status,code,retryable',[(429,'upstream_rate_limit',True),(401,'upstream_authentication',False),(402,'upstream_payment_required',False),(503,'upstream_unavailable',True)])
async def test_upstream_classification(status,code,retryable):
    provider=await provider_with(httpx.Response(status))
    with pytest.raises(ProviderError) as caught: await provider.complete('debugger',{},ignore)
    assert caught.value.code==code and caught.value.retryable==retryable
    await provider.close()


@pytest.mark.parametrize('price,exists,valid',[('0',True,True),('0.001',True,False),('0',False,False),('unknown',True,False)])
async def test_model_eligibility(price,exists,valid):
    provider=await provider_with(httpx.Response(200,json={'data':[{'id':'selected/free','pricing':{'prompt':price,'completion':'0'},'supported_parameters':['structured_outputs']}] if exists else []}))
    if valid:
        await provider.eligible();assert provider.structured
    else:
        with pytest.raises(ValueError): await provider.eligible()
    await provider.close()


async def test_failed_retries_reserve_real_upstream_attempts(tmp_path):
    provider=MockProvider('rate_limit',delay=.001)
    # Exercise real accounting with a transport test double, without network calls.
    provider.is_mock=False
    settings=Settings(_env_file=None, database_path=str(tmp_path/'ledger.sqlite'))
    ledger=Ledger(settings.database_path)
    run=Run(load_experiments()['interval-union'],'owner',ledger,settings,provider,asyncio.Semaphore(1))
    await run.execute()
    assert run.upstream_calls==2
    with ledger.connection() as db:
        assert db.execute('SELECT COUNT(*) FROM calls WHERE run_id=?',(run.id,)).fetchone()[0]==2
    assert run.events[-1].type=='run.failed'


async def test_provider_request_disables_paid_fallback():
    request_body={}
    def handler(request):
        request_body.update(json.loads(request.content))
        return httpx.Response(200,stream=Fragments(stream_data()))
    provider=OpenRouter(Settings(_env_file=None, openrouter_model='selected/free',openrouter_api_key='test-only'))
    await provider.client.aclose()
    provider.client=httpx.AsyncClient(transport=httpx.MockTransport(handler))
    await provider.complete('debugger',{},ignore)
    assert request_body['provider']=={'max_price':{'prompt':0,'completion':0},'allow_fallbacks':False}
    assert request_body['model']=='selected/free'
    await provider.close()

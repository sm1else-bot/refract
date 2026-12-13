import json
import httpx
import pytest
from pydantic import ValidationError
from app.config import Settings
from app.inference.provider import OpenAICompatible
from test_provider import Fragments, stream_data


def configured(**overrides):
    values=dict(llm_provider='openai_compatible',openai_compat_base_url='https://example.test/v1/',openai_compat_model='vendor/cheap-coder',openai_compat_api_key='private-test-key',allow_paid_inference=True)
    values.update(overrides)
    return Settings(_env_file=None,**values)


@pytest.mark.parametrize('overrides',[{'allow_paid_inference':False},{'openai_compat_model':''},{'openai_compat_api_key':''},{'openai_compat_base_url':'http://example.test/v1'},{'openai_compat_base_url':'https://user:password@example.test/v1'}])
def test_configuration_rejects_incomplete_or_implicit_paid_inference(overrides):
    with pytest.raises(ValidationError): configured(**overrides)


async def test_catalog_and_stream_use_one_pinned_model_and_standard_protocol():
    requests=[]
    def handler(request):
        requests.append(request)
        assert request.headers['authorization']=='Bearer private-test-key'
        if request.method=='GET':
            return httpx.Response(200,json={'data':[{'id':'vendor/cheap-coder'}]})
        body=json.loads(request.content)
        assert body['model']=='vendor/cheap-coder'
        assert 'provider' not in body and 'models' not in body
        assert 'response_format' not in body
        return httpx.Response(200,stream=Fragments(stream_data().replace('selected/free','vendor/actual-model')))
    provider=OpenAICompatible(configured())
    await provider.client.aclose()
    provider.client=httpx.AsyncClient(transport=httpx.MockTransport(handler))
    await provider.eligible()
    async def delta(_):pass
    result=await provider.complete('debugger',{},delta)
    assert result.model=='vendor/actual-model'
    assert result.usage['total_tokens']==18
    assert [r.url.path for r in requests]==['/v1/models','/v1/chat/completions']
    await provider.close()


async def test_unknown_model_does_not_fall_back():
    provider=OpenAICompatible(configured())
    await provider.client.aclose()
    provider.client=httpx.AsyncClient(transport=httpx.MockTransport(lambda _:httpx.Response(200,json={'data':[{'id':'expensive/alternative'}]})))
    with pytest.raises(ValueError):await provider.eligible()
    await provider.close()


def test_compatible_key_is_redacted():
    settings=configured()
    assert 'private-test-key' not in str(settings)
    assert 'private-test-key' not in settings.model_dump_json()

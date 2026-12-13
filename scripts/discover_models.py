"""Inspect public model metadata; never invokes inference or chooses a fallback."""
import json
from decimal import Decimal, InvalidOperation
import httpx


def free_text(model):
    try:
        return 'text' in model['architecture']['output_modalities'] and all(Decimal(model['pricing'][key]) == 0 for key in ('prompt','completion'))
    except (KeyError, InvalidOperation):
        return False


if __name__ == '__main__':
    response = httpx.get('https://openrouter.ai/api/v1/models', timeout=30)
    response.raise_for_status()
    print(json.dumps([{k: m.get(k) for k in ('id','description','pricing','context_length','supported_parameters')} for m in response.json()['data'] if free_text(m)], indent=2))

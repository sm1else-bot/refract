let python;
self.onmessage = async ({data}) => {
  try {
    if (data.type === 'initialize') {
      importScripts(data.base + '/runtime/pyodide.js');
      python = await loadPyodide({indexURL:data.base + '/runtime/', stdout:()=>{}, stderr:()=>{}});
      postMessage({type:'ready'});
    } else if (data.type === 'evaluate') {
      python.globals.set('_request_json', JSON.stringify(data));
      const result = python.runPython(`
import json, copy
_request = json.loads(_request_json)
_results = []
for _case in _request['cases']:
    try:
        _scope = {}
        exec(compile(_request['source'], '<candidate>', 'exec'), _scope)
        _actual = _scope[_request['entrypoint']](*copy.deepcopy(_case['args']))
        _ok = _actual == _case['expected']
        _results.append({'id': _case['id'], 'status': 'passed' if _ok else 'failed', 'detail': '' if _ok else ('Expected ' + repr(_case['expected']) + '; got ' + repr(_actual))[:1800]})
    except BaseException as _error:
        _status = 'syntax_error' if isinstance(_error, SyntaxError) else 'unsupported_dependency' if isinstance(_error, ImportError) else 'runtime_error'
        _results.append({'id': _case['id'], 'status': _status, 'detail': (type(_error).__name__ + ': ' + str(_error))[:1800]})
json.dumps(_results)
`);
      postMessage({type:'result', cases:JSON.parse(result)});
    }
  } catch (error) { postMessage({type:'error', detail:String(error.message).slice(0,1800)}); }
};

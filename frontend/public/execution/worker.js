let python, SQL;
self.onmessage = async ({data}) => {
  try {
    if (data.type === 'initialize') {
      if (!data.language || data.language === 'python') {
        importScripts(data.base + '/runtime/pyodide.js');
        python = await loadPyodide({indexURL:data.base + '/runtime/', stdout:()=>{}, stderr:()=>{}});
      } else if (data.language === 'typescript') importScripts(data.base + '/runtime/typescript.js');
      else if (data.language === 'sql') {
        importScripts(data.base + '/runtime/sql-wasm.js');
        SQL = await initSqlJs({locateFile:file => data.base + '/runtime/' + file});
      } else if (data.language === 'lua') { self.window = self; importScripts(data.base + '/runtime/fengari.js'); }
      postMessage({type:'ready'});
    } else if (data.type === 'evaluate' && (!data.language || data.language === 'python')) {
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
    } else if (data.type === 'evaluate') {
      const results = [];
      for (const c of data.cases) {
        try {
          const actual = await runCase(data, c);
          const ok = stable(actual) === stable(c.expected);
          results.push({id:c.id,status:ok?'passed':'failed',detail:ok?'':('Expected '+JSON.stringify(c.expected)+'; got '+JSON.stringify(actual)).slice(0,1800)});
        } catch(e) { results.push({id:c.id,status:'runtime_error',detail:String(e.message).slice(0,1800)}); }
      }
      postMessage({type:'result',cases:results});
    }
  } catch (error) { postMessage({type:'error', detail:String(error.message).slice(0,1800)}); }
};

function stable(x) {
  if(Array.isArray(x)) return '['+x.map(stable).join(',')+']';
  if(x && typeof x==='object') return '{'+Object.keys(x).sort().map(k=>JSON.stringify(k)+':'+stable(x[k])).join(',')+'}';
  return JSON.stringify(x);
}
function luaLiteral(x) {
  if(x===null) return 'nil';
  if(typeof x==='string') return JSON.stringify(x);
  if(Array.isArray(x)) return '{'+x.map(luaLiteral).join(',')+'}';
  if(typeof x==='object') return '{'+Object.entries(x).map(([k,v])=>'['+luaLiteral(k)+']='+luaLiteral(v)).join(',')+'}';
  return String(x);
}
async function runCase(data, c) {
  if(data.language==='javascript' || data.language==='typescript') {
    const source = data.language==='typescript' ? ts.transpileModule(data.source,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.None}}).outputText : data.source;
    return await new Function('args','"use strict";\n'+source+'\nreturn '+data.entrypoint+'(...args);')(structuredClone(c.args));
  }
  if(data.language==='sql') {
    const db = new SQL.Database();
    try {
      db.run('CREATE TABLE records(data TEXT NOT NULL)');
      for(const row of c.args[0]) db.run('INSERT INTO records VALUES (?)',[JSON.stringify(row)]);
      const output = db.exec(data.source);
      return output.at(-1)?.values ?? [];
    } finally { db.close(); }
  }
  if(data.language==='lua') {
    const {lua,lauxlib,lualib,to_luastring,to_jsstring}=fengari;
    const L=lauxlib.luaL_newstate();lualib.luaL_openlibs(L);
    const code=data.source+'\nreturn '+data.entrypoint+'('+c.args.map(luaLiteral).join(',')+')';
    try {
      if(lauxlib.luaL_dostring(L,to_luastring(code))!==lua.LUA_OK) throw Error(lua.lua_tojsstring(L,-1));
      function read(index) {
        const t=lua.lua_type(L,index);
        if(t===lua.LUA_TBOOLEAN) return lua.lua_toboolean(L,index);
        if(t===lua.LUA_TNUMBER) return lua.lua_tonumber(L,index);
        if(t===lua.LUA_TSTRING) return to_jsstring(lua.lua_tolstring(L,index));
        if(t===lua.LUA_TNIL) return null;
        if(t===lua.LUA_TTABLE) {
          const a=[];const abs=lua.lua_absindex(L,index); const len=lua.lua_rawlen(L,index);
          for(let i=1;i<=len;i++){lua.lua_rawgeti(L,abs,i);a.push(read(-1));lua.lua_pop(L,1);}return a;
        }
        throw Error('Unsupported Lua result');
      }
      return read(-1);
    } finally {lua.lua_close(L);}
  }
  throw Error('Unknown language');
}

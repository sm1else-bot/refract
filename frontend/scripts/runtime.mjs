import {mkdirSync,copyFileSync} from 'node:fs';
if (process.env.VITE_STATIC_ARCHIVE !== 'true') {
mkdirSync('public/runtime',{recursive:true});
for(const file of ['pyodide.js','pyodide.asm.js','pyodide.asm.wasm','python_stdlib.zip','pyodide-lock.json']) copyFileSync('node_modules/pyodide/'+file,'public/runtime/'+file);

for(const [source,target] of [
 ['node_modules/typescript/lib/typescript.js','typescript.js'],
 ['node_modules/sql.js/dist/sql-wasm-browser.js','sql-wasm.js'],
 ['node_modules/sql.js/dist/sql-wasm-browser.wasm','sql-wasm-browser.wasm'],
 ['node_modules/fengari-web/dist/fengari-web.js','fengari.js'],
]) copyFileSync(source,'public/runtime/'+target);

}

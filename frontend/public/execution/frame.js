let worker;
addEventListener('message', async (event) => {
  if (event.source !== parent || worker || event.data?.type !== 'initialize') return;
  const port = event.ports[0];
  try {
    const response = await fetch('/execution/worker.js', {credentials:'omit'});
    if (!response.ok) throw Error('Execution worker could not load');
    const text = await response.text();
    worker = new Worker(URL.createObjectURL(new Blob([text], {type:'text/javascript'})));
    worker.onmessage = e => port.postMessage(e.data);
    worker.onerror = () => port.postMessage({type:'error', detail:'Python worker failed'});
    port.onmessage = e => worker.postMessage(e.data);
    worker.postMessage({type:'initialize', base: event.data.base, language: event.data.language});
  } catch (e) { port.postMessage({type:'error',detail:String(e.message)}); }
});

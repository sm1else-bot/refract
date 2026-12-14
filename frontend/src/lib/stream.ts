import { sitePath } from './paths';
import type { LabEvent } from './types';

/** Native EventSource handles UTF-8 fragmentation, heartbeats and Last-Event-ID replay. */
export function connect(runId: string, onEvent: (event: LabEvent)=>void, onStatus: (status: string)=>void): ()=>void {
  const source = new EventSource(`/api/runs/${encodeURIComponent(runId)}/events`);
  let recovery:ReturnType<typeof setTimeout>|undefined;
  const clearRecovery=()=>{if(recovery)clearTimeout(recovery);recovery=undefined;};
  source.onopen = () => {clearRecovery();onStatus('connected');};
  source.onerror = () => {
    onStatus('reconnecting');
    if(!recovery) recovery=setTimeout(()=>{source.close();onStatus('stream_unavailable');},15000);
  };
  source.onmessage = message => {
    try {
      const event: LabEvent = JSON.parse(message.data);
      onEvent(event);
      if(['run.completed','run.failed','run.cancelled'].includes(event.type)) {clearRecovery();source.close();}
    } catch {
      source.close();
      clearRecovery();
      onStatus('invalid_stream');
    }
  };
  return () => {clearRecovery();source.close();};
}

export async function api<T>(path: string, body?: unknown): Promise<T> {
  if (import.meta.env.VITE_STATIC_ARCHIVE === 'true') {
    if (body !== undefined) throw new Error('Recording playback mode');
    const paths: Record<string,string> = {
      '/api/config':'data/config.json', '/api/experiments':'data/experiments.json',
      '/api/recordings':'data/recordings.json', '/api/recordings/flagship':'data/recordings/weighted-routing.json',
    };
    const id = /^\/api\/recordings\/archive\/([a-z0-9-]+)$/.exec(path)?.[1];
    const resource = id ? `data/recordings/${id}.json` : paths[path];
    if (!resource) throw new Error('Unknown recording resource');
    path = sitePath(resource);
  }
  const response = await fetch(path,body === undefined ? undefined : {method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
  if(!response.ok) {
    const data = await response.json().catch(()=>({detail:'Request failed'}));
    throw new Error(typeof data.detail === 'string' ? data.detail : `Request failed (${response.status})`);
  }
  return response.json();
}

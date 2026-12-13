import { afterEach, describe, expect, it, vi } from 'vitest';
import { connect } from '../src/lib/stream';
import type { LabEvent } from '../src/lib/types';

class Transport {
  static instance:Transport;
  onopen:(()=>void)|null=null;
  onerror:(()=>void)|null=null;
  onmessage:((event:{data:string})=>void)|null=null;
  closed=false;
  constructor(public url:string){Transport.instance=this;}
  close(){this.closed=true;}
}
afterEach(()=>{vi.useRealTimers();vi.unstubAllGlobals();});
describe('native SSE transport lifecycle',()=>{
  it('delivers events and closes on terminal completion',()=>{
    vi.stubGlobal('EventSource',Transport);
    const output:LabEvent[]=[],statuses:string[]=[];
    connect('run/one',event=>output.push(event),status=>statuses.push(status));
    const transport=Transport.instance;
    expect(transport.url).toBe('/api/runs/run%2Fone/events');
    transport.onopen!();
    transport.onmessage!({data:JSON.stringify({type:'run.completed'})});
    expect(output).toHaveLength(1);expect(transport.closed).toBe(true);expect(statuses).toEqual(['connected']);
  });
  it('allows transient recovery and fails visibly after bounded reconnection',()=>{
    vi.useFakeTimers();vi.stubGlobal('EventSource',Transport);
    const statuses:string[]=[];
    connect('run',()=>{},status=>statuses.push(status));
    const transport=Transport.instance;
    transport.onerror!();vi.advanceTimersByTime(10000);transport.onopen!();vi.advanceTimersByTime(10000);
    expect(transport.closed).toBe(false);
    transport.onerror!();vi.advanceTimersByTime(15000);
    expect(transport.closed).toBe(true);expect(statuses.at(-1)).toBe('stream_unavailable');
  });
  it('rejects malformed messages and stops recovery on cleanup',()=>{
    vi.useFakeTimers();vi.stubGlobal('EventSource',Transport);
    const statuses:string[]=[];
    const close=connect('run',()=>{},status=>statuses.push(status));
    Transport.instance.onmessage!({data:'{invalid'});
    expect(statuses).toEqual(['invalid_stream']);expect(Transport.instance.closed).toBe(true);
    Transport.instance.onerror!();close();vi.advanceTimersByTime(20000);
    expect(statuses).not.toContain('stream_unavailable');
  });
});

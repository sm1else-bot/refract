import { describe, it, expect } from 'vitest';
import capture from '../../fixtures/flagship.events.json';
import { emptyState, reconstruct, reduceEvent, revisions } from '../src/lib/state';
import type { LabEvent } from '../src/lib/types';

const events=capture.events as LabEvent[];
describe('event reconstruction',()=>{
  it('replays the actual engine capture with immutable revision history',()=>{
    const state=reconstruct(events);
    expect(state.status).toBe('completed');
    expect(state.outcome).toBe('fixture_completed');
    expect(state.calls).toBe(0);
    expect(state.attempts).toBe(5);
    expect(revisions(state)).toHaveLength(2);
    expect(Object.values(state.tasks).filter(t=>t.role==='verification')).toHaveLength(2);
    expect(Object.values(state.artifacts).find(a=>a.type==='original_source')?.content).toContain('previous_end');
  });
  it('maintains stable graph coordinates as tasks are added',()=>{
    const cutoff=events.findIndex(e=>e.type==='revision.requested');
    const earlier=reconstruct(events,cutoff);
    const later=reconstruct(events);
    for(const task of Object.values(earlier.tasks)){
      expect(later.tasks[task.id].depth).toBe(task.depth);
      expect(later.tasks[task.id].lane).toBe(task.lane);
    }
  });
  it('scrubs backwards and reproduces the same state without accumulating output',()=>{
    const halfway=reconstruct(events,30);
    reconstruct(events);
    expect(reconstruct(events,30)).toEqual(halfway);
    expect(reconstruct(events,0)).toEqual(emptyState());
  });
  it('deduplicates reconnect delivery and rejects gaps or mismatched runs',()=>{
    const state=reconstruct(events,3);
    expect(reduceEvent(state,events[2])).toBe(state);
    expect(()=>reduceEvent(state,events[4])).toThrow('gap');
    expect(()=>reduceEvent(state,{...events[3],run_id:'other'})).toThrow('identity');
    expect(()=>reduceEvent(state,{...events[3],schema_version:2 as 1})).toThrow('protocol');
  });
  it('keeps dependencies and artifact transfers inspectable',()=>{
    const state=reconstruct(events);
    expect(state.edges.some(e=>e.kind==='dependency'&&e.source==='diagnose'&&e.target==='implement')).toBe(true);
    const transfer=state.edges.find(e=>e.kind==='artifact'&&e.source==='review'&&e.target==='implement');
    expect(state.artifacts[transfer!.artifact_id!].type).toBe('review_finding');
    for(const edge of state.edges){expect(state.tasks[edge.source]).toBeDefined();expect(state.tasks[edge.target]).toBeDefined();}
  });
  it('marks unfinished work cancelled on a terminal event',()=>{
    const cutoff=events.findIndex(e=>e.type==='task.started'&&e.payload.task_id==='diagnose');
    const state=reconstruct(events,cutoff+1);
    const result=reduceEvent(state,{schema_version:1,run_id:state.runId,sequence:state.sequence+1,timestamp:events[cutoff].timestamp,type:'run.cancelled',payload:{}});
    expect(result.tasks.diagnose.status).toBe('cancelled');
  });
});

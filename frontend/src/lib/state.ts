import type { Artifact, Experiment, LabEvent, LabState, EvaluationReport, Task } from './types';

export function emptyState(): LabState {
  return {runId:'',sequence:0,experiment:null,tasks:{},artifacts:{},edges:[],evaluations:{},status:'ready',outcome:'',error:'',calls:0,attempts:0,limit:8,mock:true,started:'',timestamp:''};
}

export function reduceEvent(previous: LabState, event: LabEvent): LabState {
  if (event.schema_version !== 1) throw new Error('Unsupported event protocol');
  if (event.sequence <= previous.sequence) return previous;
  if (event.sequence !== previous.sequence + 1) throw new Error('Execution stream has a gap. Reconnect to recover.');
  if (previous.runId && previous.runId !== event.run_id) throw new Error('Mismatched run identity');
  const s: LabState = {...previous, tasks:{...previous.tasks}, artifacts:{...previous.artifacts},edges:[...previous.edges],evaluations:{...previous.evaluations}, runId:event.run_id, sequence:event.sequence, timestamp:event.timestamp};
  const p = event.payload;
  const id = String(p.task_id ?? '');
  const existing = s.tasks[id];
  const task = (patch: Partial<Task>) => { if(existing) s.tasks[id] = {...existing,...patch}; };
  switch(event.type) {
    case 'run.created': s.experiment = p.experiment as unknown as Experiment; s.mock = Boolean(p.mock); s.limit = Number(p.inference_budget); s.started = event.timestamp; break;
    case 'run.started': s.status = 'running'; break;
    case 'task.created': {
      const dependencies = p.dependencies as string[];
      const depth = Math.max(-1,...dependencies.map(d => s.tasks[d]?.depth ?? -1))+1;
      const lane = Object.values(s.tasks).filter(t=>t.depth === depth).length;
      s.tasks[id] = {id,role:String(p.role),objective:String(p.objective),dependencies,status:'pending',output:'',depth,lane};
      for(const dep of dependencies) s.edges.push({id:`${dep}-${id}`,source:dep,target:id,kind:p.retry_of || p.revision_of ? 'revision' : p.role === 'verification' ? 'verification' : 'dependency'});
      break;
    }
    case 'task.queued': task({status:'queued'}); break;
    case 'task.started': task({status:'running'}); break;
    case 'task.output.delta': task({output:(existing?.output ?? '')+String(p.text)}); break;
    case 'task.completed': task({status:'completed',elapsed_ms:p.elapsed_ms as number | undefined,model:p.model as string | undefined,usage:p.usage as Record<string, number> | null,mock:Boolean(p.mock)}); break;
    case 'task.failed': task({status:'failed',error:String(p.error),error_detail:typeof p.detail==='string'?p.detail:undefined}); break;
    case 'task.cancelled': task({status:'cancelled'}); break;
    case 'task.artifact.created': { const a = p.artifact as unknown as Artifact; s.artifacts[a.id] = a; break; }
    case 'artifact.transferred': {
      const source = String(p.source_task), target = String(p.destination_task), artifact_id = String(p.artifact_id);
      // Preserve dependency and transfer semantics separately, render transfers on selection.
      s.edges.push({id:`transfer-${artifact_id}-${target}`,source,target,kind:'artifact',artifact_id}); break;
    }
    case 'evaluation.requested': task({status:'awaiting_verification'}); break;
    case 'evaluation.completed': s.evaluations[String(p.artifact_id)] = p.report as unknown as EvaluationReport; break;
    case 'budget.updated': s.calls=Number(p.calls); s.attempts=Number(p.attempts); s.limit=Number(p.limit); break;
    case 'run.completed': s.status='completed'; s.outcome=String(p.outcome); break;
    case 'run.failed': s.status='failed'; s.error=String(p.error); s.outcome=String(p.outcome); break;
    case 'run.cancelled': s.status='cancelled'; s.outcome='cancelled'; break;
  }
  if(['completed','failed','cancelled'].includes(s.status)) {
    for(const [key,t] of Object.entries(s.tasks)) if(['running','queued','pending','awaiting_verification'].includes(t.status)) s.tasks[key] = {...t,status:'cancelled'};
  }
  return s;
}

export function reconstruct(events: LabEvent[], count = events.length): LabState {
  return events.slice(0,count).reduce(reduceEvent,emptyState());
}

export const revisions = (state: LabState) => Object.values(state.artifacts).filter(a=>a.type==='code_revision');
export function elapsed(state: LabState): string {
  return state.started ? Math.max(0,(Date.parse(state.timestamp)-Date.parse(state.started))/1000).toFixed(1)+'s' : '—';
}
export const readable = (value: string) => value.replaceAll('_',' ').replaceAll('-',' ');
export const roleName = (role: string) => role === 'test_engineer' ? 'Test engineer' : role.charAt(0).toUpperCase()+role.slice(1);

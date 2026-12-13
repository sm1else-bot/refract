import { diffLines } from 'diff';
import type { LabState, Task } from './types';

export const identities: Record<string, { name: string; color: string; kicker: string }> = {
  planner: { name: 'Lead Programmer', color: '#b69af5', kicker: 'Plan & coordinate' },
  architect: { name: 'Architect', color: '#b69af5', kicker: 'Interpret & design' },
  debugger: { name: 'Debugger', color: '#67ceda', kicker: 'Trace the root cause' },
  programmer: { name: 'Programmer', color: '#67ceda', kicker: 'Construct & revise' },
  optimizer: { name: 'Performance Optimizer', color: '#e9b773', kicker: 'Improve efficiency' },
  reviewer: { name: 'Reviewer', color: '#88adf3', kicker: 'Independently examine' },
  verification: { name: 'Verification', color: '#86c6a2', kicker: 'Check the evidence' },
  test_engineer: { name: 'Test Engineer', color: '#86c6a2', kicker: 'Extend test coverage' },
  documentarian: { name: 'Documentarian', color: '#daa0bc', kicker: 'Explain the outcome' },
  adversary: { name: 'Adversarial Specialist', color: '#e49494', kicker: 'Challenge assumptions' },
};
export const identity = (role: string) =>
  identities[role] ?? { name: role, color: '#96a3b8', kicker: 'Specialist task' };
export const taskArtifacts = (state: LabState, id: string) =>
  Object.values(state.artifacts).filter((a) => a.producing_task_id === id);
export function pipelineStages(state: LabState) {
  const groups = new Map<number, Task[]>();
  for (const task of Object.values(state.tasks)) {
    if (task.role === 'experiment') continue;
    const group = groups.get(task.depth) ?? [];
    group.push(task);
    groups.set(task.depth, group);
  }
  return [...groups].sort(([a], [b]) => a - b).map(([depth, tasks]) => ({ depth, tasks }));
}
export interface ChangeRegion {
  start: number;
  end: number;
  kind: 'added' | 'removed';
}
export function changedRegions(previous: string, next: string) {
  let line = 1,
    added = 0,
    removed = 0;
  const regions: ChangeRegion[] = [];
  for (const part of diffLines(previous, next)) {
    const count = part.count ?? 0;
    if (part.removed) {
      removed += count;
      regions.push({ start: line, end: line, kind: 'removed' });
    } else if (part.added) {
      added += count;
      regions.push({ start: line, end: line + count - 1, kind: 'added' });
      line += count;
    } else line += count;
  }
  const max = next.split('\n').length;
  return {
    added,
    removed,
    regions: regions.map((r) => ({
      ...r,
      start: Math.min(r.start, max),
      end: Math.min(r.end, max),
    })),
  };
}

/** Decode only complete characters in an actual JSON string field as it arrives.
 * This is a presentation preview, never validation or an execution artifact. */
export function streamedFields(text: string, key: string): string[] {
  const pattern = new RegExp('"' + key + '"\\s*:\\s*"', 'g');
  const values: string[] = [];
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(text))) {
    let value = '',
      i = pattern.lastIndex;
    for (; i < text.length; i++) {
      const c = text[i];
      if (c === '"') break;
      if (c !== '\\') {
        value += c;
        continue;
      }
      const escaped = text[++i];
      if (!escaped) break;
      if (escaped === 'u') {
        const hex = text.slice(i + 1, i + 5);
        if (!/^[0-9a-f]{4}$/i.test(hex)) break;
        value += String.fromCharCode(parseInt(hex, 16));
        i += 4;
      } else
        value +=
          (
            {
              n: '\n',
              r: '\r',
              t: '\t',
              b: '\b',
              f: '\f',
              '"': '"',
              '\\': '\\',
              '/': '/',
            } as Record<string, string>
          )[escaped] ?? '';
    }
    values.push(value);
    pattern.lastIndex = i + 1;
  }
  return values;
}
export function safeJson<T>(text: string): T | undefined {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}
export function verificationForTask(state: LabState, task: Task) {
  const artifact = taskArtifacts(state, task.id).find((a) => a.type === 'evaluation_result');
  return artifact ? safeJson<import('./types').EvaluationReport>(artifact.content) : undefined;
}
export function taskStatus(state: LabState, task: Task) {
  const report = verificationForTask(state, task);
  if (report?.cases.some((c) => c.status === 'unavailable')) return 'Unavailable';
  if (report?.cases.some((c) => c.status !== 'passed')) return 'Checks failed';
  return (
    (
      {
        pending: 'Waiting',
        queued: 'Queued',
        running: 'Running',
        completed: 'Complete',
        failed: 'Failed',
        cancelled: 'Cancelled',
        awaiting_verification: 'Awaiting evaluation',
      } as Record<string, string>
    )[task.status] ?? task.status
  );
}

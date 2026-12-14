import { diffLines } from 'diff';
import type { LabState, Task } from './types';

export const identities: Record<string, { name: string; color: string; kicker: string }> = {
  experiment: { name: 'Source', color: '#8496aa', kicker: 'Input' },
  planner: { name: 'Lead Programmer', color: '#b69af5', kicker: 'Plan & coordinate' },
  syntax_fixer: { name: 'Syntax Fixer', color: '#38bdf8', kicker: 'Style & formatting' },
  architect: { name: 'Architect', color: '#b69af5', kicker: 'Interpret & design' },
  debugger: { name: 'Debugger', color: '#67ceda', kicker: 'Trace the root cause' },
  programmer: { name: 'Programmer', color: '#67ceda', kicker: 'Construct & revise' },
  optimizer: { name: 'Performance Optimizer', color: '#fb923c', kicker: 'Improve efficiency' },
  reviewer: { name: 'Reviewer', color: '#88adf3', kicker: 'Independently examine' },
  verification: { name: 'Verification', color: '#86c6a2', kicker: 'Check the evidence' },
  test_engineer: { name: 'Test Generator', color: '#4ade80', kicker: 'Extend test coverage' },
  documentarian: { name: 'Docstring Writer', color: '#f472b6', kicker: 'Document the source' },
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
  role?: string;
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

/** Carry surviving line ownership through each real source revision. */
export function revisionAttribution(state: LabState, target: import('./types').Artifact) {
  const chain: import('./types').Artifact[] = [];
  const seen = new Set<string>();
  let cursor: import('./types').Artifact | undefined = target;
  while (cursor && !seen.has(cursor.id)) {
    seen.add(cursor.id);
    chain.unshift(cursor);
    cursor = cursor.parents
      .map((id) => state.artifacts[id])
      .find((a) => a?.type === 'code_revision');
  }
  let source =
    Object.values(state.artifacts).find((a) => a.type === 'original_source')?.content ??
    state.experiment?.source ??
    '';
  let owners: (string | undefined)[] = source.split('\n').map(() => undefined);
  for (const revision of chain) {
    const role = state.tasks[revision.producing_task_id]?.role ?? 'programmer';
    const next: (string | undefined)[] = [];
    let oldLine = 0;
    for (const part of diffLines(source, revision.content)) {
      const count = part.count ?? 0;
      if (part.added) next.push(...Array(count).fill(role));
      else if (part.removed) oldLine += count;
      else {
        next.push(...owners.slice(oldLine, oldLine + count));
        oldLine += count;
      }
    }
    owners = next;
    source = revision.content;
  }
  const regions: ChangeRegion[] = [];
  owners.forEach((role, index) => {
    if (!role) return;
    const last = regions.at(-1);
    if (last?.role === role && last.end === index) last.end = index + 1;
    else regions.push({ start: index + 1, end: index + 1, kind: 'added', role });
  });
  return regions;
}

export function evaluationLabel(state: LabState, id: string): string {
  const fixed = state.experiment?.evaluation_cases.find((c) => c.id === id);
  if (fixed) return fixed.label;
  const suite = Object.values(state.artifacts).find((a) => a.type === 'test_suite');
  const index = /^generated-(\d+)$/.exec(id);
  return index
    ? (safeJson<{ cases: { label: string }[] }>(suite?.content ?? '')?.cases[Number(index[1]) - 1]
        ?.label ?? id)
    : id;
}

export const artifactName = (type: string) =>
  (
    ({
      original_source: 'Source',
      specification: 'Requirements',
      execution_plan: 'Plan',
      analysis: 'Analysis',
      defect_hypothesis: 'Diagnosis',
      patch: 'Patch',
      code_revision: 'Code',
      test_suite: 'Tests',
      counterexample: 'Counterexample',
      review_finding: 'Review',
      evaluation_result: 'Checks',
      benchmark_result: 'Benchmark',
      final_explanation: 'Summary',
    }) as Record<string, string>
  )[type] ?? type.replaceAll('_', ' ');

export const languageName = (value: string) =>
  (
    ({
      python: 'Python',
      javascript: 'JavaScript',
      typescript: 'TypeScript',
      sql: 'SQL',
      lua: 'Lua',
      json: 'JSON',
    }) as Record<string, string>
  )[value] ?? value;

export const displayText = (value: string) =>
  value.replace(/\boriginal source\b/gi, 'source').replace(/\bcurated sources?\b/gi, 'source');

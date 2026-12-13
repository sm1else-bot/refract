import { describe, expect, it } from 'vitest';
import capture from '../../fixtures/flagship.events.json';
import { reconstruct } from '../src/lib/state';
import {
  changedRegions,
  streamedFields,
  pipelineStages,
  taskStatus,
  verificationForTask,
} from '../src/lib/presentation';
import type { LabEvent } from '../src/lib/types';

describe('primary execution presentation', () => {
  it('attributes inserted lines without marking unchanged shifted lines', () => {
    expect(changedRegions('a\nb\nc\n', 'a\nnew\nb\nc\n')).toEqual({
      added: 1,
      removed: 0,
      regions: [{ start: 2, end: 2, kind: 'added' }],
    });
    const result = changedRegions('a\nremove\nb\n', 'a\nb\n');
    expect(result.added).toBe(0);
    expect(result.removed).toBe(1);
    expect(result.regions).toEqual([{ start: 2, end: 2, kind: 'removed' }]);
  });
  it('decodes only received JSON string content including fragmented escapes', () => {
    expect(streamedFields('{"summary":"Found a bug","content":"Line 1\\nLine', 'content')).toEqual([
      'Line 1\nLine',
    ]);
    expect(streamedFields('{"content":"quote: \\"safe\\" and \\u00e9', 'content')).toEqual([
      'quote: "safe" and é',
    ]);
    expect(streamedFields('{"content":"done\\u0', 'content')).toEqual(['done']);
    expect(streamedFields('{"tasks":[{"objective":"one"},{"objective":"tw', 'objective')).toEqual([
      'one',
      'tw',
    ]);
    expect(streamedFields('{"summary":', 'summary')).toEqual([]);
  });
  it('groups independent tasks and preserves actual retry and revision instances', () => {
    const lab = reconstruct(capture.events as LabEvent[]);
    const stages = pipelineStages(lab);
    expect(stages.map((s) => s.tasks.map((t) => t.role))).toEqual([
      ['planner'],
      ['debugger', 'reviewer'],
      ['programmer'],
      ['verification'],
      ['programmer'],
      ['verification'],
    ]);
    expect(stages.flatMap((s) => s.tasks).every((t) => t.role !== 'experiment')).toBe(true);
    expect(stages[4].tasks[0].id).toBe('revision-1');
  });
  it('keeps failed evaluation receipts visible and never promotes fixture trust', () => {
    const lab = reconstruct(capture.events as LabEvent[]);
    const first = lab.tasks['verify-1'];
    expect(taskStatus(lab, first)).toBe('Checks failed');
    expect(verificationForTask(lab, first)?.environment).toBe('deterministic_test');
    expect(taskStatus(lab, lab.tasks['verify-2'])).toBe('Complete');
  });
});

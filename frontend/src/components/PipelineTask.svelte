<script lang="ts">
  import {
    ChevronDown,
    Check,
    LoaderCircle,
    X,
    ArrowUpRight,
    GitBranch,
    Code2,
    ScanSearch,
    ShieldCheck,
    FlaskConical,
    FileCode2,
    Circle,
    RotateCcw,
  } from '@lucide/svelte';
  import { slide } from 'svelte/transition';
  import {
    identity,
    taskArtifacts,
    taskStatus,
    streamedFields,
    safeJson,
    verificationForTask,
    evaluationLabel,
  } from '../lib/presentation';
  import type { LabState, Task, Artifact } from '../lib/types';
  import VerificationResult from './VerificationResult.svelte';

  let {
    task,
    lab,
    expanded,
    ontoggle,
    onrevision,
  }: {
    task: Task;
    lab: LabState;
    expanded: boolean;
    ontoggle: () => void;
    onrevision: (artifact: Artifact) => void;
  } = $props();
  let agent = $derived(identity(task.role));
  let artifacts = $derived(taskArtifacts(lab, task.id));
  let busy = $derived(['running', 'awaiting_verification'].includes(task.status));
  let report = $derived(verificationForTask(lab, task));
  let plan = $derived(
    safeJson<{
      tasks: { id: string; role: string; objective: string }[];
      completion_criteria: string;
    }>(artifacts.find((a) => a.type === 'execution_plan')?.content ?? ''),
  );
  let streamedSummary = $derived(streamedFields(task.output, 'summary')[0] ?? '');
  let streamedContent = $derived(streamedFields(task.output, 'content')[0] ?? '');
  const icons: Record<string, typeof Circle> = {
    planner: GitBranch,
    programmer: Code2,
    syntax_fixer: Code2,
    documentarian: FileCode2,
    optimizer: ScanSearch,
    test_engineer: FlaskConical,
    debugger: ScanSearch,
    reviewer: ShieldCheck,
    verification: FlaskConical,
  };
  let Icon = $derived(icons[task.role] ?? Circle);
  let retry = $derived(task.id.includes('attempt-'));
  let revision = $derived(task.id.startsWith('revision-'));
  let reduced = $state(false);
  $effect(() => {
    reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  });
</script>

<article
  class="p-agent"
  class:p-agent-active={busy}
  class:p-agent-failed={task.status === 'failed'}
  style={`--agent:${agent.color}`}
  data-task-id={task.id}
  data-task-status={task.status}
>
  <button
    class="p-agent-head"
    aria-expanded={expanded}
    aria-controls={`output-${task.id}`}
    onclick={ontoggle}
  >
    <span class="p-agent-icon"><Icon size={18} strokeWidth={1.5} /></span>
    <span class="p-agent-title">
      <strong>
        {agent.name}{#if revision}<span class="p-invocation">Revision</span>{:else if retry}<span
            class="p-invocation"
          >
            Retry
          </span>{/if}
      </strong>
    </span>
    <span class="p-agent-state" aria-label={taskStatus(lab, task)} title={taskStatus(lab, task)}>
      {#if busy}<LoaderCircle
          size={12}
          class="p-spinner"
        />{:else if task.status === 'completed'}<Check
          size={12}
        />{:else if task.status === 'failed'}<X size={12} />{/if}
    </span>
    <ChevronDown size={13} class={expanded ? 'p-chevron-open' : ''} />
  </button>
  {#if expanded}<div
      id={`output-${task.id}`}
      class="p-agent-content"
      transition:slide={{ duration: reduced ? 0 : 180 }}
    >
      {#if report}<VerificationResult
          {report}
          labels={Object.fromEntries(report.cases.map((c) => [c.id, evaluationLabel(lab, c.id)]))}
          experiment={lab.experiment ?? undefined}
        />
      {:else if plan}
        <div class="p-plan">
          {#each plan.tasks as planned}<div class="p-plan-item">
              <i style={`background:${identity(planned.role).color}`}></i><span>
                <strong>{identity(planned.role).name}</strong>
              </span>
            </div>{/each}
        </div>
      {:else if artifacts.length}
        {#each artifacts as artifact}<div class="p-agent-result">
            <p class="p-result-summary">{artifact.summary}</p>
            {#if artifact.type === 'code_revision'}<div class="p-revision-produced">
                <Code2 size={14} /><button onclick={() => onrevision(artifact)}>
                  View code <ArrowUpRight size={12} />
                </button>
              </div>{:else if artifact.type === 'test_suite'}<div class="p-revision-produced">
                <FlaskConical size={14} /><span>
                  {safeJson<{ cases: unknown[] }>(artifact.content)?.cases.length ?? ''} tests
                </span><button onclick={() => onrevision(artifact)}>
                  View tests <ArrowUpRight size={12} />
                </button>
              </div>{:else}<div class="p-prose">
                {#each artifact.content.split('\n\n') as paragraph}<p>{paragraph}</p>{/each}
              </div>{/if}
          </div>{/each}
      {:else if task.output}
        <div class="p-stream" aria-live="polite" aria-atomic="false">
          {#if streamedSummary}<p class="p-result-summary">
              {streamedSummary}
            </p>{/if}{#if task.role !== 'planner' && streamedContent}{#if ['syntax_fixer', 'programmer', 'optimizer', 'test_engineer', 'documentarian'].includes(task.role)}
              <pre class="p-code-output">{streamedContent}</pre>{:else}<p class="p-prose">
                {streamedContent}
              </p>{/if}{/if}{#if busy}<span
              class="p-stream-cursor"
              aria-label="Receiving task output"
            ></span>{/if}
        </div>
      {:else}<p class="p-waiting">
          {busy
            ? task.role === 'verification'
              ? 'Checking…'
              : 'Working…'
            : task.status === 'cancelled'
              ? 'Stopped'
              : 'Waiting'}
        </p>{/if}
      {#if task.error}<div class="p-task-error">
          <X size={13} />
          <p>{task.error_detail ?? task.error.replaceAll('_', ' ')}</p>
        </div>{/if}
    </div>{/if}
</article>

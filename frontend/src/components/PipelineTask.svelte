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
  let objectives = $derived(streamedFields(task.output, 'objective'));
  const icons: Record<string, typeof Circle> = {
    planner: GitBranch,
    programmer: Code2,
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
      </strong><small>{task.objective}</small>
    </span>
    <span class="p-agent-state">
      {#if busy}<LoaderCircle
          size={12}
          class="p-spinner"
        />{:else if task.status === 'completed'}<Check
          size={12}
        />{:else if task.status === 'failed'}<X size={12} />{/if}{taskStatus(lab, task)}
    </span>
    <ChevronDown size={13} class={expanded ? 'p-chevron-open' : ''} />
  </button>
  {#if expanded}<div
      id={`output-${task.id}`}
      class="p-agent-content"
      transition:slide={{ duration: reduced ? 0 : 180 }}
    >
      {#if report}<VerificationResult {report} experiment={lab.experiment ?? undefined} />
      {:else if plan}
        <div class="p-plan">
          <span class="p-output-label">EXECUTION PLAN</span>{#each plan.tasks as planned}<div
              class="p-plan-item"
            >
              <i style={`background:${identity(planned.role).color}`}></i><span>
                <strong>{identity(planned.role).name}</strong>
                <p>{planned.objective}</p>
              </span>
            </div>{/each}
          <p class="p-plan-criteria">{plan.completion_criteria}</p>
        </div>
      {:else if artifacts.length}
        {#each artifacts as artifact}<div class="p-agent-result">
            <span class="p-output-label">{artifact.type.replaceAll('_', ' ')}</span>
            <p class="p-result-summary">{artifact.summary}</p>
            {#if artifact.type === 'code_revision'}<div class="p-revision-produced">
                <Code2 size={14} /><span>New implementation preserved</span><button
                  onclick={() => onrevision(artifact)}
                >
                  View revision <ArrowUpRight size={12} />
                </button>
              </div>{:else if artifact.type === 'test_suite'}<pre
                class="p-code-output">{artifact.content}</pre>{:else}<div class="p-prose">
                {#each artifact.content.split('\n\n') as paragraph}<p>{paragraph}</p>{/each}
              </div>{/if}
          </div>{/each}
      {:else if task.output}
        <div class="p-stream" aria-live="polite" aria-atomic="false">
          <span class="p-output-label">
            {busy ? 'RECEIVING OUTPUT' : 'RETURNED OUTPUT'}
          </span>{#if streamedSummary}<p class="p-result-summary">
              {streamedSummary}
            </p>{/if}{#if task.role === 'planner'}{#each objectives as objective}<p
                class="p-plan-preview"
              >
                {objective}
              </p>{/each}{:else if streamedContent}{#if ['programmer', 'optimizer', 'test_engineer'].includes(task.role)}<span
                class="p-draft-label"
              >
                Draft · not applied to source
              </span>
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
              ? 'Waiting for isolated evaluation.'
              : 'Waiting for the provider’s first response.'
            : task.status === 'cancelled'
              ? 'This task did not finish.'
              : 'Waiting for its dependencies.'}
        </p>{/if}
      {#if task.error}<div class="p-task-error">
          <X size={13} />
          <p>{task.error_detail ?? task.error.replaceAll('_', ' ')}</p>
        </div>{/if}
      {#if task.elapsed_ms !== undefined || task.usage?.total_tokens !== undefined || (task.model && !task.mock)}<div
          class="p-agent-foot"
        >
          <span>
            {task.elapsed_ms !== undefined
              ? `${(task.elapsed_ms / 1000).toFixed(2)} s`
              : ''}{#if task.usage?.total_tokens !== undefined}<i>
                ·
              </i>{task.usage.total_tokens.toLocaleString()} tokens{/if}
          </span>{#if task.model && !task.mock}<span>{task.model}</span>{/if}
        </div>{/if}
    </div>{/if}
</article>

<script lang="ts">
  import { sitePath } from '../lib/paths';
  import { getContext, onMount, onDestroy, tick } from 'svelte';
  import {
    Play,
    Square,
    ChevronDown,
    ArrowUpRight,
    ArrowRight,
    Copy,
    Check,
    GitBranch,
    Network,
    Code2,
    X,
    FileCode2,
  } from '@lucide/svelte';
  import { SESSION, type ExecutionSession } from '../lib/session.svelte';
  import {
    pipelineStages,
    identity,
    changedRegions,
    revisionAttribution,
    languageName,
  } from '../lib/presentation';
  import type { Artifact } from '../lib/types';
  import PipelineTask from '../components/PipelineTask.svelte';
  import Select from '../components/Select.svelte';
  import PlaybackControls from '../components/PlaybackControls.svelte';

  let { active, navigate }: { active: boolean; navigate: (path: string) => void } = $props();
  const session = getContext<ExecutionSession>(SESSION);
  let CodeEditor = $state<typeof import('../components/Editor.svelte').default>();
  let split = $state(44);
  let frame: HTMLElement;
  let feed: HTMLDivElement;
  let expanded = $state<Record<string, boolean>>({});
  let following = $state(true);
  let previousSequence = -1;
  let manualScrollUntil = 0;
  let previousRun = '';
  let objectiveOpen = $state(false);

  let copied = $state(false);
  let copyTimer: ReturnType<typeof setTimeout> | undefined;
  onDestroy(() => {
    if (copyTimer) clearTimeout(copyTimer);
  });
  $effect(() => {
    session.source;
    if (copyTimer) clearTimeout(copyTimer);
    copied = false;
  });
  let lab = $derived(session.lab);
  let stages = $derived(pipelineStages(lab));
  let tasks = $derived(stages.flatMap((stage) => stage.tasks));
  let latestDepth = $derived(Math.max(0, ...tasks.map((task) => task.depth)));
  let revision = $derived(session.revision);
  let selectedTest = $derived(session.selectedTest);
  let attribution = $derived(revision ? revisionAttribution(lab, revision) : []);
  let contributors = $derived([...new Set(attribution.map((region) => region.role!))]);
  let parent = $derived(
    revision?.parents.map((id) => lab.artifacts[id]).find((a) => a?.type === 'code_revision'),
  );
  let changes = $derived(
    revision
      ? changedRegions(parent?.content ?? session.originalSource, revision.content)
      : { added: 0, removed: 0, regions: [] },
  );
  let author = $derived(
    identity(lab.tasks[revision?.producing_task_id ?? '']?.role ?? 'programmer'),
  );
  onMount(() => {
    void import('../components/Editor.svelte').then((module) => (CodeEditor = module.default));
  });
  $effect(() => {
    const sequence = lab.sequence;
    if (lab.runId !== previousRun) {
      previousRun = lab.runId;
      expanded = {};
      following = true;
      previousSequence = -1;
    }
    if (active && following && sequence !== previousSequence) {
      void tick().then(() => {
        if (!feed) return;
        const behavior = matchMedia('(prefers-reduced-motion: reduce)').matches
          ? 'instant'
          : 'smooth';
        if (['completed', 'failed', 'cancelled'].includes(lab.status))
          feed.scrollTo({ top: feed.scrollHeight, behavior });
        else {
          const live = feed.querySelector<HTMLElement>(
            '[data-task-status="running"], [data-task-status="awaiting_verification"]',
          );
          if (live) {
            const top = live.offsetTop - feed.offsetTop;
            if (
              top < feed.scrollTop ||
              top + Math.min(live.offsetHeight, feed.clientHeight) >
                feed.scrollTop + feed.clientHeight
            )
              feed.scrollTo({ top: Math.max(0, top - 30), behavior });
          }
        }
      });
    }
    if (active) previousSequence = sequence;
  });
  function viewRevision(artifact: Artifact) {
    session.sourceSelection = artifact.type === 'test_suite' ? `test:${artifact.id}` : artifact.id;
  }
  function scrollChanged() {
    if (Date.now() < manualScrollUntil)
      following = feed.scrollHeight - feed.scrollTop - feed.clientHeight < 80;
  }
  function follow() {
    following = true;
    feed.scrollTo({ top: feed.scrollHeight, behavior: 'smooth' });
  }
  async function copy() {
    try {
      if (copyTimer) clearTimeout(copyTimer);
      const source = session.source;
      await navigator.clipboard.writeText(source);
      if (source !== session.source) return;
      copied = true;
      copyTimer = setTimeout(() => (copied = false), 1500);
    } catch {
      session.error = 'Could not copy code.';
    }
  }
  function resize(event: PointerEvent) {
    const handle = event.currentTarget as HTMLElement;
    handle.setPointerCapture(event.pointerId);
    const move = (e: PointerEvent) => {
      const rect = frame.getBoundingClientRect();
      split = Math.max(30, Math.min(60, ((e.clientX - rect.left) / rect.width) * 100));
    };
    const end = () => {
      handle.removeEventListener('pointermove', move);
      handle.removeEventListener('pointerup', end);
      handle.removeEventListener('pointercancel', end);
    };
    handle.addEventListener('pointermove', move);
    handle.addEventListener('pointerup', end);
    handle.addEventListener('pointercancel', end);
  }
  function resizeKey(e: KeyboardEvent) {
    if (e.key === 'Home') {
      split = 44;
      e.preventDefault();
    } else if (['ArrowLeft', 'ArrowRight'].includes(e.key)) {
      split = Math.max(30, Math.min(60, split + (e.key === 'ArrowRight' ? 1 : -1)));
      e.preventDefault();
    }
  }

  let programOptions = $derived(
    session.experiments.map((e) => ({
      value: e.id,
      label: e.title,
      detail: languageName(e.language),
    })),
  );
  let revisionOptions = $derived([
    ...(selectedTest ? [{ value: `test:${selectedTest.id}`, label: 'Tests' }] : []),
    ...session.allRevisions.map((item, index) => ({
      value: item.id,
      label: `${index + 1} · ${identity(lab.tasks[item.producing_task_id]?.role ?? 'programmer').name}`,
    })),
  ]);
</script>

<div class="primary-app" data-replay-paused={session.mode === 'recorded' && !session.playing}>
  <header class="p-toolbar">
    <a
      class="p-brand"
      href={sitePath('/')}
      aria-label="REFRACT home"
      onclick={(event) => {
        event.preventDefault();
        session.restart();
      }}
    >
      <svg width="27" height="31" viewBox="0 0 27 31" fill="none" aria-hidden="true">
        <path
          d="M3 3h8l13 12.5L11 28H3l13-12.5L3 3Z"
          stroke="currentColor"
          stroke-width="1.3"
        /><path d="M3 3v25M11 3v25" stroke="currentColor" stroke-width="1.1" />
      </svg><span>REFRACT</span>
    </a>
    <span class="p-toolbar-divider"></span>
    <div class="p-program-picker">
      <Select
        label="Program"
        value={session.experiment?.id ?? ''}
        options={programOptions}
        placeholder="Program"
        dark
        disabled={session.loading || session.isRunning}
        onchange={(value) => session.selectExperiment(value)}
      />
    </div>
    <a
      class="p-lab-link"
      href={sitePath('/lab')}
      onclick={(event) => {
        event.preventDefault();
        navigate('/lab');
      }}
    >
      <Network size={14} />Execution Lab <ArrowUpRight size={12} />
    </a>
    <a
      class="p-provenance"
      href="https://github.com/sm1else-bot/refract"
      target="_blank"
      rel="noreferrer"
    >
      GitHub <ArrowUpRight size={12} />
    </a>
  </header>
  {#if session.error}<div class="p-error" role="alert">
      <span>{session.error}</span><button
        aria-label="Dismiss error"
        onclick={() => (session.error = '')}
      >
        <X size={14} />
      </button>
    </div>{/if}
  <main
    class="p-workspace"
    bind:this={frame}
    style={`grid-template-columns:minmax(350px,${split}fr) 5px minmax(480px,${100 - split}fr)`}
  >
    <section class="p-source" aria-label="Source code">
      <div class="p-panel-heading">
        <span><Code2 size={15} />{selectedTest ? 'TESTS' : 'SOURCE'}</span>
      </div>
      <div class="p-source-intro">
        <h1 class="visually-hidden">{session.experiment?.title ?? ''}</h1>
        <button
          class="p-text-button"
          onclick={() => (objectiveOpen = !objectiveOpen)}
          aria-expanded={objectiveOpen}
        >
          Requirements <ChevronDown size={12} />
        </button>
        {#if objectiveOpen}<ul class="p-requirements">
            {#each session.experiment?.requirements ?? [] as requirement}<li>
                {requirement}
              </li>{/each}
          </ul>{/if}
      </div>
      <div class="p-file-toolbar">
        <span class="p-file-name">
          <FileCode2 size={13} />{selectedTest
            ? 'tests.json'
            : (session.experiment?.id ?? 'source').replaceAll('-', '_') +
              '.' +
              (
                {
                  python: 'py',
                  javascript: 'js',
                  typescript: 'ts',
                  sql: 'sql',
                  lua: 'lua',
                } as Record<string, string>
              )[session.experiment?.language ?? 'python']}
        </span>
        <div class="p-revision-segment">
          <button
            class:p-selected={session.sourceSelection === 'original' ||
              !session.allRevisions.length}
            onclick={() => (session.sourceSelection = 'original')}
          >
            Before
          </button>
          <button
            disabled={!session.allRevisions.length}
            class:p-selected={!!revision && !selectedTest}
            onclick={() => (session.sourceSelection = 'latest')}
          >
            After
          </button>
        </div>
        {#if session.allRevisions.length}<div class="p-revision-picker">
            <Select
              label="Revision"
              value={selectedTest ? `test:${selectedTest.id}` : (revision?.id ?? '')}
              options={revisionOptions}
              placeholder="Revisions"
              dark
              compact
              onchange={(value) => (session.sourceSelection = value)}
            />
          </div>{/if}
        <button
          class="p-icon-button"
          aria-label={copied ? 'Copied' : 'Copy code'}
          title={copied ? 'Copied' : 'Copy code'}
          onclick={copy}
        >
          {#if copied}<Check size={14} />{:else}<Copy size={14} />{/if}
        </button>
      </div>
      <div
        class="p-primary-editor"
        data-displayed-revision={selectedTest?.id ?? revision?.id ?? 'original'}
      >
        {#if CodeEditor}<CodeEditor
            source={session.source}
            language={selectedTest ? 'json' : session.experiment?.language}
            original={parent?.content ?? session.originalSource}
            {active}
            dark
            highlight={selectedTest
              ? {
                  regions: [
                    {
                      start: 1,
                      end: session.source.split('\n').length,
                      kind: 'added',
                      role: 'test_engineer',
                    },
                  ],
                  role: 'test_engineer',
                  label: 'Test Generator',
                }
              : revision
                ? {
                    regions: attribution,
                    role: lab.tasks[revision.producing_task_id]?.role ?? 'programmer',
                    label: author.name,
                  }
                : undefined}
            followChanges={session.sourceSelection === 'latest'}
            readOnly
          />{:else}<pre>{session.source}</pre>{/if}
      </div>
      {#if revision || selectedTest}<div class="p-contributors" aria-label="Source contributions">
          {#if selectedTest}<span style="--agent:#4ade80">
              <i></i>Test Generator
            </span>{:else}{#each contributors as role}<span
                style={`--agent:${identity(role).color}`}
              >
                <i></i>{identity(role).name}
              </span>{/each}<span class="p-diff-count">
              <b>+{changes.added}</b><em>−{changes.removed}</em>
            </span>{/if}
        </div>{/if}
      <div class="p-source-controls">
        <span class="p-language-label">
          {selectedTest ? 'JSON' : languageName(session.experiment?.language ?? '')}
        </span>
        {#if session.isRunning}<button class="p-run p-stop" onclick={() => session.cancel()}>
            <Square size={13} />Stop
          </button>{:else}<button
            class="p-run"
            disabled={session.loading || session.switching || session.playing}
            onclick={() => {
              following = true;
              session.run();
            }}
          >
            <Play size={13} fill="currentColor" />Run<ArrowRight size={15} />
          </button>{/if}
      </div>
    </section>
    <!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions -->
    <div
      class="p-divider"
      role="separator"
      tabindex="0"
      aria-label="Resize source and pipeline"
      aria-orientation="vertical"
      aria-valuenow={split}
      aria-valuemin="30"
      aria-valuemax="60"
      onpointerdown={resize}
      onkeydown={resizeKey}
      ondblclick={() => (split = 44)}
    ></div>
    <section class="p-pipeline" aria-label="Agent pipeline">
      <div class="p-panel-heading">
        <span><GitBranch size={15} />AGENTS</span><span class="p-pipeline-status" role="status">
          <i class:p-status-active={session.playing || session.isRunning}></i>{session.statusLabel}
        </span>
      </div>
      <div
        class="p-feed"
        role="log"
        aria-label="Task execution feed"
        aria-live="off"
        bind:this={feed}
        onscroll={scrollChanged}
        onwheel={(event) => {
          manualScrollUntil = Date.now() + 1500;
          if (event.deltaY < 0) following = false;
        }}
        onpointerdown={(event) => {
          if (event.target === feed) manualScrollUntil = Date.now() + 1500;
        }}
      >
        {#if !tasks.length}<div class="p-idle" aria-hidden="true">
            <GitBranch size={25} strokeWidth={1} />
          </div>{:else}
          {#each stages as stage, index (stage.depth)}<div
              class="p-stage"
              class:p-stage-parallel={stage.tasks.length > 1}
            >
              <div class="p-stage-rail">
                <span>{String(index + 1).padStart(2, '0')}</span><i></i>
              </div>
              <div class="p-stage-body">
                <div class="p-stage-tasks">
                  {#each stage.tasks as task (task.id)}<PipelineTask
                      {task}
                      {lab}
                      expanded={expanded[task.id] ??
                        (['running', 'awaiting_verification'].includes(task.status) ||
                          task.depth === latestDepth)}
                      ontoggle={() =>
                        (expanded = {
                          ...expanded,
                          [task.id]: !(
                            expanded[task.id] ??
                            (['running', 'awaiting_verification'].includes(task.status) ||
                              task.depth === latestDepth)
                          ),
                        })}
                      onrevision={viewRevision}
                    />{/each}
                </div>
              </div>
            </div>{/each}
        {/if}
      </div>
      {#if !following && (session.playing || session.isRunning)}<button
          class="p-follow"
          aria-label="Follow active agent"
          title="Follow active agent"
          onclick={follow}
        >
          <ArrowRight size={14} />
        </button>{/if}
    </section>
  </main>
  <footer class="p-playback"><PlaybackControls {session} dark /></footer>
</div>

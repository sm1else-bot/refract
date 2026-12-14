<script lang="ts">
  import { sitePath } from '../lib/paths';
  import { getContext, onMount, tick } from 'svelte';
  import {
    Play,
    Pause,
    Square,
    RotateCcw,
    SkipForward,
    ChevronDown,
    ArrowUpRight,
    ArrowRight,
    Copy,
    Check,
    GitBranch,
    Network,
    Code2,
    Clock3,
    X,
    MoveRight,
    ShieldCheck,
    FileCode2,
  } from '@lucide/svelte';
  import { SESSION, type ExecutionSession } from '../lib/session.svelte';
  import { pipelineStages, identity, changedRegions, revisionAttribution } from '../lib/presentation';
  import { elapsed, readable } from '../lib/state';
  import type { Artifact } from '../lib/types';
  import PipelineTask from '../components/PipelineTask.svelte';

  let { active, navigate }: { active: boolean; navigate: (path: string) => void } = $props();
  const session = getContext<ExecutionSession>(SESSION);
  let CodeEditor = $state<typeof import('../components/Editor.svelte').default>();
  let split = $state(44);
  let frame: HTMLElement;
  let feed: HTMLDivElement;
  let expanded = $state<Record<string, boolean>>({});
  let following = $state(true);
  let previousTaskCount = 0;
  let previousSequence = -1;
  let manualScrollUntil = 0;
  let previousRun = '';
  let objectiveOpen = $state(false);

  let copied = $state(false);
  let lab = $derived(session.lab);
  let stages = $derived(pipelineStages(lab));
  let tasks = $derived(stages.flatMap((stage) => stage.tasks));
  let latestDepth = $derived(Math.max(0, ...tasks.map((task) => task.depth)));
  let revision = $derived(session.revision);
  let selectedTest = $derived(session.selectedTest);
  let attribution = $derived(revision ? revisionAttribution(lab, revision) : []);
  let contributors = $derived([...new Set(attribution.map(region => region.role!))]);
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
  let completed = $derived(tasks.filter((t) => t.status === 'completed').length);
  let model = $derived([...tasks].reverse().find((task) => task.model)?.model);
  let hasVerification = $derived(Object.keys(lab.evaluations).length > 0);
  let latestEvaluation = $derived(Object.values(lab.evaluations).at(-1));
  let status = $derived(
    session.loading
      ? 'Preparing experiment'
      : session.isRunning
        ? 'Pipeline running'
        : session.playing
          ? 'Playing recording'
          : lab.status === 'cancelled'
            ? 'Execution cancelled'
            : lab.status === 'failed'
              ? 'Execution incomplete'
              : lab.outcome === 'evaluation_unavailable'
                ? 'Evaluation unavailable'
                : lab.outcome === 'fixture_completed'
                  ? 'Replay complete'
                  : session.cursor === 0
                    ? 'Ready to run'
                    : session.recording && session.cursor >= session.recording.events.length ? (lab.outcome === 'browser_reported_pass' ? 'All checks passed' : lab.outcome === 'failed_verification' ? 'Checks failed' : readable(lab.outcome))
                    : session.mode === 'recorded'
                      ? 'Recording paused'
                      : lab.outcome === 'browser_reported_pass' ? 'All checks passed' : readable(lab.outcome || lab.status),
  );
  let provenance = $derived(
    session.mode === 'recorded'
      ? session.isFixtureRecording
        ? 'Recorded fixture'
        : 'Recorded run'
      : session.config.mode === 'development_fixture'
        ? 'Development fixture'
        : 'Live inference',
  );

  onMount(() => {
    void import('../components/Editor.svelte').then((module) => (CodeEditor = module.default));
  });
  $effect(() => {
    const sequence = lab.sequence;
    if (lab.runId !== previousRun) {
      previousRun = lab.runId;
      expanded = {};
      previousTaskCount = 0;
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
    previousTaskCount = tasks.length;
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
      await navigator.clipboard.writeText(session.source);
      copied = true;
      setTimeout(() => (copied = false), 1500);
    } catch {
      session.error = 'Clipboard access is unavailable.';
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
</script>

<div class="primary-app" data-replay-paused={session.mode === 'recorded' && !session.playing}>
  <header class="p-toolbar">
    <a
      class="p-brand"
      href={sitePath('/')}
      aria-label="REFRACT home"
      onclick={(e) => {
        e.preventDefault();
      }}
    >
      <svg width="27" height="31" viewBox="0 0 27 31" fill="none" aria-hidden="true">
        <path
          d="M3 3h8l13 12.5L11 28H3l13-12.5L3 3Z"
          stroke="currentColor"
          stroke-width="1.3"
        /><path d="M3 3v25M11 3v25" stroke="currentColor" stroke-width="1.1" />
      </svg><span>REFRACT<small>2.0</small></span>
    </a>
    <span class="p-toolbar-divider"></span>
    <div class="p-experiment-selector">
      <label for="primary-experiment">PROGRAM</label><select
        id="primary-experiment"
        aria-label="Experiment"
        disabled={session.isRunning}
        value={session.experiment?.id}
        onchange={(e) => session.selectExperiment(e.currentTarget.value)}
      >
        {#each session.experiments as experiment}<option value={experiment.id}>
            {experiment.title}
          </option>{/each}
      </select>
    </div>
    <span class="p-model-label">
      {session.config.mode === 'development_fixture'
        ? 'Mock provider'
        : (model ?? session.config.model ?? 'Provider pending')}
    </span>
    <a
      class="p-lab-link"
      href={sitePath('/lab')}
      onclick={(e) => {
        e.preventDefault();
        navigate('/lab');
      }}
    >
      <Network size={14} />Execution Lab <ArrowUpRight size={12} />
    </a>
    <a class="p-provenance" href="https://github.com/sm1else-bot/refract" target="_blank" rel="noreferrer">GitHub <ArrowUpRight size={12} /></a>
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
        <span><Code2 size={15} />SOURCE</span><span class="p-source-state">
          {selectedTest ? 'GENERATED TESTS' : revision
            ? `REVISION ${session.allRevisions.indexOf(revision) + 1}`
            : 'ORIGINAL SOURCE'}<i class:p-source-changed={!!revision}></i>
        </span>
      </div>
      <div class="p-source-intro">
        <h1>{session.experiment?.title ?? 'Preparing your experiment'}</h1>
        <button
          class="p-text-button"
          onclick={() => (objectiveOpen = !objectiveOpen)}
          aria-expanded={objectiveOpen}
        >
          {objectiveOpen ? 'Hide requirements' : 'View requirements'}<ChevronDown size={12} />
        </button>{#if objectiveOpen}<ul class="p-requirements">
            {#each session.experiment?.requirements ?? [] as requirement}<li>
                {requirement}
              </li>{/each}
          </ul>{/if}
      </div>
      <div class="p-file-toolbar">
        <span class="p-file-name"><FileCode2 size={13} />{selectedTest ? 'generated_tests.json' : (session.experiment?.id ?? 'source').replaceAll('-', '_') + '.' + ({python:'py',javascript:'js',typescript:'ts',sql:'sql',lua:'lua'} as Record<string,string>)[session.experiment?.language ?? 'python']}</span>
        <div class="p-revision-segment">
          <button
            class:p-selected={session.sourceSelection === 'original'}
            onclick={() => (session.sourceSelection = 'original')}
          >
            Original
          </button><button
            class:p-selected={session.sourceSelection === 'latest'}
            onclick={() => (session.sourceSelection = 'latest')}
          >
            Latest
          </button>
        </div>
        {#if session.allRevisions.length}<select
            class="p-history"
            aria-label="Revision history"
            value={selectedTest ? `test:${selectedTest.id}` : revision?.id ?? 'original'}
            onchange={(e) => (session.sourceSelection = e.currentTarget.value)}
          >
            {#if selectedTest}<option value={`test:${selectedTest.id}`}>Generated tests</option>{/if}
            <option value="original">
              Original
            </option>{#each session.allRevisions as item, index}<option value={item.id}>
                Revision {index + 1} · {identity(lab.tasks[item.producing_task_id]?.role ?? 'programmer').name}
              </option>{/each}
          </select>{/if}<button class="p-icon-button" aria-label="Copy source code" onclick={copy}>
          {#if copied}<Check size={14} />{:else}<Copy size={14} />{/if}
        </button>
      </div>
      <div class="p-primary-editor" data-displayed-revision={revision?.id ?? 'original'}>
        {#if CodeEditor}<CodeEditor
            source={session.source}
            language={selectedTest ? 'json' : session.experiment?.language}
            original={parent?.content ?? session.originalSource}
            {active}
            dark
            highlight={selectedTest ? {regions:[{start:1,end:session.source.split('\n').length,kind:'added',role:'test_engineer'}],role:'test_engineer',label:'Test Generator'} : revision
              ? {
                  regions: attribution,
                  role: lab.tasks[revision.producing_task_id]?.role ?? 'programmer',
                  label: author.name,
                }
              : undefined}
            followChanges={session.sourceSelection === 'latest'}
            readOnly={true}
          />{:else}<pre>{session.source}</pre>{/if}
      </div>
      <div class="p-change-strip">
        {#if selectedTest}<span class="p-author" style="--agent:#4ade80"><i></i>Test Generator<span>Generated cases</span></span>
        {:else if revision}<span class="p-author" style={`--agent:${author.color}`}>
            <i></i>{author.name}<span>Revision {session.allRevisions.indexOf(revision) + 1}</span>
          </span><span class="p-diff-count">
            <b>+{changes.added}</b><em>−{changes.removed}</em>
          </span>{:else}<span class="p-source-caption">
            Curated source <i>·</i> original preserved
          </span><span class="p-source-caption">
            {session.source.split('\n').length} lines
          </span>{/if}
      </div>
      {#if contributors.length && !selectedTest}<div class="p-contributors" aria-label="Source contributions">
        {#each contributors as role}<span style={`--agent:${identity(role).color}`}><i></i>{identity(role).name}</span>{/each}
      </div>{/if}
      <div class="p-source-controls">
        <div class="p-language">
          <span class="p-python-dot"></span><select aria-label="Programming language">
            <option>{selectedTest ? 'json' : session.experiment?.language ?? 'python'}</option>
          </select>
        </div>
        <button class="p-reset" onclick={() => session.resetSource()} disabled={session.isRunning}>
          <RotateCcw size={13} />Reset
        </button>{#if session.isRunning}<button
            class="p-run p-stop"
            onclick={() => session.cancel()}
          >
            <Square size={13} />Stop Pipeline
          </button>{:else}<button
            class="p-run"
            disabled={session.loading}
            onclick={() => session.runLive()}
          >
            <Play size={13} fill="currentColor" />{session.starting
              ? 'Starting…'
              : session.config.mode === 'archive' ? (session.playing ? 'Pause Recording' : 'Play Recording') : 'Run Pipeline'}<ArrowRight size={15} />
          </button>{/if}
      </div>
    </section>
    <!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions (keyboard-operable WAI-ARIA window splitter) -->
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
        <span><GitBranch size={15} />AGENT PIPELINE</span><span class="p-pipeline-status">
          <i class:p-status-active={session.isRunning || session.playing}></i>{status}
        </span>
      </div>
      <div class="p-pipeline-intro">
        <span class="p-task-count">{tasks.length} tasks</span><button
          class="p-replay-button"
          disabled={session.loading || session.isRunning || !session.recording}
          onclick={() => {
            session.restart();
            session.play();
            following = true;
          }}
        >
          <Play size={12} />Replay example
        </button>
      </div>
      <div
        class="p-feed"
        role="log"
        aria-label="Task execution feed"
        aria-live="off"
        bind:this={feed}
        onscroll={scrollChanged}
        onwheel={(e) => {
          manualScrollUntil = Date.now() + 1500;
          if (e.deltaY < 0) following = false;
        }}
        onpointerdown={(e) => {
          if (e.target === feed) manualScrollUntil = Date.now() + 1500;
        }}
      >
        {#if !tasks.length}<div class="p-idle">
            <GitBranch size={23} strokeWidth={1.1} />
            <h3>{session.config.mode === 'archive' ? 'Recording ready.' : 'No execution started.'}</h3>
            <button
              onclick={() => {
                session.restart();
                session.play();
              }}
              class="p-idle-play"
            >
              <Play size={13} fill="currentColor" />Replay recorded {session.isFixtureRecording
                ? 'fixture'
                : 'run'}
            </button>
          </div>
        {:else}
          {#each stages as stage, index (stage.depth)}<div
              class="p-stage"
              class:p-stage-parallel={stage.tasks.length > 1}
            >
              <div class="p-stage-rail">
                <span>{String(index + 1).padStart(2, '0')}</span><i></i>
              </div>
              <div class="p-stage-body">
                {#if stage.tasks.length > 1}<div class="p-parallel-label">
                    <GitBranch size={12} />INDEPENDENT SPECIALISTS
                    <span>Shared input · separate analyses</span>
                  </div>{/if}
                <div class="p-stage-tasks">
                  {#each stage.tasks as task (task.id)}<PipelineTask
                      {task}
                      {lab}
                      expanded={expanded[task.id] ??
                        (['running', 'awaiting_verification'].includes(task.status) ||
                          task.depth === latestDepth ||
                          task.role === 'debugger')}
                      ontoggle={() =>
                        (expanded = {
                          ...expanded,
                          [task.id]: !(
                            expanded[task.id] ??
                            (['running', 'awaiting_verification'].includes(task.status) ||
                              task.depth === latestDepth ||
                              task.role === 'debugger')
                          ),
                        })}
                      onrevision={viewRevision}
                    />{/each}
                </div>
              </div>
            </div>{/each}
          {#if ['completed', 'failed', 'cancelled'].includes(lab.status)}<div class="p-run-outcome">
              <span class="p-outcome-mark">{#if lab.outcome === 'failed_verification' || lab.status === 'failed'}<X size={14} />{:else}<Check size={14} />{/if}</span>
              <div><strong>{status}</strong></div>
            </div>{/if}
        {/if}
      </div>
      {#if !following && (session.isRunning || session.playing)}<button
          class="p-follow"
          onclick={follow}
        >
          Scroll to active task <ArrowRight size={12} />
        </button>{/if}
      <div class="p-pipeline-bottom">
        <span class="p-honesty">
          {lab.mock || session.config.mode === 'development_fixture'
            ? 'Mock inference'
            : (model ??
              session.config.model ?? 'Codestral')}{#if hasVerification && latestEvaluation?.environment === 'deterministic_test'}<i>
              ·
            </i>test-double evaluation{/if}
        </span>
        <div class="p-stats">
          <span><b>{completed}<small>/{tasks.length}</small></b> tasks</span><span>
            <b>{session.allRevisions.length}</b> revisions
          </span>{#if session.hasTokens}<span>
              <b>{session.tokens.toLocaleString()}</b> tokens
            </span>{/if}<span><Clock3 size={12} /><b>{elapsed(lab)}</b></span>
        </div>
      </div>
    </section>
  </main>
  {#if session.mode === 'recorded'}<footer class="p-playback">
      <span class="p-recording-label">
        <span></span>{session.isFixtureRecording ? 'RECORDED FIXTURE' : 'RECORDED RUN'}
      </span>
      <div class="p-playback-buttons">
        <button
          class="p-icon-button"
          aria-label="Restart recording"
          onclick={() => session.restart()}
        >
          <RotateCcw size={13} />
        </button><button
          class="p-play-toggle"
          aria-label={session.playing ? 'Pause recording' : 'Play recording'}
          onclick={() => session.play()}
        >
          {#if session.playing}<Pause size={12} fill="currentColor" />{:else}<Play
              size={12}
              fill="currentColor"
            />{/if}
        </button><button
          class="p-icon-button"
          aria-label="Step to next event"
          onclick={() => session.step()}
        >
          <SkipForward size={13} />
        </button><select aria-label="Playback speed" bind:value={session.speed}>
          <option value={0.5}>0.5×</option><option value={1}>1×</option><option value={2}>
            2×
          </option><option value={4}>4×</option>
        </select>
      </div>
      <input
        aria-label="Execution timeline"
        type="range"
        min="0"
        max={session.recording?.events.length ?? 1}
        value={session.cursor}
        oninput={(e) => {
          session.playing = false;
          session.seek(Number(e.currentTarget.value));
        }}
      /><span class="p-time-position">
        {session.cursor} / {session.recording?.events.length ?? 0}
      </span><span class="p-recording-end">
        <a
          href={sitePath('/lab')}
          onclick={(e) => {
            e.preventDefault();
            navigate('/lab');
          }}
        >
          Open Execution Lab <ArrowUpRight size={11} />
        </a>
      </span>
    </footer>{:else}<footer class="p-playback">
      <span class="p-recording-label">{provenance.toUpperCase()}</span><span
        class="p-live-connection"
      >
        {session.connection === 'reconnecting' ? 'Reconnecting to execution…' : status}
      </span>{#if !session.isRunning}<button
          class="p-text-button"
          onclick={() => session.resetRecording()}
        >
          Return to recording <ArrowRight size={12} />
        </button>{/if}
    </footer>{/if}
</div>

<script lang="ts">
  import { onMount, onDestroy, getContext } from 'svelte';
  import {
    Play,
    Pause,
    Square,
    RotateCcw,
    SkipForward,
    ChevronDown,
    ChevronRight,
    ArrowUpRight,
    Settings2,
    X,
    GitBranch,
    FileCode2,
    CircleHelp,
    Check,
    Copy,
    Download,
    Network,
    Clock3,
    MoveRight,
    ArrowLeft,
  } from '@lucide/svelte';
  import Graph from '../components/Graph.svelte';
  import { revisions, elapsed, readable, roleName } from '../lib/state';
  import { SESSION, type ExecutionSession } from '../lib/session.svelte';
  import type { Artifact } from '../lib/types';
  let { active = true, navigate }: { active?: boolean; navigate: (path: string) => void } =
    $props();
  const session = getContext<ExecutionSession>(SESSION);
  let lab = $derived(session.lab);
  let recording = $derived(session.recording);
  let experiments = $derived(session.experiments);
  let config = $derived(session.config);
  let mode = $derived(session.mode);
  let playing = $derived(session.playing);
  let cursor = $derived(session.cursor);
  let error = $derived(session.error);
  let connection = $derived(session.connection);
  let loading = $derived(session.loading);
  let starting = $derived(session.starting);
  let selected = $state('diagnose');
  let selectedEdge = $state('');
  let selectedArtifact = $state('');
  let tab = $state('Source');
  let revisionId = $derived(session.sourceSelection === 'latest' ? '' : session.sourceSelection);
  let settingsOpen = $state(false);
  let experimentOpen = $state(false);
  let CodeEditor = $state<typeof import('../components/Editor.svelte').default>();
  let copied = $state(false);
  let leftWidth = $state(28);
  let rightWidth = $state(26);
  let workspace: HTMLDivElement;
  let workspaceWidth = $state(1440);
  let noticeTimer: ReturnType<typeof setTimeout> | undefined;
  let experiment = $derived(lab.experiment ?? experiments[0]);
  let task = $derived(lab.tasks[selected]);
  let edge = $derived(lab.edges.find((e) => e.id === selectedEdge));
  let artifact = $derived(lab.artifacts[selectedArtifact]);
  let allRevisions = $derived(revisions(lab));
  let revision = $derived(session.revision);
  let original = $derived(Object.values(lab.artifacts).find((a) => a.type === 'original_source'));
  let taskArtifacts = $derived(
    Object.values(lab.artifacts).filter((a) => a.producing_task_id === selected),
  );
  let inputArtifacts = $derived(
    lab.edges
      .filter((e) => e.kind === 'artifact' && e.target === selected)
      .map((e) => lab.artifacts[e.artifact_id!])
      .filter(Boolean),
  );
  let currentReport = $derived(revision ? lab.evaluations[revision.id] : undefined);
  let code = $derived(tab === 'Tests' ? evaluationSource() : session.source);
  let isRunning = $derived(session.isRunning);
  let tokens = $derived(session.tokens);
  let hasTokens = $derived(session.hasTokens);
  let outputCount = $derived(Object.keys(lab.artifacts).length);
  let statusLabel = $derived(session.statusLabel);

  function evaluationSource() {
    return (
      '# Predefined acceptance cases · immutable\n# Each case also checks input mutation and output aliasing.\n\n' +
      (experiment?.evaluation_cases
        .map(
          (c) =>
            `# ${c.label}\nassert merge_intervals(${JSON.stringify(c.args[0])}) == ${JSON.stringify(c.expected)}\n`,
        )
        .join('\n') ?? '')
    );
  }
  function chooseTask(id: string) {
    selected = id;
    selectedEdge = '';
    selectedArtifact = '';
  }
  function chooseEdge(id: string) {
    selectedEdge = id;
    selectedArtifact = '';
    selected = '';
  }
  function chooseArtifact(a: Artifact) {
    selectedArtifact = a.id;
    selectedEdge = '';
  }
  async function copyCode() {
    try {
      await navigator.clipboard.writeText(code);
      copied = true;
      noticeTimer = setTimeout(() => (copied = false), 1600);
    } catch {
      session.error = 'Clipboard access is unavailable.';
    }
  }
  function downloadCode() {
    const url = URL.createObjectURL(new Blob([code], { type: 'text/x-python' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = tab === 'Tests' ? 'acceptance_cases.py' : 'interval_union.py';
    a.click();
    URL.revokeObjectURL(url);
  }
  function resize(event: PointerEvent, side: 'left' | 'right') {
    const target = event.currentTarget as HTMLElement;
    target.setPointerCapture(event.pointerId);
    const move = (e: PointerEvent) => {
      const box = workspace.getBoundingClientRect();
      const minLeft = (280 / box.width) * 100,
        minRight = (280 / box.width) * 100,
        minCenter = (380 / box.width) * 100;
      if (side === 'left')
        leftWidth = Math.max(
          minLeft,
          Math.min(((e.clientX - box.left) / box.width) * 100, 100 - rightWidth - minCenter),
        );
      else
        rightWidth = Math.max(
          minRight,
          Math.min(((box.right - e.clientX) / box.width) * 100, 100 - leftWidth - minCenter),
        );
    };
    const end = () => {
      target.removeEventListener('pointermove', move);
      target.removeEventListener('pointerup', end);
      target.removeEventListener('pointercancel', end);
    };
    target.addEventListener('pointermove', move);
    target.addEventListener('pointerup', end);
    target.addEventListener('pointercancel', end);
  }
  function resizeKey(event: KeyboardEvent, side: 'left' | 'right') {
    if (!['ArrowLeft', 'ArrowRight', 'Home'].includes(event.key)) return;
    event.preventDefault();
    if (event.key === 'Home') {
      leftWidth = 28;
      rightWidth = 26;
      return;
    }
    const change = event.key === 'ArrowRight' ? 1 : -1;
    const minPanel = (280 / workspaceWidth) * 100,
      minCenter = (380 / workspaceWidth) * 100;
    if (side === 'left')
      leftWidth = Math.max(minPanel, Math.min(100 - rightWidth - minCenter, leftWidth + change));
    else
      rightWidth = Math.max(minPanel, Math.min(100 - leftWidth - minCenter, rightWidth - change));
  }

  onMount(() => {
    void import('../components/Editor.svelte').then((module) => (CodeEditor = module.default));
  });
  onDestroy(() => {
    if (noticeTimer) clearTimeout(noticeTimer);
  });
</script>

<div class="application">
  <header class="toolbar">
    <a
      class="brand"
      href="/"
      aria-label="Refract laboratory"
      onclick={(e) => {
        e.preventDefault();
        navigate('/');
      }}
    >
      <svg width="22" height="24" viewBox="0 0 22 24" fill="none" aria-hidden="true">
        <path d="M3 3h7l9 9-9 9H3l9-9-9-9Z" stroke="currentColor" stroke-width="1.4" /><path
          d="M3 3v18M10 3v18"
          stroke="currentColor"
          stroke-width="1.1"
        />
      </svg><span>REFRACT<span class="version">2.0</span></span>
    </a>
    <div class="toolbar-rule"></div>
    <div class="experiment-control">
      <button
        class="experiment-button"
        aria-expanded={experimentOpen}
        onclick={() => (experimentOpen = !experimentOpen)}
      >
        <span class="experiment-index">01</span><span>
          {experiment?.title ?? 'Loading experiment'}
        </span><ChevronDown size={13} />
      </button>
      {#if experimentOpen}<div class="experiment-menu">
          <div class="eyebrow">EXPERIMENT LIBRARY</div>
          {#each experiments as e}<button
              onclick={() => {
                experimentOpen = false;
                if (!isRunning) session.resetRecording();
              }}
            >
              <span>
                <strong>{e.title}</strong><small>{e.category} · {e.difficulty} · Python</small>
              </span><Check size={14} />
            </button>{/each}
        </div>{/if}
    </div>
    <div class="toolbar-spacer"></div>
    <a
      class="lab-return"
      href="/"
      onclick={(e) => {
        e.preventDefault();
        navigate('/');
      }}
    >
      <ArrowLeft size={13} /> REFRACT
    </a>
    <div class="mode-control" aria-label="Execution mode">
      <button
        class:active={mode === 'recorded'}
        disabled={isRunning}
        onclick={session.resetRecording.bind(session)}
      >
        Recorded
      </button><button
        class:active={mode === 'live'}
        disabled={isRunning}
        onclick={() => {
          session.mode = 'live';
          session.playing = false;
        }}
      >
        Live
      </button>
    </div>
    <span class="toolbar-status"><i class:busy={isRunning || playing}></i>{statusLabel}</span>
    {#if isRunning}<button class="primary stop" onclick={session.cancel.bind(session)}>
        <Square size={12} />Stop
      </button>{:else}<button
        class="primary"
        disabled={loading || starting}
        onclick={session.runLive.bind(session)}
      >
        <Play size={12} fill="currentColor" />{starting
          ? 'Starting…'
          : config.mode === 'development_fixture'
            ? 'Run fixture'
            : 'Run live'}
      </button>{/if}
    <button
      class="icon-button settings-button"
      aria-label="Laboratory settings"
      onclick={() => (settingsOpen = true)}
    >
      <Settings2 size={17} />
    </button>
  </header>

  {#if error}<div class="error-banner" role="alert">
      <span>{error}</span><button
        class="icon-button"
        aria-label="Dismiss error"
        onclick={() => (session.error = '')}
      >
        <X size={14} />
      </button>
    </div>{/if}
  <div
    class="workspace"
    bind:this={workspace}
    bind:clientWidth={workspaceWidth}
    style={`grid-template-columns:minmax(280px,${leftWidth}fr) 5px minmax(380px,${100 - leftWidth - rightWidth}fr) 5px minmax(280px,${rightWidth}fr)`}
  >
    <section class="source-panel panel" aria-label="Source and revisions">
      <div class="panel-heading">
        <span><FileCode2 size={14} />Source & revisions</span><span class="subtle mono">
          PYTHON
        </span>
      </div>
      <nav class="source-tabs" aria-label="Source view">
        {#each ['Source', 'Revisions', 'Compare', 'Tests', 'Brief'] as name}<button
            class:active={tab === name}
            onclick={() => {
              tab = name;
              if (name === 'Source') session.sourceSelection = 'original';
              else if (
                ['Revisions', 'Compare'].includes(name) &&
                session.sourceSelection === 'original'
              )
                session.sourceSelection = 'latest';
            }}
          >
            {name}{#if name === 'Revisions' && allRevisions.length}<span>
                {allRevisions.length}
              </span>{/if}
          </button>{/each}
      </nav>
      {#if tab === 'Brief'}
        <div class="brief-content">
          <span class="eyebrow">DEBUGGING / 01</span>
          <h1>{experiment?.title}</h1>
          <p>{experiment?.description}</p>
          <h3>Acceptance criteria</h3>
          {#each experiment?.requirements ?? [] as requirement, index}<div class="requirement">
              <span class="mono">0{index + 1}</span>
              <p>{requirement}</p>
            </div>{/each}
          <h3>Specification</h3>
          <p>{experiment?.specification}</p>
        </div>
      {/if}
      <div class="source-editor-view" hidden={tab === 'Brief'}>
        <div class="file-bar">
          <span class="file-dot"></span><span class="mono">
            {tab === 'Tests' ? 'acceptance_cases.py' : 'interval_union.py'}
          </span><span class="file-actions">
            <button class="icon-button" aria-label="Copy source" onclick={copyCode}>
              {#if copied}<Check size={13} />{:else}<Copy size={13} />{/if}
            </button><button
              class="icon-button"
              aria-label="Download source"
              onclick={downloadCode}
            >
              <Download size={13} />
            </button>
          </span>
        </div>
        {#if tab === 'Revisions' || tab === 'Compare'}<div class="revision-bar">
            <GitBranch size={12} /><select
              aria-label="Code revision"
              value={revision?.id ?? ''}
              onchange={(e) => (session.sourceSelection = e.currentTarget.value)}
            >
              {#if !allRevisions.length}<option value="">
                  No revisions yet
                </option>{/if}{#each allRevisions as r, index}<option value={r.id}>
                  Revision {index + 1} · {roleName(
                    lab.tasks[r.producing_task_id]?.role ?? 'programmer',
                  )}
                </option>{/each}
            </select><span>
              {currentReport
                ? currentReport.environment === 'deterministic_test'
                  ? 'Test receipt'
                  : 'Browser reported'
                : 'Unverified'}
            </span>
          </div>{/if}
        <div class="editor-container">
          {#if CodeEditor}<CodeEditor
              {active}
              source={code}
              original={original?.content ?? ''}
              diff={tab === 'Compare'}
            />{:else}<pre class="editor-loading">{code}</pre>{/if}
        </div>
        <div class="editor-footer">
          <span>
            {!revision && tab !== 'Tests'
              ? 'Original · immutable'
              : tab === 'Tests'
                ? 'Fixed criteria · not model generated'
                : revision
                  ? `Revision ${allRevisions.indexOf(revision) + 1} · ${revision.producing_task_id}`
                  : 'Awaiting candidate'}
          </span><span class="mono">{code.split('\n').length} lines</span>
        </div>
        <div class="experiment-note">
          <span class="eyebrow">THE EXPERIMENT</span>
          <h2>Specification</h2>
          <p>{experiment?.description}</p>
          <button class="text-button" onclick={() => (tab = 'Brief')}>
            Read the specification <ArrowUpRight size={13} />
          </button>
          <div class="experiment-tags">
            <span>Debugging</span><span>{experiment?.difficulty}</span><span>
              {experiment?.evaluation_cases.length ?? 0} acceptance cases
            </span>
          </div>
        </div>
      </div>
    </section>

    <!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions (WAI-ARIA window splitter requires a focusable separator) -->
    <div
      class="resizer"
      role="separator"
      aria-label="Resize source panel"
      aria-orientation="vertical"
      aria-valuenow={Math.round(leftWidth)}
      aria-valuemin="22"
      aria-valuemax="40"
      tabindex="0"
      onpointerdown={(e) => resize(e, 'left')}
      onkeydown={(e) => resizeKey(e, 'left')}
      ondblclick={() => {
        leftWidth = 28;
        rightWidth = 26;
      }}
    ></div>

    <section class="canvas-panel panel" aria-label="Orchestration canvas">
      <div class="panel-heading">
        <span><Network size={14} />Orchestration</span><span class="subtle">
          Adaptive graph <span class="policy-dot"></span>
        </span>
      </div>
      <div class="canvas-header">
        <div>
          <span class="eyebrow">EXECUTION MAP</span>
          <h2>Execution graph</h2>
        </div>
        <span class="graph-count mono">{Object.keys(lab.tasks).length} TASKS</span>
      </div>
      <div class="canvas-body">
        {#if Object.keys(lab.tasks).length}<Graph
            state={lab}
            {selected}
            onselect={chooseTask}
            onedge={chooseEdge}
          />{:else}<div class="canvas-empty">
            <GitBranch size={26} strokeWidth={1} />
            <h3>{loading ? 'Preparing the laboratory' : 'No execution'}</h3>
            <p>
              {mode === 'recorded'
                ? 'Play or step through the captured engine fixture.'
                : 'Start an experiment to construct its execution graph.'}
            </p>
          </div>{/if}
      </div>
      <div class="canvas-legend">
        <span><i class="legend-line"></i>Dependency</span><span>
          <i class="legend-line dashed"></i>Verification / transfer
        </span><span class="canvas-hint">Scroll to zoom · drag to pan</span>
      </div>
      <div class="provenance">
        <span class="provenance-mark">
          {lab.mock ? 'FIXTURE' : mode === 'recorded' ? 'RECORDED' : 'LIVE'}
        </span>
        <p>
          {lab.mock
            ? 'Deterministic engine capture. No LLM inference or computational verification.'
            : 'Actual model execution. Evaluation results are browser-reported.'}
        </p>
        <button
          class="icon-button"
          aria-label="About this execution"
          onclick={() => (settingsOpen = true)}
        >
          <CircleHelp size={14} />
        </button>
      </div>
    </section>

    <!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions (WAI-ARIA window splitter requires a focusable separator) -->
    <div
      class="resizer"
      role="separator"
      aria-label="Resize inspector panel"
      aria-orientation="vertical"
      aria-valuenow={Math.round(rightWidth)}
      aria-valuemin="22"
      aria-valuemax="38"
      tabindex="0"
      onpointerdown={(e) => resize(e, 'right')}
      onkeydown={(e) => resizeKey(e, 'right')}
      ondblclick={() => {
        leftWidth = 28;
        rightWidth = 26;
      }}
    ></div>

    <aside class="inspector-panel panel" aria-label="Inspector">
      <div class="panel-heading">
        <span><Settings2 size={14} />Inspector</span><span class="subtle">
          {artifact ? 'Artifact' : edge ? 'Connection' : task ? 'Task' : 'Selection'}
        </span>
      </div>
      <div class="inspector-body">
        {#if artifact}
          <button class="text-button back" onclick={() => (selectedArtifact = '')}>
            ← Back to task
          </button><span class="eyebrow">VERSIONED ARTIFACT</span>
          <h2>{readable(artifact.type)}</h2>
          <p class="inspector-intro">{artifact.summary}</p>
          <div class="detail-table">
            <div>
              <span>Producer</span><button onclick={() => chooseTask(artifact.producing_task_id)}>
                {artifact.producing_task_id}
              </button>
            </div>
            <div><span>Schema</span><span>v{artifact.schema_version}</span></div>
            <div><span>Validation</span><span>{readable(artifact.validation_status)}</span></div>
          </div>
          <h3>Content</h3>
          <pre class="artifact-preview">{artifact.content}</pre>
          {#if artifact.parents.length}<h3>Parent artifacts</h3>
            {#each artifact.parents as parent}{@const a = lab.artifacts[parent]}{#if a}<button
                  class="artifact-row"
                  onclick={() => chooseArtifact(a)}
                >
                  <FileCode2 size={13} /><span>{readable(a.type)}</span><ChevronRight size={12} />
                </button>{/if}{/each}{/if}
        {:else if edge}
          <span class="eyebrow">GRAPH CONNECTION</span>
          <h2>{readable(edge.kind)}</h2>
          <p class="inspector-intro">
            A recorded {edge.kind === 'artifact' ? 'artifact transfer' : 'task dependency'} in this execution.
          </p>
          <div class="connection-path">
            <button onclick={() => chooseTask(edge.source)}>{edge.source}</button><MoveRight
              size={14}
            /><button onclick={() => chooseTask(edge.target)}>{edge.target}</button>
          </div>
          {#if edge.artifact_id && lab.artifacts[edge.artifact_id]}{@const a =
              lab.artifacts[edge.artifact_id]}
            <h3>Transferred artifact</h3>
            <button class="artifact-row" onclick={() => chooseArtifact(a)}>
              <FileCode2 size={13} /><span>{readable(a.type)}</span><ChevronRight size={12} />
            </button>
            <p>{a.summary}</p>{/if}
        {:else if task}
          <div class="inspector-kicker">
            <span class="eyebrow">
              {task.role === 'verification'
                ? 'DETERMINISTIC CONTROL'
                : task.role === 'experiment'
                  ? 'CURATED INPUT'
                  : task.role === 'planner'
                    ? 'EXECUTION PLANNING'
                    : 'SPECIALIST TASK'}
            </span><span class="task-status" class:failed={task.status === 'failed'}>
              {task.status === 'completed' ? 'Complete' : readable(task.status)}
            </span>
          </div>
          <h2>{roleName(task.role)}</h2>
          <p class="inspector-intro">{task.objective}</p>
          <div class="detail-table">
            <div><span>Task instance</span><span class="mono">{task.id}</span></div>
            {#if task.elapsed_ms !== undefined}<div>
                <span>Elapsed</span><span class="mono">
                  {(task.elapsed_ms / 1000).toFixed(2)} s
                </span>
              </div>{/if}{#if task.model}<div>
                <span>Model</span><span class="model-name">{task.model}</span>
              </div>{/if}{#if task.usage?.total_tokens !== undefined}<div>
                <span>Reported tokens</span><span class="mono">
                  {task.usage.total_tokens.toLocaleString()}
                </span>
              </div>{/if}
          </div>
          {#if inputArtifacts.length}<h3>Input artifacts <span>{inputArtifacts.length}</span></h3>
            {#each inputArtifacts as a}<button
                class="artifact-row"
                onclick={() => chooseArtifact(a)}
              >
                <FileCode2 size={13} /><span>{readable(a.type)}</span><ChevronRight size={12} />
              </button>{/each}{:else if task.dependencies.length}<h3>Dependencies</h3>
            {#each task.dependencies as id}<button
                class="artifact-row"
                onclick={() => chooseTask(id)}
              >
                <GitBranch size={13} /><span>
                  {roleName(lab.tasks[id]?.role ?? id)}
                </span><ChevronRight size={12} />
              </button>{/each}{/if}
          {#if taskArtifacts.length}<h3>Observable output <span>{taskArtifacts.length}</span></h3>
            {#each taskArtifacts as a}<div class="output-block">
                <span class="output-type">{readable(a.type)}</span>
                <p class="output-summary">{a.summary}</p>
                {#if !['original_source', 'execution_plan', 'specification', 'code_revision', 'evaluation_result'].includes(a.type)}<p
                    class="output-content"
                  >
                    {a.content}
                  </p>{/if}<button
                  class="text-button"
                  onclick={() => {
                    if (a.type === 'code_revision') {
                      tab = 'Revisions';
                      session.sourceSelection = a.id;
                    }
                    chooseArtifact(a);
                  }}
                >
                  Inspect artifact <ArrowUpRight size={12} />
                </button>
              </div>{/each}{:else if task.status === 'running'}<div class="output-block">
              <span class="eyebrow">RECEIVING OUTPUT</span>
              <pre class="stream-preview">{task.output || 'Waiting for the provider…'}</pre>
            </div>{/if}
          {#if task.role === 'verification'}{@const evalArtifact = taskArtifacts.find(
              (a) => a.type === 'evaluation_result',
            )}{#if evalArtifact}{@const report = JSON.parse(evalArtifact.content)}
              <h3>Acceptance cases</h3>
              <p class="evaluation-label">
                {report.environment === 'deterministic_test'
                  ? 'Test-double receipts · no code executed'
                  : 'Browser-reported · not independently trusted'}
              </p>
              {#each report.cases as c}<div class="case-row">
                  <span class:case-failed={c.status !== 'passed'}>
                    {c.status === 'passed' ? '○' : '×'}
                  </span><span>
                    {experiment?.evaluation_cases.find((v) => v.id === c.id)?.label ?? c.id}
                  </span><small>{readable(c.status)}</small>
                </div>{/each}{/if}{/if}
          {#if task.error}<div class="failure-detail">
              <strong>Task could not complete</strong>
              <p>{task.error_detail ?? readable(task.error)}</p>
            </div>{/if}
          {#if task.model}<div class="method-note">
              <span class="eyebrow">
                {lab.mock ? 'DETERMINISTIC TEST DOUBLE' : 'OBSERVABLE OUTPUT'}
              </span>
              <p>
                {lab.mock
                  ? 'This content exercises orchestration contracts. It is not a response captured from a language model.'
                  : 'The inspector shows returned artifacts and explicit conclusions, not private model reasoning.'}
              </p>
            </div>{/if}
        {:else}
          <div class="inspector-empty">
            <Settings2 size={22} strokeWidth={1.2} />
            <p>Select a task or connection.</p>
          </div>
        {/if}
      </div>
      <div class="inspector-footer">
        <span class="mono">PROTOCOL v1</span><span>{outputCount} artifacts preserved</span>
      </div>
    </aside>
  </div>

  <footer class="execution-strip">
    {#if mode === 'recorded'}<div class="playback-controls">
        <button
          class="icon-button"
          aria-label="Restart recording"
          onclick={session.restart.bind(session)}
        >
          <RotateCcw size={14} />
        </button><button
          class="playback-play"
          aria-label={playing ? 'Pause recording' : 'Play recording'}
          onclick={session.play.bind(session)}
        >
          {#if playing}<Pause size={13} fill="currentColor" />{:else}<Play
              size={13}
              fill="currentColor"
            />{/if}
        </button><button
          class="icon-button"
          aria-label="Step to next event"
          onclick={session.step.bind(session)}
        >
          <SkipForward size={14} />
        </button><select aria-label="Playback speed" bind:value={session.speed}>
          <option value={0.5}>0.5×</option><option value={1}>1×</option><option value={2}>
            2×
          </option><option value={4}>4×</option>
        </select>
      </div>
      <div class="timeline">
        <input
          aria-label="Execution timeline"
          type="range"
          min="0"
          max={recording?.events.length ?? 1}
          value={cursor}
          oninput={(e) => {
            session.playing = false;
            session.seek(Number(e.currentTarget.value));
          }}
        /><span class="mono">{cursor} / {recording?.events.length ?? 0}</span>
      </div>{:else}<div class="live-strip">
        <i class:busy={isRunning}></i><span>
          {connection === 'reconnecting' ? 'Reconnecting to execution…' : statusLabel}
        </span>{#if !isRunning}<button
            class="text-button"
            onclick={session.resetRecording.bind(session)}
          >
            Return to recording
          </button>{/if}
      </div>{/if}
    <div class="telemetry">
      <span><Clock3 size={12} /><b>{elapsed(lab)}</b></span><span>
        <b>{lab.calls}</b> upstream calls
      </span>{#if lab.mock}<span><b>{lab.attempts}</b> mock calls</span>{/if}<span>
        <b>{allRevisions.length}</b> revisions
      </span>{#if hasTokens}<span><b>{tokens.toLocaleString()}</b> tokens</span>{/if}<span
        class="remaining"
      >
        <b>{Math.max(0, lab.limit - lab.attempts)}</b> / {lab.limit} calls left
      </span>
    </div>
  </footer>
</div>

{#if settingsOpen}
  <div
    class="modal-backdrop"
    role="presentation"
    onclick={(e) => {
      if (e.target === e.currentTarget) settingsOpen = false;
    }}
  >
    <div
      class="settings-dialog"
      role="dialog"
      aria-modal="true"
      aria-label="Laboratory settings"
      tabindex="-1"
      onkeydown={(e) => {
        if (e.key === 'Escape') settingsOpen = false;
      }}
    >
      <div class="dialog-header">
        <span class="eyebrow">LABORATORY NOTES</span><button
          class="icon-button"
          aria-label="Close settings"
          onclick={() => (settingsOpen = false)}
        >
          <X size={17} />
        </button>
      </div>
      <h2>Execution settings</h2>
      <div class="detail-table">
        <div>
          <span>Inference</span><span>
            {config.mode === 'development_fixture'
              ? 'Deterministic mock provider'
              : config.provider === 'openai_compatible'
                ? 'OpenAI-compatible · pinned model'
                : 'OpenRouter · free model only'}
          </span>
        </div>
        <div><span>Evaluation</span><span>Isolated browser runtime pending</span></div>
        <div><span>Hosting</span><span>Unified FastAPI / Railway image</span></div>
        <div><span>Protocol / policy</span><span>v1 / adaptive-v1</span></div>
      </div>
      <h3>About the available recording</h3>
      <p>{recording?.description}</p>
      <h3>Reading the graph</h3>
      <p>
        Solid edges are dependencies. Dashed edges identify verification or selected artifact
        transfers. Click any node or edge to inspect the underlying record.
      </p>
      <button
        class="secondary"
        onclick={() => {
          leftWidth = 28;
          rightWidth = 26;
          settingsOpen = false;
        }}
      >
        Reset panel layout
      </button>
    </div>
  </div>
{/if}

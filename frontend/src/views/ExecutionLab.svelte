<script lang="ts">
  import { sitePath } from '../lib/paths';
  import { onMount, onDestroy, getContext } from 'svelte';
  import {
    Play,
    Square,
    RotateCcw,
    ChevronRight,
    ArrowUpRight,
    Settings2,
    X,
    GitBranch,
    FileCode2,
    Code2,
    Check,
    Copy,
    Download,
    Network,
    MoveRight,
    ArrowLeft,
  } from '@lucide/svelte';
  import Graph from '../components/Graph.svelte';
  import Select from '../components/Select.svelte';
  import PlaybackControls from '../components/PlaybackControls.svelte';
  import {
    evaluationLabel,
    identity,
    artifactName,
    languageName,
    displayText,
  } from '../lib/presentation';
  import { revisions, readable } from '../lib/state';
  import { SESSION, type ExecutionSession } from '../lib/session.svelte';
  import type { Artifact } from '../lib/types';
  let { active = true, navigate }: { active?: boolean; navigate: (path: string) => void } =
    $props();
  const session = getContext<ExecutionSession>(SESSION);
  let lab = $derived(session.lab);
  let experiments = $derived(session.experiments);
  let playing = $derived(session.playing);
  let error = $derived(session.error);
  let loading = $derived(session.loading);
  let selected = $state('');
  let selectedEdge = $state('');
  let selectedArtifact = $state('');
  let tab = $state(
    session.selectedTest ? 'Tests' : session.sourceSelection === 'original' ? 'Before' : 'After',
  );
  let CodeEditor = $state<typeof import('../components/Editor.svelte').default>();
  let copied = $state(false);
  let leftWidth = $state(28);
  let rightWidth = $state(26);
  let workspace: HTMLDivElement;
  let workspaceWidth = $state(1440);
  let noticeTimer: ReturnType<typeof setTimeout> | undefined;
  let experiment = $derived(session.experiment);
  let task = $derived(lab.tasks[selected]);
  let edge = $derived(lab.edges.find((e) => e.id === selectedEdge));
  let artifact = $derived(lab.artifacts[selectedArtifact]);
  let allRevisions = $derived(revisions(lab));
  let revision = $derived(session.revision);
  let taskArtifacts = $derived(
    Object.values(lab.artifacts).filter((a) => a.producing_task_id === selected),
  );
  let inputArtifacts = $derived(
    lab.edges
      .filter((e) => e.kind === 'artifact' && e.target === selected)
      .map((e) => lab.artifacts[e.artifact_id!])
      .filter(Boolean),
  );
  let code = $derived(
    tab === 'Tests'
      ? evaluationSource()
      : tab === 'Before'
        ? session.originalSource
        : session.source,
  );
  let isRunning = $derived(session.isRunning);

  let programOptions = $derived(
    experiments.map((e) => ({ value: e.id, label: e.title, detail: languageName(e.language) })),
  );
  let revisionOptions = $derived(
    allRevisions.map((r, index) => ({
      value: r.id,
      label: `${index + 1} · ${identity(lab.tasks[r.producing_task_id]?.role ?? 'programmer').name}`,
    })),
  );
  let fileName = $derived(
    tab === 'Tests'
      ? 'tests.json'
      : (experiment?.id ?? 'source').replaceAll('-', '_') +
          '.' +
          (
            { python: 'py', javascript: 'js', typescript: 'ts', sql: 'sql', lua: 'lua' } as Record<
              string,
              string
            >
          )[experiment?.language ?? 'python'],
  );
  let previousRun = '';
  $effect(() => {
    if (lab.runId !== previousRun) {
      previousRun = lab.runId;
      selected = '';
      selectedEdge = '';
      selectedArtifact = '';
      tab = session.cursor <= 1 ? 'Before' : session.selectedTest ? 'Tests' : 'After';
    }
  });
  function evaluationSource() {
    const suite = Object.values(lab.artifacts).find((a) => a.type === 'test_suite');
    let extra = [];
    try {
      extra = JSON.parse(suite?.content ?? '{}').cases ?? [];
    } catch {}
    return JSON.stringify(
      {
        cases: [
          ...(experiment?.evaluation_cases ?? []),
          ...extra.map((c: Record<string, unknown>, i: number) => ({
            ...c,
            id: `generated-${i + 1}`,
          })),
        ],
      },
      null,
      2,
    );
  }
  function resetLayout() {
    leftWidth = 28;
    rightWidth = 26;
  }
  function start() {
    tab = 'After';
    selected = '';
    selectedEdge = '';
    selectedArtifact = '';
    session.run();
  }
  function summary(a: Artifact) {
    return ['original_source', 'specification', 'execution_plan', 'evaluation_result'].includes(
      a.type,
    )
      ? ''
      : displayText(a.summary);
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
      if (noticeTimer) clearTimeout(noticeTimer);
      await navigator.clipboard.writeText(code);
      copied = true;
      noticeTimer = setTimeout(() => (copied = false), 1600);
    } catch {
      session.error = 'Could not copy code.';
    }
  }
  function downloadCode() {
    const url = URL.createObjectURL(new Blob([code], { type: 'text/plain' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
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
      href={sitePath('/')}
      aria-label="REFRACT home"
      onclick={(event) => {
        event.preventDefault();
        navigate('/');
      }}
    >
      <svg width="22" height="24" viewBox="0 0 22 24" fill="none" aria-hidden="true">
        <path d="M3 3h7l9 9-9 9H3l9-9-9-9Z" stroke="currentColor" stroke-width="1.4" /><path
          d="M3 3v18M10 3v18"
          stroke="currentColor"
          stroke-width="1.1"
        />
      </svg><span>REFRACT</span>
    </a>
    <div class="toolbar-rule"></div>
    <div class="lab-program-picker">
      <Select
        label="Program"
        value={experiment?.id ?? ''}
        options={programOptions}
        placeholder="Program"
        disabled={loading || isRunning}
        onchange={(value) => {
          tab = 'Before';
          session.selectExperiment(value);
        }}
      />
    </div>
    <div class="toolbar-spacer"></div>
    <a
      class="lab-return"
      href={sitePath('/')}
      onclick={(event) => {
        event.preventDefault();
        navigate('/');
      }}
    >
      <ArrowLeft size={13} />Pipeline
    </a>
    <a
      class="text-button"
      href="https://github.com/sm1else-bot/refract"
      target="_blank"
      rel="noreferrer"
    >
      GitHub <ArrowUpRight size={13} />
    </a>
    <span class="toolbar-status" role="status">
      <i class:busy={playing || isRunning}></i>{session.statusLabel}
    </span>
    {#if isRunning}<button class="primary stop" onclick={() => session.cancel()}>
        <Square size={12} />Stop
      </button>{:else}<button
        class="primary"
        disabled={loading || session.switching || playing}
        onclick={start}
      >
        <Play size={12} fill="currentColor" />Run
      </button>{/if}
    <button
      class="icon-button"
      aria-label="Reset layout"
      title="Reset layout"
      onclick={resetLayout}
    >
      <RotateCcw size={16} />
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
        <span><Code2 size={14} />Source</span><span class="subtle">
          {languageName(experiment?.language ?? '')}
        </span>
      </div>
      <nav class="source-tabs" aria-label="Source view">
        {#each ['Before', 'After', 'Compare', 'Tests', 'Requirements'] as name}<button
            class:active={tab === name}
            onclick={() => {
              tab = name;
              if (name === 'Before') session.sourceSelection = 'original';
              else if (
                ['After', 'Compare'].includes(name) &&
                (session.sourceSelection === 'original' || session.selectedTest)
              )
                session.sourceSelection = 'latest';
            }}
          >
            {name}
          </button>{/each}
      </nav>
      {#if tab === 'Requirements'}<div class="brief-content">
          <h3>Requirements</h3>
          {#each experiment?.requirements ?? [] as requirement, index}<div class="requirement">
              <span class="mono">{index + 1}</span>
              <p>{requirement}</p>
            </div>{/each}
          <details>
            <summary>Specification</summary>
            <p>{experiment?.specification}</p>
          </details>
        </div>{/if}
      <div class="source-editor-view" hidden={tab === 'Requirements'}>
        <div class="file-bar">
          <span class="file-dot"></span><span class="mono">{fileName}</span><span
            class="file-actions"
          >
            <button
              class="icon-button"
              aria-label={copied ? 'Copied' : 'Copy code'}
              title={copied ? 'Copied' : 'Copy code'}
              onclick={copyCode}
            >
              {#if copied}<Check size={13} />{:else}<Copy size={13} />{/if}
            </button>
            <button
              class="icon-button"
              aria-label="Download code"
              title="Download code"
              onclick={downloadCode}
            >
              <Download size={13} />
            </button>
          </span>
        </div>
        {#if (tab === 'After' || tab === 'Compare') && allRevisions.length}<div
            class="revision-bar"
          >
            <GitBranch size={12} /><Select
              label="Revision"
              value={revision?.id ?? ''}
              options={revisionOptions}
              placeholder="Revisions"
              compact
              onchange={(value) => (session.sourceSelection = value)}
            />
          </div>{/if}
        <div class="editor-container">
          {#if CodeEditor}<CodeEditor
              {active}
              source={code}
              language={tab === 'Tests' ? 'json' : experiment?.language}
              original={session.originalSource}
              diff={tab === 'Compare'}
            />{:else}<pre class="editor-loading">{code}</pre>{/if}
        </div>
      </div>
    </section>
    <!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions -->
    <div
      class="resizer"
      role="separator"
      aria-label="Resize source panel"
      aria-orientation="vertical"
      aria-valuenow={Math.round(leftWidth)}
      aria-valuemin="22"
      aria-valuemax="40"
      tabindex="0"
      onpointerdown={(event) => resize(event, 'left')}
      onkeydown={(event) => resizeKey(event, 'left')}
      ondblclick={resetLayout}
    ></div>
    <section class="canvas-panel panel" aria-label="Execution graph">
      <div class="panel-heading"><span><Network size={14} />Graph</span></div>
      <div class="canvas-body">
        {#if Object.keys(lab.tasks).length}<Graph
            state={lab}
            {selected}
            onselect={chooseTask}
            onedge={chooseEdge}
          />{:else}<div class="canvas-empty" aria-hidden="true">
            <GitBranch size={26} strokeWidth={1} />
          </div>{/if}
      </div>
      <div class="canvas-legend">
        <span><i class="legend-line"></i>Dependency</span><span>
          <i class="legend-line dashed"></i>Transfer
        </span>
      </div>
    </section>
    <!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions -->
    <div
      class="resizer"
      role="separator"
      aria-label="Resize inspector panel"
      aria-orientation="vertical"
      aria-valuenow={Math.round(rightWidth)}
      aria-valuemin="22"
      aria-valuemax="38"
      tabindex="0"
      onpointerdown={(event) => resize(event, 'right')}
      onkeydown={(event) => resizeKey(event, 'right')}
      ondblclick={resetLayout}
    ></div>
    <aside class="inspector-panel panel" aria-label="Inspector">
      <div class="panel-heading"><span><Settings2 size={14} />Inspector</span></div>
      <div class="inspector-body">
        {#if artifact}
          <button class="text-button back" onclick={() => (selectedArtifact = '')}>← Back</button>
          <h2>{artifactName(artifact.type)}</h2>
          {#if summary(artifact)}<p class="inspector-intro">{summary(artifact)}</p>{/if}
          <div class="detail-table">
            <div>
              <span>Agent</span><button onclick={() => chooseTask(artifact.producing_task_id)}>
                {identity(lab.tasks[artifact.producing_task_id]?.role ?? 'experiment').name}
              </button>
            </div>
          </div>
          <pre class="artifact-preview">{artifact.type === 'execution_plan'
              ? displayText(artifact.content)
              : artifact.content}</pre>
          {#if artifact.parents.length}<h3>Inputs</h3>
            {#each artifact.parents as parent}{@const input =
                lab.artifacts[parent]}{#if input}<button
                  class="artifact-row"
                  onclick={() => chooseArtifact(input)}
                >
                  <FileCode2 size={13} /><span>{artifactName(input.type)}</span><ChevronRight
                    size={12}
                  />
                </button>{/if}{/each}{/if}
        {:else if edge}
          <h2>
            {edge.kind === 'artifact'
              ? 'Transfer'
              : edge.kind === 'verification'
                ? 'Check'
                : 'Dependency'}
          </h2>
          <div class="connection-path">
            <button onclick={() => chooseTask(edge.source)}>
              {identity(lab.tasks[edge.source]?.role ?? '').name}
            </button><MoveRight size={14} /><button onclick={() => chooseTask(edge.target)}>
              {identity(lab.tasks[edge.target]?.role ?? '').name}
            </button>
          </div>
          {#if edge.artifact_id && lab.artifacts[edge.artifact_id]}{@const input =
              lab.artifacts[edge.artifact_id]}<button
              class="artifact-row"
              onclick={() => chooseArtifact(input)}
            >
              <FileCode2 size={13} /><span>{artifactName(input.type)}</span><ChevronRight
                size={12}
              />
            </button>{/if}
        {:else if task}
          <div class="inspector-kicker">
            <span class="task-status" class:failed={task.status === 'failed'}>
              {task.status === 'completed'
                ? 'Complete'
                : task.status === 'pending'
                  ? 'Waiting'
                  : readable(task.status)}
            </span>
          </div>
          <h2>{identity(task.role).name}</h2>
          <details class="task-brief">
            <summary>Task</summary>
            <p>
              {task.role === 'experiment' ? 'Source and requirements' : displayText(task.objective)}
            </p>
          </details>
          {#if task.elapsed_ms !== undefined || task.model || task.usage?.total_tokens !== undefined}<div class="detail-table">
            {#if task.elapsed_ms !== undefined}<div>
                <span>Time</span><span>{(task.elapsed_ms / 1000).toFixed(2)} s</span>
              </div>{/if}
            {#if task.model}<div>
                <span>Model</span><span class="model-name">{task.model}</span>
              </div>{/if}
            {#if task.usage?.total_tokens !== undefined}<div>
                <span>Tokens</span><span>{task.usage.total_tokens.toLocaleString()}</span>
              </div>{/if}
          </div>{/if}
          {#if inputArtifacts.length}<h3>Inputs</h3>
            {#each inputArtifacts as input}<button
                class="artifact-row"
                onclick={() => chooseArtifact(input)}
              >
                <FileCode2 size={13} /><span>{artifactName(input.type)}</span><ChevronRight
                  size={12}
                />
              </button>{/each}
          {:else if task.dependencies.length}<h3>Dependencies</h3>
            {#each task.dependencies as id}<button
                class="artifact-row"
                onclick={() => chooseTask(id)}
              >
                <GitBranch size={13} /><span>
                  {identity(lab.tasks[id]?.role ?? id).name}
                </span><ChevronRight size={12} />
              </button>{/each}{/if}
          {#if taskArtifacts.length}<h3>Outputs</h3>
            {#each taskArtifacts as output}<div class="output-block">
                <span class="output-type">{artifactName(output.type)}</span>{#if summary(output)}<p
                    class="output-summary"
                  >
                    {summary(output)}
                  </p>{/if}
                <button
                  class="text-button"
                  onclick={() => {
                    if (output.type === 'code_revision') {
                      tab = 'After';
                      session.sourceSelection = output.id;
                    }
                    chooseArtifact(output);
                  }}
                >
                  Inspect <ArrowUpRight size={12} />
                </button>
              </div>{/each}{:else if task.status === 'running'}<pre
              class="stream-preview">{task.output}</pre>{/if}
          {#if task.role === 'verification'}{@const result = taskArtifacts.find(
              (a) => a.type === 'evaluation_result',
            )}{#if result}{@const report = JSON.parse(result.content)}
              <h3>
                {report.cases.filter((c: { status: string }) => c.status === 'passed').length} / {report
                  .cases.length} checks passed
              </h3>
              {#each report.cases as item}<details class="lab-check">
                  <summary>
                    <span class:case-failed={item.status !== 'passed'}>
                      {item.status === 'passed' ? '✓' : '×'}
                    </span><span>{evaluationLabel(lab, item.id)}</span>
                  </summary>{#if item.detail}<p>{item.detail}</p>{/if}
                </details>{/each}
            {/if}{/if}
          {#if task.error}<div class="failure-detail">
              <strong>Failed</strong>
              <p>{task.error_detail ?? readable(task.error)}</p>
            </div>{/if}
        {:else}<div class="inspector-empty" aria-hidden="true">
            <Settings2 size={22} strokeWidth={1.2} />
          </div>{/if}
      </div>
    </aside>
  </div>
  <footer class="execution-strip"><PlaybackControls {session} /></footer>
</div>

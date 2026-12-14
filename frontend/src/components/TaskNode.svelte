<script lang="ts">
  import { Handle, Position, type NodeProps } from '@xyflow/svelte';
  import {
    Check,
    Circle,
    LoaderCircle,
    X,
    FileCode2,
    GitBranch,
    ScanSearch,
    ShieldCheck,
    Braces,
    FlaskConical,
  } from '@lucide/svelte';
  import { identity } from '../lib/presentation';
  import { readable } from '../lib/state';
  import type { Task } from '../lib/types';
  let { data, selected }: NodeProps = $props();
  let task = $derived(data.task as Task);
  let count = $derived(Number(data.artifacts ?? 0));
  const icon = (role: string) =>
    ({
      experiment: FileCode2,
      planner: GitBranch,
      debugger: ScanSearch,
      reviewer: ShieldCheck,
      programmer: Braces,
      verification: FlaskConical,
    })[role] ?? Circle;
  let Icon = $derived(icon(task.role));
</script>

<Handle type="target" position={data.sideEntry ? Position.Left : Position.Top} />
<div
  class:selected
  class:running={task.status === 'running'}
  class:failed={task.status === 'failed'}
  class="task-node"
  style={`--role:${identity(task.role).color}`}
>
  <div class="node-top">
    <span class="role-icon"><Icon size={15} strokeWidth={1.65} /></span><span>
      {identity(task.role).name}
    </span><span
      class="node-state"
      title={task.status === 'completed' ? 'Complete' : readable(task.status)}
    >
      {#if task.status === 'completed'}<Check size={13} />{:else if task.status === 'failed'}<X
          size={13}
        />{:else if task.status === 'running'}<LoaderCircle size={13} />{:else}<Circle
          size={9}
        />{/if}
    </span>
  </div>

  <div class="node-bottom">
    <span>
      {task.id.startsWith('revision')
        ? 'Repair'
        : task.elapsed_ms !== undefined
          ? `${(task.elapsed_ms / 1000).toFixed(1)}s`
          : ''}
    </span><span>
      {count
        ? `${count} output${count > 1 ? 's' : ''}`
        : task.elapsed_ms !== undefined
          ? `${(task.elapsed_ms / 1000).toFixed(2)}s`
          : '—'}
    </span>
  </div>
</div>
<Handle type="source" position={data.sideExit ? Position.Right : Position.Bottom} />

<style>
  .task-node {
    width: 224px;
    background: #fff;
    border: 1px solid #dce1e7;
    border-radius: 7px;
    box-shadow: 0 2px 3px #18202b03;
    overflow: hidden;
    transition:
      border-color 0.18s,
      box-shadow 0.18s;
  }
  .selected {
    border-color: #6c96d1;
    box-shadow: 0 0 0 3px #2563eb0d;
  }
  .node-top {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 12px 14px 0;
    font-size: 12px;
    font-weight: 600;
  }
  .role-icon {
    color: var(--role);
    display: flex;
    align-items: center;
  }
  .node-state {
    margin-left: auto;
    color: #7d8a95;
    display: flex;
  }
  .running {
    border-color: #6992ca;
  }
  .running .node-state {
    color: #2563eb;
    animation: rotate 2s linear infinite;
  }
  .failed .node-state {
    color: #c44444;
  }
  .node-bottom {
    border-top: 1px solid #f0f2f5;
    display: flex;
    justify-content: space-between;
    padding: 8px 14px;
    color: #929ba8;
    font-size: 9px;
    letter-spacing: 0.02em;
    text-transform: capitalize;
  }
  @keyframes rotate {
    to {
      transform: rotate(360deg);
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .running .node-state {
      animation: none;
    }
  }
</style>

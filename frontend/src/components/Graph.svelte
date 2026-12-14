<script lang="ts">
  import {
    SvelteFlow,
    Background,
    Controls,
    type Node,
    type Edge,
    type NodeTypes,
  } from '@xyflow/svelte';
  import { untrack } from 'svelte';
  import '@xyflow/svelte/dist/style.css';
  import { identity } from '../lib/presentation';
  import TaskNode from './TaskNode.svelte';
  import GraphViewport from './GraphViewport.svelte';
  import type { LabState } from '../lib/types';

  let {
    state: lab,
    selected,
    onselect,
    onedge,
  }: {
    state: LabState;
    selected: string;
    onselect: (id: string) => void;
    onedge: (id: string) => void;
  } = $props();
  const nodeTypes: NodeTypes = { task: TaskNode };
  let nodes: Node[] = $state.raw([]);
  $effect(() => {
    const next = Object.values(lab.tasks).map((task) => ({
      id: task.id,
      type: 'task',
      position: {
        x:
          task.depth === 2
            ? task.lane * 278
            : task.depth === 0
              ? 0
              : task.depth === 1
                ? 278
                : ((task.depth + 1) % 2) * 278 + task.lane * 278,
        y: task.depth < 2 ? 0 : task.depth === 2 ? 165 : Math.floor((task.depth + 1) / 2) * 165,
      },
      data: {
        task,
        artifacts: Object.values(lab.artifacts).filter((a) => a.producing_task_id === task.id)
          .length,
        sideEntry: task.depth === 1 || (task.depth >= 4 && task.depth % 2 === 0),
        sideExit: task.depth === 0 || (task.depth >= 3 && task.depth % 2 === 1),
      },
      selected: selected === task.id,
      draggable: false,
      connectable: false,
      ariaLabel: `${identity(task.role).name}, ${task.status === 'completed' ? 'Complete' : task.status === 'pending' ? 'Waiting' : task.status}`,
    }));
    untrack(() => (nodes = next));
  });
  let selectedTask = $derived(lab.tasks[selected]);
  let adjacent = $derived(
    new Set([
      selected,
      ...(selectedTask?.dependencies ?? []),
      ...Object.values(lab.tasks)
        .filter((t) => t.dependencies.includes(selected))
        .map((t) => t.id),
    ]),
  );
  let edges: Edge[] = $derived(
    lab.edges
      .filter((e) => e.kind !== 'artifact' || e.target === selected)
      .map((e) => ({
        id: e.id,
        source: e.source,
        target: e.target,
        type: 'smoothstep',
        selectable: true,
        animated: false,
        style: `stroke:${e.target === selected || e.source === selected ? '#7a98c1' : '#c8d0da'};stroke-width:${e.kind === 'artifact' ? '1' : '1.2'};${e.kind === 'verification' || e.kind === 'artifact' ? 'stroke-dasharray:4 4;' : ''}opacity:${selectedTask && !adjacent.has(e.source) && !adjacent.has(e.target) ? '.3' : '1'};`,
        interactionWidth: 16,
      })),
  );
</script>

<div class="graph-wrap">
  <SvelteFlow
    proOptions={{ hideAttribution: true }}
    {nodes}
    {edges}
    {nodeTypes}
    fitView
    fitViewOptions={{ padding: 0.12, maxZoom: 1 }}
    minZoom={0.2}
    maxZoom={1.6}
    nodesDraggable={false}
    nodesConnectable={false}
    onnodeclick={({ node }) => onselect(node.id)}
    onedgeclick={({ edge }) => onedge(edge.id)}
  >
    <Background gap={20} size={0.85} patternColor="#d7dde5" />
    <Controls showLock={false} />
    <GraphViewport count={Object.keys(lab.tasks).length} />
  </SvelteFlow>
</div>

<style>
  .graph-wrap {
    height: 100%;
    width: 100%;
    min-height: 0;
  }
</style>

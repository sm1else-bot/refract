<script lang="ts">
  import { useNodesInitialized, useSvelteFlow } from '@xyflow/svelte';
  let { count }: {count:number} = $props();
  const initialized=useNodesInitialized();
  const {fitView}=useSvelteFlow();
  let lastCount=-1;
  $effect(()=>{
    if(!initialized.current||!count||count===lastCount)return;
    const duration=lastCount<0||matchMedia('(prefers-reduced-motion: reduce)').matches?0:320;
    lastCount=count;
    void fitView({padding:.12,maxZoom:1,duration});
  });
</script>

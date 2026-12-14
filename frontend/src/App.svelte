<script lang="ts">
  import { setContext, onMount, onDestroy } from 'svelte';
  import ExecutionLab from './views/ExecutionLab.svelte';
  import PrimaryExperience from './views/PrimaryExperience.svelte';
  import './styles/primary.css';
  import { sitePath, currentRoute } from './lib/paths';
  import { ExecutionSession, SESSION } from './lib/session.svelte';
  const session = new ExecutionSession();
  setContext(SESSION, session);
  let route = $state(currentRoute());
  let labVisited = $state(currentRoute() === '/lab');
  let turnstileHost: HTMLDivElement;
  let turnstileWidget: string | undefined;
  function navigate(path: string) {
    history.pushState({}, '', sitePath(path));
    route = path;
    if (path === '/lab') labVisited = true;
  }
  $effect(() => {
    document.documentElement.dataset.presentation = route === '/lab' ? 'lab' : 'primary';
  });
  onMount(() => {
    const pop = () => {
      route = currentRoute();
      if (route === '/lab') labVisited = true;
    };
    window.addEventListener('popstate', pop);
    void session.initialize(route === '/lab').then(() => {
      if (session.config.turnstile_site_key) {
        const script = document.createElement('script');
        script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
        script.async = true;
        script.onload = () => {
          turnstileWidget = window.turnstile?.render(turnstileHost, {
            sitekey: session.config.turnstile_site_key,
            action: 'run',
            callback: (token) => (session.turnstileToken = token),
          });
        };
        document.head.appendChild(script);
        session.onTokenConsumed = () => {
          if (turnstileWidget) window.turnstile?.reset(turnstileWidget);
        };
      }
    });
    return () => window.removeEventListener('popstate', pop);
  });
  onDestroy(() => session.dispose());
</script>

<svelte:head><title>{route === '/lab' ? 'REFRACT · Execution Lab' : 'REFRACT'}</title></svelte:head>
<div
  class="presentation-root"
  data-run-id={session.lab.runId}
  data-sequence={session.lab.sequence}
  data-replay-position={session.cursor}
>
  <div class="view-host" hidden={route === '/lab'}>
    <PrimaryExperience active={route !== '/lab'} {navigate} />
  </div>
  {#if labVisited}<div class="view-host" hidden={route !== '/lab'}>
      <ExecutionLab active={route === '/lab'} {navigate} />
    </div>{/if}
</div>
<div class="turnstile-host" bind:this={turnstileHost}></div>

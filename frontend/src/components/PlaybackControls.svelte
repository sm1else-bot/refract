<script lang="ts">
  import { Play, Pause, RotateCcw, SkipForward } from '@lucide/svelte';
  import type { ExecutionSession } from '../lib/session.svelte';
  import Select from './Select.svelte';
  let { session, dark = false }: { session: ExecutionSession; dark?: boolean } = $props();
  const time = (value: number) => {
    const seconds = Math.max(0, Math.round(value / 1000));
    return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
  };
  let first = $derived(Date.parse(session.recording?.events[0]?.timestamp ?? '') || 0);
  let total = $derived(
    Math.max(0, (Date.parse(session.recording?.events.at(-1)?.timestamp ?? '') || first) - first),
  );
  let elapsed = $derived(Math.max(0, (Date.parse(session.lab.timestamp) || first) - first));
  let unavailable = $derived(
    session.loading || session.switching || !session.recording || session.isRunning,
  );
  let playLabel = $derived(session.playing ? 'Pause' : session.cursor > 1 && session.recording && session.cursor < session.recording.events.length ? 'Resume' : 'Play');
</script>

<div class="transport" class:dark aria-label="Playback controls">
  <div class="transport-buttons">
    <button
      type="button"
      aria-label="Restart"
      title="Restart"
      disabled={unavailable}
      onclick={() => session.restart()}
    >
      <RotateCcw size={14} />
    </button>
    <button
      type="button"
      aria-label={playLabel}
      title={playLabel}
      disabled={unavailable}
      onclick={() => session.play()}
    >
      {#if session.playing}<Pause size={13} fill="currentColor" />{:else}<Play
          size={13}
          fill="currentColor"
        />{/if}
    </button>
    <button
      type="button"
      aria-label="Next step"
      title="Next step"
      disabled={unavailable}
      onclick={() => session.step()}
    >
      <SkipForward size={14} />
    </button>
    <Select
      label="Speed"
      value={String(session.speed)}
      options={[0.5, 1, 2, 4].map((value) => ({ value: String(value), label: `${value}×` }))}
      {dark}
      compact
      onchange={(value) => (session.speed = Number(value))}
    />
  </div>
  <input
    aria-label="Execution timeline"
    aria-valuetext={`${time(elapsed)} / ${time(total)}`}
    type="range"
    min="0"
    max={session.recording?.events.length ?? 1}
    value={session.cursor}
    disabled={unavailable}
    oninput={(event) => {
      session.playing = false;
      session.seek(Number(event.currentTarget.value));
    }}
  />
  <span class="transport-time">{time(elapsed)} / {time(total)}</span>
</div>

<style>
  .transport {
    display: flex;
    align-items: center;
    gap: 18px;
    width: 100%;
    min-width: 0;
    color: #74869b;
    font-size: 10px;
  }
  .transport-buttons {
    display: flex;
    align-items: center;
    gap: 8px;
    flex-shrink: 0;
  }
  .transport button {
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 6px !important;
    width: 27px;
    height: 27px;
    border: 1px solid transparent;
    border-radius: 4px;
    background: transparent;
    color: inherit;
    cursor: pointer;
  }
  .transport button:hover:not(:disabled) {
    background: #718da412;
    border-color: #879ab53b;
  }
  .transport button:disabled {
    opacity: 0.35;
    cursor: default;
  }
  .transport input {
    flex: 1;
    min-width: 60px;
    height: 3px;
    accent-color: #6797ad;
    cursor: pointer;
  }
  .transport-time {
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
    font-size: 10px;
  }
  .dark {
    color: #8ca7bf;
  }
  .dark input {
    accent-color: #78ced7;
  }
  .transport button:focus-visible {
    outline: 2px solid #69c5d0;
    outline-offset: 2px;
  }
</style>

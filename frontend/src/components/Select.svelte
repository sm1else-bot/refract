<script lang="ts">
  import { onMount, tick } from 'svelte';
  import { ChevronDown, Check } from '@lucide/svelte';
  let {
    value,
    options,
    label,
    placeholder = 'Choose',
    disabled = false,
    dark = false,
    compact = false,
    onchange,
  }: {
    value: string;
    options: { value: string; label: string; detail?: string }[];
    label: string;
    placeholder?: string;
    disabled?: boolean;
    dark?: boolean;
    compact?: boolean;
    onchange: (value: string) => void;
  } = $props();
  let open = $state(false),
    focusIndex = $state(0);
  let position = $state({ left: 0, top: 0, width: 260, height: 320 });
  let host: HTMLDivElement, trigger: HTMLButtonElement;
  let menu = $state<HTMLDivElement>();
  let selected = $derived(options.find((option) => option.value === value));
  const id = $props.id();
  let typed = '',
    typedAt = 0;
  async function show(last = false) {
    if (disabled || !options.length) return;
    const rect = trigger.getBoundingClientRect(),
      height = Math.min(380, innerHeight - 24, options.length * 49 + 12);
    position = {
      left: Math.max(
        12,
        Math.min(rect.left, innerWidth - Math.max(rect.width, compact ? 170 : 300) - 12),
      ),
      top:
        rect.bottom + height + 8 > innerHeight
          ? Math.max(12, rect.top - height - 6)
          : rect.bottom + 6,
      width: Math.min(innerWidth - 24, Math.max(rect.width, compact ? 170 : 300)),
      height,
    };
    focusIndex = last
      ? options.length - 1
      : Math.max(
          0,
          options.findIndex((option) => option.value === value),
        );
    open = true;
    await tick();
    const actualHeight = menu?.getBoundingClientRect().height ?? height;
    position = {
      ...position,
      top:
        rect.bottom + actualHeight + 8 > innerHeight
          ? Math.max(12, rect.top - actualHeight - 6)
          : rect.bottom + 6,
    };
    focus();
  }
  function focus() {
    const option = menu?.querySelectorAll<HTMLButtonElement>('[role="option"]')[focusIndex];
    option?.focus();
    option?.scrollIntoView({ block: 'nearest' });
  }
  function close(restore = false) {
    open = false;
    if (restore) trigger?.focus();
  }
  function choose(next: string) {
    onchange(next);
    close(true);
  }
  function keys(event: KeyboardEvent) {
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      close(true);
      return;
    }
    if (event.key === 'Tab') {
      close(true);
      return;
    }
    if (['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) {
      event.preventDefault();
      focusIndex =
        event.key === 'Home'
          ? 0
          : event.key === 'End'
            ? options.length - 1
            : (focusIndex + (event.key === 'ArrowDown' ? 1 : -1) + options.length) % options.length;
      focus();
    } else if (event.key.length === 1 && event.key !== ' ' && !event.ctrlKey && !event.metaKey) {
      typed = Date.now() - typedAt > 650 ? event.key : typed + event.key;
      typedAt = Date.now();
      const found = options.findIndex((option) =>
        option.label.toLowerCase().startsWith(typed.toLowerCase()),
      );
      if (found >= 0) {
        focusIndex = found;
        focus();
      }
    }
  }
  onMount(() => {
    const outside = (event: PointerEvent) => {
      if (!host.contains(event.target as Node)) close();
    };
    const resize = () => close();
    document.addEventListener('pointerdown', outside);
    window.addEventListener('resize', resize);
    return () => {
      document.removeEventListener('pointerdown', outside);
      window.removeEventListener('resize', resize);
    };
  });
</script>

<div class="select-control" class:dark class:compact bind:this={host}>
  <button
    class="select-trigger"
    bind:this={trigger}
    type="button"
    aria-label={label}
    aria-haspopup="listbox"
    aria-expanded={open}
    aria-controls={id}
    {disabled}
    onclick={() => (open ? close() : show())}
    onkeydown={(event) => {
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault();
        void show(event.key === 'ArrowUp');
      }
    }}
  >
    <span>{selected?.label ?? placeholder}</span><ChevronDown size={13} />
  </button>
  {#if open}<div
      {id}
      class="select-menu"
      role="listbox"
      aria-label={label}
      bind:this={menu}
      tabindex="-1"
      onkeydown={keys}
      style={`left:${position.left}px;top:${position.top}px;width:${position.width}px;max-height:${position.height}px`}
    >
      {#each options as option, index}<button
          type="button"
          role="option"
          aria-selected={option.value === value}
          tabindex={index === focusIndex ? 0 : -1}
          onclick={() => choose(option.value)}
        >
          <span>
            <span>{option.label}</span>{#if option.detail}<small>{option.detail}</small>{/if}
          </span>{#if option.value === value}<Check size={13} />{/if}
        </button>{/each}
    </div>{/if}
</div>

<style>
  .select-control {
    --s-bg: #fff;
    --s-ink: #46566a;
    --s-line: #dce2ea;
    --s-hover: #edf3f8;
    display: inline-flex;
    min-width: 0;
    max-width: 100%;
    color: var(--s-ink);
  }
  .dark {
    --s-bg: #111c29;
    --s-ink: #c6d5e6;
    --s-line: #2a3c50;
    --s-hover: #1d3043;
  }
  .select-trigger {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 14px;
    min-width: 0;
    width: 100%;
    padding: 9px 11px !important;
    border: 1px solid var(--s-line) !important;
    border-radius: 5px;
    background: var(--s-bg) !important;
    color: var(--s-ink) !important;
    font: inherit;
    font-size: 12px;
    cursor: pointer;
    box-shadow: none;
  }
  .select-trigger > span {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .select-trigger > :global(svg) {
    flex-shrink: 0;
    opacity: 0.7;
  }
  .select-trigger:disabled {
    opacity: 0.45;
    cursor: default;
  }
  .select-trigger:hover:not(:disabled) {
    border-color: #6898ad !important;
  }
  .select-trigger:focus-visible,
  .select-menu button:focus-visible {
    outline: 2px solid #69c5d0;
    outline-offset: 2px;
  }
  .compact .select-trigger {
    padding: 5px 8px !important;
    font-size: 10px;
    gap: 9px;
    background: transparent !important;
  }
  .select-menu {
    position: fixed;
    z-index: 1000;
    padding: 5px;
    border: 1px solid var(--s-line);
    border-radius: 7px;
    background: var(--s-bg);
    color: var(--s-ink);
    box-shadow: 0 12px 35px #0004;
    overflow-y: auto;
    overscroll-behavior: contain;
  }
  .select-menu button {
    width: 100%;
    display: flex;
    align-items: center;
    justify-content: space-between;
    text-align: left;
    padding: 10px !important;
    border: 0 !important;
    border-radius: 3px;
    color: var(--s-ink) !important;
    background: transparent !important;
    font: inherit;
    font-size: 12px;
    cursor: pointer;
    line-height: 1.45;
  }
  .select-menu button > span {
    display: flex;
    flex-direction: column;
    gap: 2px;
  }
  .select-menu small {
    font-size: 10px;
    opacity: 0.6;
    text-transform: capitalize;
  }
  .select-menu button:hover,
  .select-menu button:focus {
    background: var(--s-hover) !important;
  }
  .select-menu button[aria-selected='true'] {
    color: #299bae !important;
  }
  .dark .select-menu button[aria-selected='true'] {
    color: #78ced7 !important;
  }
</style>

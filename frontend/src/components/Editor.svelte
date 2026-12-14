<script lang="ts">
  import { onMount, untrack } from 'svelte';
  import * as monaco from 'monaco-editor/editor/editor.api';
  import 'monaco-editor/languages/definitions/python/register';
  import 'monaco-editor/languages/definitions/javascript/register';
  import 'monaco-editor/languages/definitions/typescript/register';
  import 'monaco-editor/languages/definitions/sql/register';
  import 'monaco-editor/languages/definitions/lua/register';
  import EditorWorker from 'monaco-editor/editor/editor.worker?worker';
  import { identity, type ChangeRegion } from '../lib/presentation';

  let {
    source,
    language = 'python',
    original = '',
    diff = false,
    active = true,
    dark = false,
    readOnly = true,
    highlight,
    followChanges = false,
    onChange,
  }: {
    source: string;
    language?: string;
    original?: string;
    diff?: boolean;
    active?: boolean;
    dark?: boolean;
    readOnly?: boolean;
    highlight?: { regions: ChangeRegion[]; role: string; label: string };
    followChanges?: boolean;
    onChange?: (source: string) => void;
  } = $props();
  let host: HTMLDivElement;
  let diffHost: HTMLDivElement;
  let editor: monaco.editor.IStandaloneCodeEditor | undefined;
  let comparison: monaco.editor.IStandaloneDiffEditor | undefined;
  let current: monaco.editor.ITextModel | undefined;
  let before: monaco.editor.ITextModel | undefined;
  let mounted = $state(false);
  let decorations: monaco.editor.IEditorDecorationsCollection | undefined;
  let lastManualScroll = 0;
  let programmatic = false;
  const options = {
    theme: 'refract',
    automaticLayout: true,
    fontFamily: '"SFMono-Regular", Consolas, "Liberation Mono", monospace',
    fontSize: 12,
    lineHeight: 22,
    minimap: { enabled: false },
    readOnly: true,
    scrollBeyondLastLine: false,
    padding: { top: 18 },
    renderLineHighlight: 'none' as const,
    overviewRulerLanes: 0,
    hideCursorInOverviewRuler: true,
    lineNumbersMinChars: 3,
    folding: false,
    wordWrap: 'off' as const,
    scrollbar: { verticalScrollbarSize: 5, horizontalScrollbarSize: 5 },
    contextmenu: false,
    accessibilitySupport: 'auto' as const,
  };

  onMount(() => {
    self.MonacoEnvironment = { getWorker: () => new EditorWorker() };
    monaco.editor.defineTheme('refract', {
      base: 'vs',
      inherit: true,
      rules: [
        { token: 'comment', foreground: '87928F', fontStyle: 'italic' },
        { token: 'keyword', foreground: '8057A3' },
        { token: 'string', foreground: '487365' },
        { token: 'number', foreground: 'B07934' },
        { token: 'identifier', foreground: '354354' },
      ],
      colors: {
        'editor.background': '#FFFFFF',
        'editor.foreground': '#354354',
        'editorLineNumber.foreground': '#B6BEC7',
        'editorLineNumber.activeForeground': '#657181',
        'editor.lineHighlightBackground': '#F7F8FA',
        'editor.selectionBackground': '#DCE8FA',
        'editorIndentGuide.background1': '#EDF0F3',
        'diffEditor.insertedTextBackground': '#16835B18',
        'diffEditor.removedTextBackground': '#C4444418',
      },
    });
    monaco.editor.defineTheme('refract-dark', {
      base: 'vs-dark',
      inherit: true,
      rules: [
        { token: 'comment', foreground: '758697', fontStyle: 'italic' },
        { token: 'keyword', foreground: 'BC9BF3' },
        { token: 'string', foreground: '9DC6A3' },
        { token: 'number', foreground: 'E4B77D' },
        { token: 'identifier', foreground: 'CCD6E3' },
      ],
      colors: {
        'editor.background': '#0C121C',
        'editor.foreground': '#CCD6E3',
        'editorLineNumber.foreground': '#435164',
        'editorLineNumber.activeForeground': '#8496AE',
        'editor.lineHighlightBackground': '#111C2A',
        'editor.selectionBackground': '#244257',
        'editorIndentGuide.background1': '#1C2938',
        'editorCursor.foreground': '#78CED7',
        'diffEditor.insertedTextBackground': '#72C7A224',
        'diffEditor.removedTextBackground': '#DE8F9224',
        'diffEditor.insertedLineBackground': '#72C7A20B',
        'diffEditor.removedLineBackground': '#DE8F920B',
      },
    });
    if (active) monaco.editor.setTheme(dark ? 'refract-dark' : 'refract');
    current = monaco.editor.createModel(source, language);
    before = monaco.editor.createModel(original, language);
    editor = monaco.editor.create(host, {
      ...options,
      theme: active ? (dark ? 'refract-dark' : 'refract') : undefined,
      model: current,
      readOnly,
      fontFamily: dark ? '"JetBrains Mono", Consolas, monospace' : options.fontFamily,
      fontSize: dark ? 13 : 12,
      lineHeight: dark ? 25 : 22,
      wordWrap: dark ? 'on' : 'off',
      padding: { top: dark ? 24 : 18, bottom: 24 },
    });
    decorations = editor.createDecorationsCollection();
    const scrolled = editor.onDidScrollChange((e) => {
      if (e.scrollTopChanged && !programmatic && active) lastManualScroll = Date.now();
    });
    const changed = current.onDidChangeContent(() => {
      if (!programmatic && !readOnly) onChange?.(current!.getValue());
    });
    mounted = true;
    return () => {
      scrolled.dispose();
      changed.dispose();
      decorations?.clear();
      comparison?.setModel(null);
      comparison?.dispose();
      editor?.setModel(null);
      editor?.dispose();
      current?.dispose();
      before?.dispose();
    };
  });

  $effect(() => {
    if (mounted && active) {
      monaco.editor.setTheme(dark ? 'refract-dark' : 'refract');
      editor?.layout();
      comparison?.layout();
    }
  });
  $effect(() => {
    if (!mounted) return;
    if (current) monaco.editor.setModelLanguage(current, language);
    if (before) monaco.editor.setModelLanguage(before, language);
    if (current?.getValue() !== source) {
      const view = editor?.saveViewState();
      programmatic = true;
      current?.setValue(source);
      if (view) editor?.restoreViewState(view);
      if (
        active &&
        followChanges &&
        Date.now() - lastManualScroll > 5000 &&
        highlight?.regions.length
      )
        editor?.revealLineInCenterIfOutsideViewport(highlight.regions[0].start);
      requestAnimationFrame(() => (programmatic = false));
    }
    if (before?.getValue() !== original) before?.setValue(original);
  });
  $effect(() => {
    if (!mounted) return;
    const role = /^[a-z_]+$/.test(highlight?.role ?? '') ? highlight!.role : 'programmer';
    decorations?.set(
      (highlight?.regions ?? []).map((region) => {
        const owner = /^[a-z_]+$/.test(region.role ?? '') ? region.role! : role;
        return ({
        range: new monaco.Range(region.start, 1, region.end, 1),
        options: {
          isWholeLine: true,
          className: `refract-change-${owner}`,
          linesDecorationsClassName: `refract-gutter-${owner}${region.kind === 'removed' ? ' refract-deletion' : ''}`,
          hoverMessage: {
            value: `${identity(owner).name}: ${region.kind === 'removed' ? 'removed lines before this location' : 'new or modified lines'}`,
          },
        },
      }); }),
    );
    editor?.updateOptions({ readOnly });
  });
  $effect(() => {
    if (!mounted || !diff) return;
    untrack(() => {
      if (!comparison) {
        comparison = monaco.editor.createDiffEditor(diffHost, {
          ...options,
          renderSideBySide: false,
          renderOverviewRuler: false,
        });
        comparison.setModel({ original: before!, modified: current! });
      }
      comparison.layout();
    });
  });
</script>

<div class="editor" hidden={diff} bind:this={host} aria-label="Source editor"></div>
<div
  class="editor"
  hidden={!diff}
  bind:this={diffHost}
  aria-label="Source revision comparison"
></div>

<style>
  .editor {
    height: 100%;
    min-height: 0;
    width: 100%;
    overflow: hidden;
  }
  .editor[hidden] {
    display: none;
  }
</style>

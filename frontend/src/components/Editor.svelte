<script lang="ts">
  import { onMount, untrack } from 'svelte';
  import * as monaco from 'monaco-editor/editor/editor.api';
  import 'monaco-editor/languages/definitions/python/register';
  import EditorWorker from 'monaco-editor/editor/editor.worker?worker';

  let { source, original = '', diff = false, active = true }: {source: string; original?: string; diff?: boolean; active?: boolean} = $props();
  let host: HTMLDivElement;
  let diffHost: HTMLDivElement;
  let editor: monaco.editor.IStandaloneCodeEditor | undefined;
  let comparison: monaco.editor.IStandaloneDiffEditor | undefined;
  let current: monaco.editor.ITextModel | undefined;
  let before: monaco.editor.ITextModel | undefined;
  let mounted = $state(false);
  const options = {theme:'refract',automaticLayout:true,fontFamily:'"SFMono-Regular", Consolas, "Liberation Mono", monospace',fontSize:12,lineHeight:22,minimap:{enabled:false},readOnly:true,scrollBeyondLastLine:false,padding:{top:18},renderLineHighlight:'none' as const,overviewRulerLanes:0,hideCursorInOverviewRuler:true,lineNumbersMinChars:3,folding:false,wordWrap:'off' as const,scrollbar:{verticalScrollbarSize:5,horizontalScrollbarSize:5},contextmenu:false,accessibilitySupport:'auto' as const};

  onMount(()=>{
    self.MonacoEnvironment = { getWorker:()=>new EditorWorker() };
    monaco.editor.defineTheme('refract', {base:'vs',inherit:true,rules:[
      {token:'comment',foreground:'87928F',fontStyle:'italic'},
      {token:'keyword',foreground:'8057A3'}, {token:'string',foreground:'487365'},
      {token:'number',foreground:'B07934'}, {token:'identifier',foreground:'354354'},
    ],colors:{'editor.background':'#FFFFFF','editor.foreground':'#354354','editorLineNumber.foreground':'#B6BEC7','editorLineNumber.activeForeground':'#657181','editor.lineHighlightBackground':'#F7F8FA','editor.selectionBackground':'#DCE8FA','editorIndentGuide.background1':'#EDF0F3','diffEditor.insertedTextBackground':'#16835B18','diffEditor.removedTextBackground':'#C4444418'}});
    monaco.editor.setTheme('refract');
    current=monaco.editor.createModel(source,'python');
    before=monaco.editor.createModel(original,'python');
    editor=monaco.editor.create(host,{...options,model:current});
    mounted=true;
    return ()=>{comparison?.setModel(null);comparison?.dispose();editor?.setModel(null);editor?.dispose();current?.dispose();before?.dispose();};
  });

  $effect(()=>{
    if(mounted&&active)monaco.editor.setTheme('refract');
  });
  $effect(()=>{
    if(!mounted) return;
    if(current?.getValue()!==source) current?.setValue(source);
    if(before?.getValue()!==original) before?.setValue(original);
  });
  $effect(()=>{
    if(!mounted || !diff)return;
    untrack(()=>{
      if(!comparison){
        comparison=monaco.editor.createDiffEditor(diffHost,{...options,renderSideBySide:false,renderOverviewRuler:false});
        comparison.setModel({original:before!,modified:current!});
      }
      comparison.layout();
    });
  });
</script>

<div class="editor" hidden={diff} bind:this={host} aria-label="Python source editor"></div>
<div class="editor" hidden={!diff} bind:this={diffHost} aria-label="Source revision comparison"></div>

<style>.editor {height:100%;min-height:0;width:100%;overflow:hidden;}.editor[hidden]{display:none;}</style>

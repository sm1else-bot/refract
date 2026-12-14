import {expect,it} from 'vitest';
import {emptyState} from '../src/lib/state';
import {revisionAttribution} from '../src/lib/presentation';
import type {Artifact, Task} from '../src/lib/types';
it('preserves shifted surviving line authors through formatting, optimization and docs',()=>{
 const state=emptyState();
 const artifact=(id:string,type:string,content:string,parents:string[]=[])=>({id,type,content,parents,producing_task_id:id} as Artifact);
 const original=artifact('original','original_source','keep\nold\nend\n');
 const syntax=artifact('syntax','code_revision','keep\nformatted\nend\n',['original']);
 const optimize=artifact('optimize','code_revision','keep\nformatted\nfast\nend\n',['syntax']);
 const docs=artifact('docs','code_revision','comment\nkeep\nformatted\nfast\nend\n',['optimize']);
 state.artifacts={original,syntax,optimize,docs};
 state.tasks={syntax:{role:'syntax_fixer'} as Task,optimize:{role:'optimizer'} as Task,docs:{role:'documentarian'} as Task};
 expect(revisionAttribution(state,docs)).toEqual([
  {start:1,end:1,kind:'added',role:'documentarian'},
  {start:3,end:3,kind:'added',role:'syntax_fixer'},
  {start:4,end:4,kind:'added',role:'optimizer'},
 ]);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
test('local selection, restart, search and folder changes discard revealed material',async()=>{
 const html=readFileSync('tools/personal-review.html','utf8'), nodes=new Map();
 const get=id=>{if(!nodes.has(id))nodes.set(id,{value:'',textContent:'',replaceChildren(...options){this.options=options;this.value='';}});return nodes.get(id);};
 const buttons=['source.json','explanation.md'].map(file=>({dataset:{file}}));
 const Option=class {constructor(label,value){this.label=label;this.value=value;}};
 vm.runInNewContext(html.match(/<script>([\s\S]*)<\/script>/)[1],{document:{getElementById:get,querySelectorAll:()=>buttons},Option,URL});
 const file=(name,text)=>({webkitRelativePath:'materials/TEST-001/'+name,text:async()=>text});
 get('files').files=[file('source.json',JSON.stringify({title:'試験用',round:2,question:4})),file('explanation.md','PRIVATE')];
 await get('files').onchange();
 get('search').value='第2回 第4問';get('search').oninput();
 assert.equal(get('list').options[1].label,'試験用');
 get('list').value='TEST-001';await get('list').onchange();
 assert.match(get('content').textContent,/未収集/);assert.equal(get('extra').hidden,true);
 await buttons[1].onclick();assert.equal(get('material').textContent,'PRIVATE');
 await get('restart').onclick();assert.equal(get('material').textContent,'');
 get('files').files=[];await get('files').onchange();assert.equal(get('review').hidden,true);
 assert.match(html,/connect-src 'none'/);assert.doesNotMatch(html,/fetch\(|localStorage|innerHTML/);
});
test('Pages build allowlist excludes private viewer and materials',()=>{
 const build=readFileSync('scripts/build.mjs','utf8');assert.doesNotMatch(build,/personal-review|source\.json|initial_wrong|revised\.py|materials/);
});

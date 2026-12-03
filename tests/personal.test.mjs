import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import vm from 'node:vm';
test('personal viewer reveals only explicitly selected material and clears on folder change',async()=>{
 const html=readFileSync('tools/personal-review.html','utf8'),nodes=new Map();
 const get=id=>{if(!nodes.has(id))nodes.set(id,{textContent:'',hidden:true,value:'',replaceChildren(){this.textContent='';},append(){}});return nodes.get(id);};
 const buttons=['problem.md','source.json','initial_wrong.py','revised.py','explanation.md'].map(file=>({dataset:{file}}));
 vm.runInNewContext(html.match(/<script>([\s\S]*)<\/script>/)[1],{document:{getElementById:get,querySelectorAll:()=>buttons,createElement:()=>({})},URL,Map});
 get('files').files=[{webkitRelativePath:'materials/TEST-001/explanation.md',text:async()=> 'PRIVATE-ANSWER'}];get('files').onchange();get('id').value='TEST-001';get('open').onclick();
 assert.doesNotMatch(get('content').textContent,/PRIVATE-ANSWER/);assert.match(get('content').textContent,/保存保留/);
 await buttons[4].onclick();assert.equal(get('content').textContent,'PRIVATE-ANSWER');
 get('files').files=[];get('files').onchange();assert.equal(get('content').textContent,'');assert.equal(get('nav').hidden,true);
 assert.match(html,/connect-src 'none'/);assert.doesNotMatch(html,/fetch\(|localStorage|innerHTML|edukoi|正三角/);
});
test('Pages build allowlist excludes private viewer and materials',()=>{
 const build=readFileSync('scripts/build.mjs','utf8');assert.doesNotMatch(build,/personal-review|source\.json|initial_wrong|revised\.py|materials/);
});

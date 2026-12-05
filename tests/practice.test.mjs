import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {buildModel,PROBLEM_FIELDS,REVIEW_FIELDS} from '../docs/model.js';

test('practice UUID accepted unchanged; problem IDs and other event IDs stay strict',()=>{
  const problem='TEST-DEMO,1,Test,Test,original,,text,,,user_weak,original,2026-01-01,fixture';
  const problems=PROBLEM_FIELDS.join(',')+'\n'+problem;
  const key='RUN-12adfe29-e012-4001-a123-012345abcdef';
  const reviews=REVIEW_FIELDS.join(',')+'\n'+key+',,TEST-DEMO,0,2026-01-01,,1,true,false,';
  assert.equal(buildModel(problems,reviews).histories.get('TEST-DEMO')[0].record_id,key);
  assert.throws(()=>buildModel(problems,reviews.replace(key,'lowercase')));
  assert.throws(()=>buildModel(problems.replace('TEST-DEMO','invalid'),reviews));
});

test('only opted-in records survive a new tab; drafts and other applications stay separate',()=>{
  const backing=new Map([['practice-submission:foreign','unrelated']]);
  const disk=new Proxy({getItem:k=>backing.get(k)??null,setItem:(k,v)=>backing.set(k,v),removeItem:k=>backing.delete(k)},{
    ownKeys:()=>[...backing.keys()],getOwnPropertyDescriptor:()=>({configurable:true,enumerable:true})
  });
  const retain={checked:false};
  function newTab(){
    return vm.runInNewContext(readFileSync(new URL('../practice/records.js',import.meta.url),'utf8')+'\nstorage',{
      URLSearchParams,location:{search:''},localStorage:disk,document:{getElementById:()=>retain}
    });
  }
  let tab=newTab();tab.setItem('practice-submission:tab','1');assert.equal(backing.size,1);
  retain.checked=true;tab.setItem('practice-submission:kept','2');tab.setItem('practice-draft:demo','draft');
  tab=newTab();assert.equal(tab.getItem('practice-submission:kept'),'2');assert.equal(tab.getItem('practice-draft:demo'),null);
  assert.equal(tab.getItem('practice-submission:tab'),null);assert.equal(tab.getItem('practice-submission:foreign'),null);
  assert.equal(tab.length,1);assert.equal(backing.get('practice-submission:foreign'),'unrelated');
});

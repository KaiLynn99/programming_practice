import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
export function assertAppendOnly(oldText, newText, name='CSV') {
  const old = oldText.replace(/\r\n/g,'\n').replace(/^\uFEFF/,'');
  const next = newText.replace(/\r\n/g,'\n').replace(/^\uFEFF/,'');
  if (!next.startsWith(old.endsWith('\n') ? old : `${old}\n`) && next!==old) throw Error(`${name}: existing rows must not be deleted, reordered or overwritten`);
}
if (process.argv[1]?.endsWith('check-append.mjs')) {
  const ref=process.argv[2]; if(!ref || !/^[a-zA-Z0-9_./-]+$/.test(ref) || ref.startsWith('-')) throw Error('Pass a base commit SHA or ref');
  const paths=execFileSync('git',['ls-tree','-r','--name-only',ref],{encoding:'utf8'}).split('\n');
  for(const path of ['data/problems.csv','data/review_log.csv']) {
    if(!paths.includes(path))continue;
    const old=execFileSync('git',['show',`${ref}:${path}`],{encoding:'utf8'});
    assertAppendOnly(old,readFileSync(path,'utf8'),path);
  }
  console.log('Append-only history verified against '+ref);
}

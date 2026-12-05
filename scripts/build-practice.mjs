import {copyFileSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {dirname,join} from 'node:path';
import {createHash} from 'node:crypto';

export function buildPractice(output,histories){
  const files=[
    'index.html','style.css','catalog.js','editor.js','practice.js','records.js','review.js','layout.js','executor.js','runner.js',
    'runtime/pyodide.js','runtime/pyodide.asm.js','runtime/pyodide.asm.wasm','runtime/python_stdlib.zip','runtime/pyodide-lock.json','runtime/LICENSE',
    'demo/catalog.json','demo/DEMO-SIGNAL-001/source.json','demo/DEMO-SIGNAL-001/problem.md','demo/DEMO-SIGNAL-001/cases.json'
  ];
  for(const file of files){
    const target=join(output,'practice',file);
    mkdirSync(dirname(target),{recursive:true});
    copyFileSync(join('practice',file),target);
  }
  const rounds=Object.fromEntries(Array.from(histories,([id,rows])=>[id,Math.max(-1,...rows.map(r=>Number(r.round)))+1]));
  writeFileSync(join(output,'practice','rounds.js'),'const KNOWN_NEXT_ROUND='+JSON.stringify(rounds)+';\n');
  const broker=readFileSync('practice/broker.js','utf8').replaceAll('\r\n','\n');
  const hash=createHash('sha256').update(broker).digest('base64');
  const policy="default-src 'none'; connect-src 'none'; worker-src blob:; script-src 'sha256-"+hash+"' 'wasm-unsafe-eval'; base-uri 'none'; form-action 'none'";
  writeFileSync(join(output,'practice','worker-frame.html'),'<!doctype html><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="'+policy+'"><script>'+broker+'</script>');
}

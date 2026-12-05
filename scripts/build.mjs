import { mkdirSync, copyFileSync, rmSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {buildPractice} from './build-practice.mjs';
import { model, problemPages } from './validate.mjs';
const output = resolve('_site');
if(output !== resolve(process.cwd(),'_site')) throw Error('Unsafe output path');
rmSync(output,{recursive:true,force:true});
mkdirSync(`${output}/data`,{recursive:true});
for(const name of ['index.html','style.css','dashboard.js','model.js','worker.js','problem-links.js']) copyFileSync(`docs/${name}`,`${output}/${name}`);
for(const name of ['problems.csv','review_log.csv']) copyFileSync(`data/${name}`,`${output}/data/${name}`);
mkdirSync(`${output}/problems`, {recursive:true});
for (const page of problemPages) writeFileSync(`${output}/problems/${page.id}.html`, page.html);
console.log('Built _site: dashboard, two CSV files and answer-free problem pages. No solutions, sources, or fixtures.');

buildPractice(output,model.histories);

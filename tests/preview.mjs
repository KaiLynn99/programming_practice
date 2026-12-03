// Build a separate synthetic preview outside the repo. Production data is untouched.
import { mkdirSync,copyFileSync,writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { smallFixture } from './fixtures/synthetic.mjs';
const dir=resolve('../synthetic-preview');mkdirSync(`${dir}/data`,{recursive:true});
for(const f of ['index.html','style.css','dashboard.js','model.js','worker.js','problem-links.js'])copyFileSync(`docs/${f}`,`${dir}/${f}`);
const [p,r]=smallFixture();writeFileSync(`${dir}/data/problems.csv`,p);writeFileSync(`${dir}/data/review_log.csv`,r);
console.log('Synthetic-only preview: '+dir);

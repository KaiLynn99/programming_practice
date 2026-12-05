import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { resolve, dirname, extname } from 'node:path';
import { buildModel } from '../docs/model.js';
import { collectProblemPages } from './problem-pages.mjs';
// Use URL-based reads to support spaces and Windows paths.
export const model = buildModel(readFileSync(new URL('../data/problems.csv', import.meta.url),'utf8'), readFileSync(new URL('../data/review_log.csv', import.meta.url),'utf8'));
export const problemPages = collectProblemPages(model);
const base = resolve(process.cwd());
function walk(dir) { return readdirSync(dir,{withFileTypes:true}).flatMap(e=>e.name.startsWith('.') || ['node_modules','_site'].includes(e.name) ? [] : e.isDirectory()?walk(resolve(dir,e.name)):[resolve(dir,e.name)]); }
for(const path of walk(base).filter(p=>extname(p)==='.md')) {
  const text = readFileSync(path,'utf8').replace(/```[\s\S]*?```/g,'');
  for(const match of text.matchAll(/\]\(([^)]+)\)/g)) {
    const link=match[1];if(/^(https?:|#)/.test(link))continue;
    const target=resolve(dirname(path),link.split('#')[0]);
    if(!existsSync(target))throw Error(`Broken link: ${path} -> ${link}`);
  }
}
console.log(`Validated CSV: ${model.problems.size} problems, ${model.overview.total} effective attempts; Markdown relative links OK.`);

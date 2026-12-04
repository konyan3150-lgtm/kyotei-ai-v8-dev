// Guard for the Cloudflare Workers static-assets upload of the dev site.
// Checks the config and the per-version limits (20,000 files, 25 MiB per file) on the files that would be uploaded.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
const root=path.resolve(import.meta.dirname,'..');
const cfg=JSON.parse(fs.readFileSync(path.join(root,'wrangler.jsonc'),'utf8').replace(/^\s*\/\/.*$/gm,''));
assert.equal(cfg.name,'kyotei-ai-v8-dev');assert.equal(cfg.assets?.directory,'.');assert.ok(!cfg.main,'assets-only Worker');
const ignore=fs.readFileSync(path.join(root,'.assetsignore'),'utf8').split('\n').map(s=>s.trim()).filter(Boolean);
for(const x of ['.git','.github','wrangler.jsonc'])assert.ok(ignore.includes(x),`.assetsignore lists ${x}`);
const top=new Set(ignore);let files=0,largest={size:0,file:''};
(function walk(dir,rel){for(const e of fs.readdirSync(dir,{withFileTypes:true})){const r=rel?`${rel}/${e.name}`:e.name;if(!rel&&top.has(e.name))continue;
  if(e.isDirectory())walk(path.join(dir,e.name),r);else if(e.isFile()){files++;const s=fs.statSync(path.join(dir,e.name)).size;if(s>largest.size)largest={size:s,file:r};}}})(root,'');
assert.ok(files<20000,`asset files ${files} must stay under 20,000`);
assert.ok(largest.size<=25*1024*1024,`largest asset ${largest.file} ${(largest.size/1048576).toFixed(1)} MiB must be <= 25 MiB`);
console.log(`cloudflare assets OK: ${files} files, largest ${largest.file} ${(largest.size/1048576).toFixed(1)} MiB`);

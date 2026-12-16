import http from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root=path.dirname(fileURLToPath(import.meta.url));
const port=Number(process.env.PORT||4173);
const names=['header','about','stack','stats','languages','streak','projects-heading','project-1','project-2','project-3','project-4','link-1','link-2','link-3','link-4','footer'];
const esc=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const cardList=mode=>names.map(name=>`<img src="/profile/cards/${name}-${mode}.svg" alt="${esc(name)} profile card">`).join('');
const html=`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Anesu · Animated GitHub profile cards</title>
<style>
*{box-sizing:border-box}body{margin:0;background:#e8e4e0;color:#241517;font:14px system-ui,sans-serif}.top{position:sticky;top:0;z-index:2;display:flex;align-items:center;justify-content:space-between;padding:12px 20px;background:#241517;color:#fff}.top a{color:#fff;margin-left:16px}.panes{display:flex;gap:20px;align-items:flex-start;justify-content:center;padding:20px}.theme{width:min(960px,calc(100vw - 32px));padding:12px;border-radius:12px}.theme h2{margin:3px 0 12px;font-size:14px;letter-spacing:.1em}.light{background:#FBF3EC;color:#1E0B0C}.dark{background:#140A0B;color:#FBF3EC}.cards{display:flex;flex-wrap:wrap;gap:8px;justify-content:center}.cards img{display:block;width:100%;height:auto;margin-bottom:4px}.cards img[src*="stats-"] ,.cards img[src*="languages-"]{width:calc(50% - 4px)}.cards img[src*="project-"]{width:calc(50% - 4px)}.cards img[src*="link-"]{width:calc(25% - 6px)}.hint{max-width:960px;margin:0 auto 24px;padding:0 20px;color:#55494a}@media(max-width:1200px){.panes{flex-direction:column;align-items:center}}@media(max-width:560px){.cards img[src*="stats-"],.cards img[src*="languages-"],.cards img[src*="project-"]{width:100%}.cards img[src*="link-"]{width:calc(50% - 4px)}}
</style><header class="top"><strong>ANESU / PROFILE CARDS</strong><nav><a href="#light">Light theme</a><a href="#dark">Dark theme</a><a href="/README.md">README.md</a></nav></header><p class="hint">Local preview at GitHub README width. Both themes are shown. The generated SVG cards use inline CSS animation and reduced-motion fallbacks.</p><main class="panes"><section class="theme light" id="light"><h2>LIGHT</h2><div class="cards">${cardList('light')}</div></section><section class="theme dark" id="dark"><h2>DARK</h2><div class="cards">${cardList('dark')}</div></section></main></html>`;

const types={'.svg':'image/svg+xml','.md':'text/markdown; charset=utf-8','.json':'application/json'};
http.createServer(async(req,res)=>{
  try{
    const pathname=decodeURIComponent(new URL(req.url,'http://localhost').pathname);
    if(pathname==='/'){res.writeHead(200,{'content-type':'text/html; charset=utf-8'});res.end(html);return;}
    const file=path.resolve(root,`.${pathname}`);
    if(!file.startsWith(root+path.sep))throw new Error('Not found');
    const info=await stat(file);if(!info.isFile())throw new Error('Not found');
    const content=await readFile(file);res.writeHead(200,{'content-type':types[path.extname(file)]||'application/octet-stream','cache-control':'no-store'});res.end(content);
  }catch{res.writeHead(404,{'content-type':'text/plain; charset=utf-8'});res.end('Not found');}
}).listen(port,'127.0.0.1',()=>console.log(`Profile card preview: http://localhost:${port}`));

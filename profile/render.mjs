import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import subsetFont from 'subset-font';
import * as si from 'simple-icons';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const config = JSON.parse(await readFile(path.join(root, 'profile/config.json'), 'utf8'));
const output = path.join(root, 'profile/cards');
await mkdir(output, { recursive: true });
const accentSets={red:{light:['#F1E2DD','#F7C6BF','#F08A80','#E1141A','#9A0B10'],dark:['#24100F','#5A0D12','#9A1218','#E1141A','#FF5A5E']},blue:{light:['#E2EAF8','#C5D5F4','#91B0EF','#3569DC','#2148A8'],dark:['#10203A','#18345E','#2859A2','#4381F2','#78A9FF']},green:{light:['#E4F1E7','#C5E6CC','#8CCB9A','#2D9B50','#176B32'],dark:['#102719','#174B2A','#24743D','#32A852','#68D589']}};
const accent=accentSets[config.accent]||accentSets.red;
const palettes = {
  light: { bg:'#FBF3EC', border:'#EAD3CC', text:'#1E0B0C', muted:'#7A5E5A', levels:accent.light, alt:'#FFF9F5', blue:'#3657A7', yellow:'#8A5D00' },
  dark:  { bg:'#140A0B', border:'#2E1A1C', text:'#FBF3EC', muted:'#A98F8B', levels:accent.dark, alt:'#211113', blue:'#8AA8FF', yellow:'#F3C969' }
};
const esc = value => String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const quote = value => `'${String(value).replaceAll('\\','\\\\').replaceAll("'", "\\'")}'`;
const glyphs = {
  A:['01110','10001','10001','11111','10001','10001','10001'],N:['10001','11001','10101','10011','10001','10001','10001'],
  E:['11111','10000','10000','11110','10000','10000','11111'],S:['01111','10000','10000','01110','00001','00001','11110'],
  U:['10001','10001','10001','10001','10001','10001','01110'],C:['01111','10000','10000','10000','10000','10000','01111'],
  H:['10001','10001','10001','11111','10001','10001','10001'],I:['11111','00100','00100','00100','00100','00100','11111'],
  M:['10001','11011','10101','10101','10001','10001','10001'],B:['11110','10001','10001','11110','10001','10001','11110'],
  D:['11110','10001','10001','10001','10001','10001','11110'],F:['11111','10000','10000','11110','10000','10000','10000'],
  G:['01111','10000','10000','10111','10001','10001','01111'],J:['00111','00010','00010','00010','10010','10010','01100'],
  K:['10001','10010','10100','11000','10100','10010','10001'],L:['10000','10000','10000','10000','10000','10000','11111'],
  O:['01110','10001','10001','10001','10001','10001','01110'],P:['11110','10001','10001','11110','10000','10000','10000'],
  Q:['01110','10001','10001','10001','10101','10010','01101'],R:['11110','10001','10001','11110','10100','10010','10001'],
  T:['11111','00100','00100','00100','00100','00100','00100'],V:['10001','10001','10001','10001','10001','01010','00100'],
  W:['10001','10001','10001','10101','10101','10101','01010'],X:['10001','10001','01010','00100','01010','10001','10001'],
  Y:['10001','10001','01010','00100','00100','00100','00100'],Z:['11111','00001','00010','00100','01000','10000','11111'],
  ' ':['00000','00000','00000','00000','00000','00000','00000']
};
const iconMap = {
  'R':si.siR, 'Python':si.siPython, 'QGIS':si.siQgis, 'ArcGIS':si.siArcgis,
  'Google Earth Engine':si.siGoogleearthengine, 'PostgreSQL':si.siPostgresql,
  'Proxmox VE':si.siProxmox, 'nginx':si.siNginx, 'Grafana':si.siGrafana, 'Umami':si.siUmami,
  'AdGuard Home':si.siAdguard, 'Immich':si.siImmich, 'Uptime Kuma':si.siUptimekuma, 'GitHub Actions':si.siGithubactions
};
const simpleIcon = key => {
  const icon = iconMap[key];
  return icon ? `<path d="${icon.path}" fill="currentColor"/>` : '<path d="M7 7h22v22H7zM12 18h12M18 12v12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>';
};
const simpleForLink = name => ({ github:si.siGithub, linkedin:si.siLinkedin, instagram:si.siInstagram }[name]);
const svgIcon = (name,x,y,size,color) => {
  if(name==='email') return `<g transform="translate(${x} ${y})" fill="none" stroke="${color}" stroke-width="2"><rect x="2" y="5" width="28" height="20" rx="3"/><path d="m3 7 13 10L29 7"/></g>`;
  if(name==='photo') return `<g transform="translate(${x} ${y})" fill="none" stroke="${color}" stroke-width="2"><rect x="3" y="6" width="26" height="21" rx="3"/><circle cx="16" cy="16" r="5"/><path d="m8 6 2-3h12l2 3"/></g>`;
  const icon=simpleForLink(name); return icon?`<svg x="${x}" y="${y}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="${color}"><path d="${icon.path}"/></svg>`:`<g transform="translate(${x} ${y})" fill="none" stroke="${color}" stroke-width="2"><rect x="4" y="4" width="24" height="24" rx="4"/><path d="M9 16h14M9 11h10"/></g>`;
};

let live;
try {
  live = JSON.parse(await readFile(path.join(root,'profile/data/github.json'),'utf8'));
  if(!Array.isArray(live.days)||!Array.isArray(live.languages)) throw new Error('Data file is incomplete');
} catch {
  const today=new Date();
  const days=Array.from({length:365},(_,i)=>{
    const date=new Date(Date.UTC(today.getUTCFullYear(),today.getUTCMonth(),today.getUTCDate()-(364-i)));
    const count=(i*7+Math.floor(i/11)*3)%13===0?0:(i*13+i%11*5)%8;
    return {date:date.toISOString().slice(0,10),contributionCount:count};
  });
  live={sample:true,commits:286,pullRequests:19,issues:8,stars:3,repositories:17,followers:42,totalContributions:days.reduce((a,d)=>a+d.contributionCount,0),days,
    languages:[{name:'R',bytes:48},{name:'Python',bytes:26},{name:'JavaScript',bytes:12},{name:'HTML',bytes:8},{name:'TypeScript',bytes:6}]};
}
const isSample=!!live.sample;
const fmt=n=>Number(n||0).toLocaleString('en-US');
const hashOf=s=>createHash('sha1').update(s).digest('hex').slice(0,7);
const min=(v,a,b)=>Math.max(a,Math.min(b,v));
const maxNum=Math.max(1,...(live.days||[]).map(d=>d.contributionCount||0));
const active=(live.days||[]).slice(-365);
const ranges=[]; let streakStart=-1, streak=0, longest=0, longestStart=0, longestEnd=0;
for(let i=0;i<active.length;i++){
  if((active[i].contributionCount||0)>0){if(!streak)streakStart=i;streak++;if(streak>longest){longest=streak;longestStart=streakStart;longestEnd=i;}}
  else {if(streak)ranges.push([streakStart,i-1,streak]);streak=0;}
}
if(streak)ranges.push([streakStart,active.length-1,streak]);
const lastDay=active.length-1-((active.at(-1)?.contributionCount||0)>0?0:1);
const longestCurrent=ranges.length && ranges.at(-1)[1]===lastDay ? ranges.at(-1)[2] : 0;
const longStart=active[longestStart]?.date||'—', longEnd=active[longestEnd]?.date||'—';
const currentStart=longestCurrent?active[ranges.at(-1)[0]]?.date:'—';
const total=live.totalContributions ?? active.reduce((a,d)=>a+(d.contributionCount||0),0);
const langTotal=(live.languages||[]).reduce((a,l)=>a+(l.bytes||0),0)||1;
const langs=(live.languages||[]).map(x=>({name:x.name,pct:x.bytes/langTotal})).filter(x=>x.pct>=.005).slice(0,5);
const restPct=1-langs.reduce((a,x)=>a+x.pct,0); if(restPct>0.005) langs.push({name:'Other',pct:restPct});
const entries=Object.entries(palettes);
// Header photo stays the original image: face-cropped, embedded as base64, never animated.
let avatarData;
try {
  const response=await fetch(config.avatarUrl); if(!response.ok) throw new Error(`Avatar request failed (${response.status})`);
  const jpg=await sharp(Buffer.from(await response.arrayBuffer())).resize(400,400,{fit:'cover',position:'attention'}).jpeg({quality:86}).toBuffer();
  avatarData=`data:image/jpeg;base64,${jpg.toString('base64')}`;
} catch(e) { console.warn(`Photo fallback: ${e.message}`); }
const mono=await readFile(path.join(root,'node_modules/@fontsource/jetbrains-mono/files/jetbrains-mono-latin-400-normal.woff2'));
const animationCss=`
@font-face{font-family:JB;src:url(data:font/woff2;base64,%%FONT%%) format('woff2');font-weight:400;font-style:normal}
text{font-family:JB,'JetBrains Mono',monospace}
.sq{animation:loop 12s ease-in-out infinite;animation-delay:calc(var(--n,0)*.012s);transform-box:fill-box;transform-origin:center}
.ink{opacity:1;animation:nameBuild 12s ease-in-out infinite;animation-delay:calc(var(--n,0)*.012s)}
.tile{opacity:1;transform-style:preserve-3d;animation:flip 12s ease-in-out infinite;animation-delay:calc(var(--n,0)*.06s);transform-box:fill-box;transform-origin:center}
.noise{opacity:.24;animation:loop 12s ease-in-out infinite;animation-delay:calc(var(--n,0)*.012s)}.drop{opacity:1;animation:drop 12s ease-out infinite;animation-delay:calc(var(--n,0)*.035s);transform-box:fill-box;transform-origin:center}
@keyframes loop{0%,74%{opacity:1;transform:scale(1)}80%{opacity:.18;transform:scale(.76)}83%{opacity:0;transform:scale(.72)}100%{opacity:1;transform:scale(1)}}
@keyframes nameBuild{0%,16%{opacity:.1}17%,74%{opacity:1}80%{opacity:.18}83%{opacity:0}100%{opacity:1}}
@keyframes flip{0%,12%{transform:rotateY(0deg)}18%{transform:rotateY(90deg)}24%{transform:rotateY(180deg)}74%{transform:rotateY(180deg)}80%{transform:rotateY(90deg);opacity:.18}84%{transform:rotateY(0deg);opacity:0}100%{transform:rotateY(0deg);opacity:1}}
@keyframes drop{0%,4%{opacity:0;transform:translateY(-42px)}12%,74%{opacity:1;transform:translateY(0)}81%{opacity:.18;transform:translateY(8px)}84%{opacity:0;transform:translateY(8px)}100%{opacity:1;transform:translateY(0)}}
.lit{animation:lit 12s ease-in-out infinite;animation-delay:calc(var(--n,0)*var(--step,.06s))}
@keyframes lit{0%,24%{opacity:0}27%,76%{opacity:1}82%,100%{opacity:0}}
.branch{stroke-dasharray:500;stroke-dashoffset:500;animation:draw 12s ease-in-out infinite}
@keyframes draw{0%,4%{stroke-dashoffset:500}24%,75%{stroke-dashoffset:0}83%{stroke-dashoffset:500}100%{stroke-dashoffset:500}}
.sweep{animation:sweep 12s ease-in-out infinite;transform-box:fill-box;transform-origin:center}
@keyframes sweep{0%,20%{transform:translateX(-650px);opacity:0}28%{opacity:.5}55%{transform:translateX(650px);opacity:.2}65%,100%{opacity:0}}
@media(prefers-reduced-motion:reduce){.sq,.tile,.drop,.ink,.lit,.branch{animation:none!important;opacity:1!important;transform:none!important;stroke-dashoffset:0!important}.sweep{display:none!important}}
`;
const rect=(x,y,w,h,fill,cls='sq',n=0,rx=2,extra='')=>`<rect class="${cls}" style="--n:${n}" x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${fill}" ${extra}/>`;
const textScale=1.15; // one knob for every card's type size
const text=(x,y,str,size,color,extra='')=>`<text x="${x}" y="${y}" font-size="${+(size*textScale).toFixed(1)}" fill="${color}" ${extra}>${esc(str)}</text>`;
const line=(x1,y1,x2,y2,color,width=2,cls='')=>`<path d="M${x1} ${y1} L${x2} ${y2}" fill="none" stroke="${color}" stroke-width="${width}" ${cls?`class="${cls}"`:''}/>`;
async function writeCard(name,mode,w,h,body,plainText){
  const pal=palettes[mode];
  const visible=[...body.matchAll(/<text\b[^>]*>(.*?)<\/text>/gs)].map(match=>match[1].replaceAll('&amp;','&').replaceAll('&lt;','<').replaceAll('&gt;','>')).join(' ');
  const subset=await subsetFont(mono,[...new Set(`${plainText} ${visible}`)].join(''),{targetFormat:'woff2'});
  const css=animationCss.replace('%%FONT%%',subset.toString('base64'));
  const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(name)}"><title>${esc(name)}</title><style>${css}</style><rect width="100%" height="100%" rx="20" fill="${pal.bg}"/><rect x="1" y="1" width="${w-2}" height="${h-2}" rx="19" fill="none" stroke="${pal.border}" stroke-width="2"/>${body}</svg>`;
  await writeFile(path.join(output,`${name.toLowerCase().replaceAll(' ','-')}-${mode}.svg`),svg);
}
const rand=(seed,mod)=>{let x=(seed*9301+49297)%233280;return x%mod;};
function topLabel(label,p){return text(38,48,label,13,p.levels.at(-2))+line(38,64,1242,64,p.border,2);}
function pixelName(name,x,y,cell,p,seed=11){
  let out='',col=0,idx=0;
  for(const ch of name.toUpperCase()){
    const rows=glyphs[ch]||glyphs[' '];
    for(let yy=0;yy<7;yy++)for(let xx=0;xx<5;xx++){
      const on=rows[yy][xx]==='1';
      const bg=rand(seed+idx*37,8)===0;
      if(on||bg) out+=rect(x+(col+xx)*cell,y+yy*cell,cell-2,cell-2,on?p.levels[3]:p.levels[0],on?'ink':'noise',idx,2);
      idx++;
    }
    col+=6;
  }
  return out;
}

for(const [mode,p] of entries){
  let body='',words=`${config.name} ${config.role} ${config.location}`;
  // Header: 40x40 portrait squares and an animated 5x7 pixel name.
  body+=text(60,48,'ANESU / DATA SYSTEMS',13,p.muted);
  body+=avatarData?`<clipPath id="photo"><rect x="80" y="76" width="300" height="300" rx="18"/></clipPath><image href="${avatarData}" x="80" y="76" width="300" height="300" clip-path="url(#photo)" preserveAspectRatio="xMidYMid slice"/>`:rect(80,76,300,300,p.levels[0],'',0,18);
  body+=`<rect x="80" y="76" width="300" height="300" rx="18" fill="none" stroke="${p.border}" stroke-width="2"/>`;
  body+=pixelName(config.name,520,100,15,p,23);
  const nameW=config.name.length*6*15;
  body+=`<clipPath id="nameclip"><rect x="520" y="100" width="${nameW}" height="105"/></clipPath><g clip-path="url(#nameclip)">`;
  for(let sy=0;sy<7;sy++)for(let sx=0;sx<6;sx++)body+=rect(520+sx*15,100+sy*15,13,13,p.levels[2],'sweep',sy*6+sx,2);
  body+='</g>';
  const roleLines=[];let roleLine='';for(const part of config.role.split(' ')){if((roleLine+' '+part).trim().length>66){roleLines.push(roleLine);roleLine=part;}else roleLine+=(roleLine?' ':'')+part;}if(roleLine)roleLines.push(roleLine);
  roleLines.slice(0,3).forEach((s,i)=>body+=text(520,272+i*27,s,14,i?p.muted:p.text));
  body+=text(520,365,config.location.toUpperCase(),13,p.levels[3]);
  words+=roleLines.join(''); await writeCard('header',mode,1280,420,body,words);

  // About: git log graph, stable short hashes, messages and dates.
  body=topLabel('git log --graph --oneline --decorate',p); words='git log --graph --oneline --decorate';
  const graphX=65, y0=110, gap=42, branchBottom=y0+(config.about.length-1)*gap+8;
  body+=`<path class="branch" d="M${graphX} ${y0-15} V${branchBottom}" fill="none" stroke="${p.levels[3]}" stroke-width="3"/>`;
  config.about.forEach((entry,i)=>{
    const y=y0+i*gap, hash=hashOf(entry.message);
    body+=rect(graphX-6,y-13,13,13,p.levels[3],'sq',i,3)+text(94,y,hash,13,p.blue)+text(185,y,entry.message,13,p.text)+text(1150,y,entry.date,11,p.muted);
    if(i===0)body+=text(975,y,'(HEAD -> main)',10,p.levels[3]);
    words+=`${hash} ${entry.message} ${entry.date} HEAD main`;
  });
  await writeCard('about',mode,1280,300,body,words);

  // Stack: 8 square logo tiles per row, flip/appear sequentially.
  body=topLabel('stack / tools & systems',p); words='stack tools and systems';
  const stack=config.stack.slice(0,16);
  stack.forEach((name,i)=>{
    const x=44+(i%8)*151,y=92+Math.floor(i/8)*108,icon=simpleIcon(name);
    body+=rect(x,y,64,64,i%2?p.alt:p.levels[0],'tile',i,8);
    body+=`<svg x="${x+14}" y="${y+14}" width="36" height="36" viewBox="0 0 24 24" style="color:${p.text}">${icon}</svg>`;
    body+=text(x-18,y+91,name,10,p.text,'text-anchor="start"'); words+=name;
  });
  await writeCard('stack',mode,1280,320,body,words);

  // Stats: logarithmic towers. All counts come from GraphQL or are explicitly labeled sample.
  body=topLabel('github / last 12 months',p); words='github last 12 months commits pull requests issues stars repositories followers';
  const metrics=[['COMMITS',live.commits,p.levels[3]],['PULL REQUESTS',live.pullRequests,p.blue],['ISSUES',live.issues,p.yellow],['STARS',live.stars,p.levels[4]],['REPOS',live.repositories,p.levels[2]],['FOLLOWERS',live.followers,p.blue]];
  metrics.forEach(([label,value,color],i)=>{
    const col=i%3,row=Math.floor(i/3),x=35+col*198,y=82+row*128,blocks=Number(value)>0?Math.max(1,Math.min(8,Math.ceil(Math.log10(Number(value)+1)*2.2))):0,width=12,gap=4;
    body+=text(x,y+16,label,10,p.muted)+text(x,y+45,fmt(value),21,p.text);
    const base=y+105;
    for(let j=0;j<blocks;j++){const bx=x+126+(j%3)*(width+gap),by=base-(Math.floor(j/3)+1)*(width+gap);body+=rect(bx,by,width,width,j%3?p.levels[1]:color,'drop',i*8+j,2);}
    words+=`${label} ${fmt(value)}`;
  });
  body+=text(36,345,isSample?'SAMPLE DATA · set GITHUB_TOKEN to show live numbers':`LIVE DATA · ${new Date(live.fetchedAt||Date.now()).toISOString().slice(0,10)}`,10,p.muted); words+=' SAMPLE DATA LIVE DATA';
  await writeCard('stats',mode,630,380,body,words);

  // Languages: 10x10 exact percentage tile chart with legend.
  body=topLabel('languages / one square = one percent',p); words='languages one square equals one percent';
  const percent=langs.map(x=>Math.round(x.pct*100)); if(percent.length)percent[0]+=100-percent.reduce((a,b)=>a+b,0);
  const langColors=[p.levels[3],p.blue,p.yellow,p.levels[4],p.levels[2],p.muted],cells=[];
  percent.forEach((n,i)=>{for(let j=0;j<n;j++)cells.push(langColors[i%langColors.length]);});
  while(cells.length<100)cells.push(p.levels[0]); cells.length=100;
  for(let i=0;i<100;i++)body+=rect(36+(i%10)*23,83+Math.floor(i/10)*23,17,17,cells[i],'sq',i,3);
  langs.forEach((l,i)=>{const y=104+i*38;body+=rect(300,y-15,14,14,langColors[i%langColors.length],'sq',i,3)+text(328,y,l.name,13,p.text)+text(584,y,`${percent[i]}%`,12,p.muted,'text-anchor="end"');words+=`${l.name} ${percent[i]} percent`;});
  body+=text(300,335,isSample?'SAMPLE DATA · language sizes from first live fetch':'LIVE REPOSITORY LANGUAGE SIZES',9,p.muted); words+=' SAMPLE DATA live repository language sizes';
  await writeCard('languages',mode,630,380,body,words);

  // Streak: full-year calendar, longest run highlighted and summary on the right.
  body=topLabel('contributions / 365 days',p); words='contributions calendar total current streak longest streak dates';
  const firstDow=active.length?new Date(`${active[0].date}T00:00:00Z`).getUTCDay():0;
  ['MON','WED','FRI'].forEach((d,k)=>body+=text(40,117+(2*k+1)*24,d,9,p.muted));
  const longestSet=new Set();for(let i=longestStart;i<=longestEnd;i++)if(longest)longestSet.add(i);
  active.slice(-365).forEach((day,i)=>{
    const originalIndex=active.length-Math.min(365,active.length)+i;
    const pos=firstDow+i,x=78+Math.floor(pos/7)*16.5,y=107+(pos%7)*24;
    const contribution=day.contributionCount||0;
    const fill=contribution?p.levels[Math.min(4,Math.ceil(contribution/maxNum*4))]:p.levels[0];
    body+=rect(x,y,12,12,fill,'sq',i,3);
    if(longestSet.has(originalIndex))body+=`<g style="--step:${Math.min(.08,3/Math.max(1,longest)).toFixed(3)}s">${rect(x-1,y-1,14,14,p.levels[4],'lit',originalIndex-longestStart,3)}</g>`;
  });
  const sideX=965;
  [['TOTAL CONTRIBUTIONS',fmt(total)],['CURRENT STREAK',`${longestCurrent} day${longestCurrent===1?'':'s'}`],['LONGEST STREAK',`${longest} day${longest===1?'':'s'}`]].forEach(([label,value],i)=>{const y=111+i*73;body+=text(sideX,y,label,10,p.muted)+text(sideX,y+28,value,18,p.text);words+=`${label} ${value}`;});
  body+=text(sideX,340,`${longStart} — ${longEnd}`,10,p.levels[4])+text(40,330,isSample?'SAMPLE DATA':'',10,p.muted); words+=`${longStart} ${longEnd} ${currentStart} SAMPLE DATA`;
  await writeCard('streak',mode,1280,380,body,words);

  // Project section title and project cards.
  body=topLabel('selected projects / open repository',p)+text(40,112,'Geospatial research, data tools and reproducible analysis.',18,p.text);
  await writeCard('projects heading',mode,1280,150,'<g>'+body+'</g>','selected projects open repository geospatial research data tools reproducible analysis');
  for(let i=0;i<Math.min(4,config.projects.length);i++){
    const project=config.projects[i],y0=topLabel(`project / 0${i+1}`,p),pbody=y0;
    const short=project.description;
    const words=project.name+' '+project.description+' '+project.language+' '+project.tags.join(' ');
    let b=pbody;
    b+=text(38,107,project.name.slice(0,36),17,p.text);
    const lines=[];let lineText='';for(const word of short.split(' ')){if((lineText+' '+word).length>47){lines.push(lineText);lineText=word;}else lineText+=(lineText?' ':'')+word;}if(lineText)lines.push(lineText);
    if(lines.length>3)lines[2]=lines[2].replace(/\W*\S*$/,'…');
    lines.slice(0,3).forEach((s,j)=>b+=text(38,140+j*19,s,10,p.muted));
    b+=rect(38,203,11,11,project.language==='Python'?p.blue:p.levels[3],'sq',i,5)+text(58,213,project.language.toUpperCase(),10,p.text);
    let tx=38;for(let j=0;j<project.tags.length;j++){const tag=project.tags[j],tw=Math.min(170,tag.length*7+24);b+=`<rect x="${tx}" y="239" width="${tw}" height="28" rx="7" fill="${p.alt}" stroke="${p.border}"/>`+text(tx+10,257,tag,9,p.muted);tx+=tw+8;}
    for(let j=0;j<10;j++)b+=rect(506,82+j*17,9,9,j%3?p.levels[1]:p.levels[3],'sq',j*3,2);
    await writeCard(`project-${i+1}`,mode,630,300,b,words);
  }

  // Four independently clickable compact link cards.
  for(let i=0;i<config.links.length;i++){
    const link=config.links[i];let b=topLabel(link.label,p);
    b+=svgIcon(link.icon,38,82,32,p.levels[3])+text(82,105,link.value.slice(0,23),12,p.text)+text(82,130,'OPEN LINK',9,p.muted);
    await writeCard(`link-${i+1}`,mode,300,160,b,`${link.label} ${link.value} open link`);
  }

  // Footer: command and square progress line.
  body=topLabel('terminal / ready',p)+text(40,105,'$ git push origin main',13,p.muted);
  for(let i=0;i<48;i++)body+=rect(40+i*19,128,13,13,i<39?p.levels[3]:p.levels[0],'sq',i,3);
  body+=text(980,139,'Everything up-to-date',13,p.levels[3]);
  await writeCard('footer',mode,1280,180,body,'terminal git push origin main Everything up-to-date');
}

// README uses only cards; each independent destination has its own linked card.
const picture=(name,alt,width='100%')=>`<picture><source media="(prefers-color-scheme: light)" srcset="profile/cards/${name}-light.svg"><img src="profile/cards/${name}-dark.svg" width="${width}" alt="${esc(alt)}" /></picture>`;
const projectLinks=config.projects.slice(0,4).map((p,i)=>`<a href="${esc(p.url)}">${picture(`project-${i+1}`,`${p.name}: ${p.description}`,'49%')}</a>`);
const linkCards=config.links.map((l,i)=>`<a href="${esc(l.url)}">${picture(`link-${i+1}`,`${l.label}: ${l.value}`,'23%')}</a>`);
const readme=`<div align="center">

${picture('header',`${config.name}, ${config.role} · ${config.location}`)}

${picture('about','Git log with current work, learning, shipped work and 2024 research')}

${picture('stack','Sixteen square tool logos and labels')}

</div>

<div align="center">
${picture('stats','GitHub commits, pull requests, issues, stars, repositories and followers as block towers','49%')}${picture('languages','Repository language sizes as a 10 by 10 percentage square grid','49%')}
</div>

<div align="center">

${picture('streak','Full year contribution calendar, total contributions, current streak and longest streak')}

${picture('projects-heading','Selected projects heading')}

</div>

<div align="center">
${projectLinks.join('')}
</div>

<div align="center">
${linkCards.join('')}
</div>

<div align="center">

${picture('footer','git push origin main, square progress bar and Everything up-to-date')}

</div>
`;
await writeFile(path.join(root,'README.md'),readme);
console.log(`Rendered ${Object.keys(palettes).length} themes of profile cards into profile/cards and wrote README.md${isSample?' (sample data is clearly labeled)':''}.`);

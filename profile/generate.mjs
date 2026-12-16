import fs from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';
const c=JSON.parse((await fs.readFile('profile/config.json','utf8')).replace(/^\uFEFF/,''));
const out='profile/generated';
const theme={dark:{bg:'#0d1117',panel:'#161b22',grid:'#21262d',muted:'#8b949e',text:'#e6edf3',red:'#f85149',green:'#39d353',blue:'#58a6ff',border:'#30363d'},light:{bg:'#fff',panel:'#f6f8fa',grid:'#d0d7de',muted:'#57606a',text:'#1f2328',red:'#cf222e',green:'#1a7f37',blue:'#0969da',border:'#d0d7de'}};
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const txt=(x,y,s,n,t,color)=>'<text x="'+x+'" y="'+y+'" fill="'+(color||t.text)+'" font-family="ui-monospace,Consolas,monospace" font-size="'+n+'" font-weight="600">'+esc(s)+'</text>';
const tile=(x,y,s,color,i)=>'<rect x="'+x+'" y="'+y+'" width="'+s+'" height="'+s+'" rx="2" fill="'+color+'" opacity=".15"><animate attributeName="opacity" values=".15;1;1;.15" keyTimes="0;.24;.78;1" dur="9s" begin="'+(i*.018).toFixed(2)+'s" repeatCount="indefinite"/></rect>';
const box=(x,y,w,h,t)=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="10" fill="'+t.panel+'" stroke="'+t.border+'"/>';
const card=(w,h,t,b)=>'<svg xmlns="http://www.w3.org/2000/svg" width="'+w+'" height="'+h+'" viewBox="0 0 '+w+' '+h+'"><rect width="100%" height="100%" rx="16" fill="'+t.bg+'"/>'+box(14,14,w-28,h-28,t)+b+'</svg>';
let data={commits:0,prs:0,issues:0,stars:0,repos:0,days:[],langs:[],live:false};
const now=new Date(),from=new Date(now);from.setUTCFullYear(now.getUTCFullYear()-1);from.setUTCHours(0,0,0,0);
try{
 const query='query($login:String!,$from:DateTime!,$to:DateTime!){user(login:$login){repositories(ownerAffiliations:OWNER,first:100,privacy:PUBLIC){totalCount,nodes{stargazerCount,languages(first:10,orderBy:{field:SIZE,direction:DESC}){edges{size node{name}}}}} contributionsCollection(from:$from,to:$to){totalCommitContributions totalPullRequestContributions totalIssueContributions contributionCalendar{weeks{contributionDays{contributionCount date}}}}}}';
 const r=await fetch('https://api.github.com/graphql',{method:'POST',headers:{Authorization:'Bearer '+process.env.GITHUB_TOKEN,'Content-Type':'application/json'},body:JSON.stringify({query,variables:{login:c.username,from:from.toISOString(),to:now.toISOString()}})});
 const j=await r.json();if(!r.ok||j.errors)throw Error((j.errors&&j.errors[0].message)||r.status);
 const u=j.data.user,k=u.contributionsCollection;data.commits=k.totalCommitContributions;data.prs=k.totalPullRequestContributions;data.issues=k.totalIssueContributions;data.repos=u.repositories.totalCount;data.stars=u.repositories.nodes.reduce((a,x)=>a+x.stargazerCount,0);data.days=k.contributionCalendar.weeks.flatMap(x=>x.contributionDays).slice(-365);data.live=true;
 const m=new Map();for(const repo of u.repositories.nodes)for(const e of repo.languages.edges)m.set(e.node.name,(m.get(e.node.name)||0)+e.size);const sum=[...m.values()].reduce((a,b)=>a+b,0)||1;data.langs=[...m].sort((a,b)=>b[1]-a[1]).slice(0,10).map(x=>[x[0],x[1]/sum]);
}catch(e){console.log('Sample data fallback:',e.message);data={commits:248,prs:18,issues:7,stars:42,repos:17,live:false,days:Array.from({length:365},(_,i)=>({date:new Date(Date.now()-(364-i)*864e5).toISOString().slice(0,10),contributionCount:(i*17+i%7*3)%9})),langs:[['R',.38],['Python',.27],['JavaScript',.14],['HTML',.09],['CSS',.06],['Other',.06]]};}
await fs.mkdir(out,{recursive:true});
const avatar=await fetch(c.avatarUrl).then(r=>r.arrayBuffer());const raw=await sharp(Buffer.from(avatar)).resize(40,40,{fit:'cover'}).removeAlpha().raw().toBuffer({resolveWithObject:true});
const rgb=(x,y)=>{const i=(y*raw.info.width+x)*raw.info.channels;return '#'+[raw.data[i],raw.data[i+1],raw.data[i+2]].map(v=>v.toString(16).padStart(2,'0')).join('');};
let run=0,longest=0;for(const d of data.days){run=d.contributionCount?run+1:0;longest=Math.max(longest,run);}const max=Math.max(1,...data.days.map(x=>x.contributionCount));
const files={};
for(const mode of Object.keys(theme)){
 const t=theme[mode];let b='';
 b=txt(38,47,'PROFILE / 01',12,t,t.muted)+txt(38,78,c.tagline,14,t,t.red);
 for(let y=0;y<40;y++)for(let x=0;x<40;x++)b+=tile(40+x*6.4,104+y*6.4,5.2,rgb(x,y),y*40+x);
 b+=txt(330,150,c.name,38,t,t.red)+txt(330,190,c.location,14,t,t.text)+txt(330,222,'GEOSPATIAL DATA · SELF-HOSTED SYSTEMS',12,t,t.muted);
 files['header-'+mode+'.svg']=card(1000,320,t,b);
 b=txt(38,48,'ABOUT / git log --oneline',14,t,t.red)+'<path d="M48 68 V206" stroke="'+t.green+'" stroke-width="3"/>';
 c.about.forEach((s,i)=>{let y=82+i*34;b+=tile(42,y-12,12,t.green,i*3)+txt(70,y,s,14,t,t.text)+txt(925,y,String(i+1).padStart(2,'0'),11,t,t.muted);});files['about-'+mode+'.svg']=card(1000,242,t,b);
 b=txt(38,48,'STACK / tools & systems',14,t,t.red);c.stack.forEach((s,i)=>{let x=38+(i%5)*188,y=68+Math.floor(i/5)*44;b+=tile(x,y,25,i%2?t.blue:t.green,i*6)+txt(x+37,y+18,s,12,t,t.text);});files['stack-'+mode+'.svg']=card(1000,174,t,b);
 b=txt(38,48,'STATS / last 12 months',14,t,t.red);[['COMMITS',data.commits,t.green],['PULL REQUESTS',data.prs,t.blue],['ISSUES',data.issues,t.red],['STARS',data.stars,'#d29922'],['PUBLIC REPOS',data.repos,t.green]].forEach((v,i)=>{let x=32+i*190,y=72;b+=box(x,y,182,120,t)+txt(x+14,y+27,v[0],10,t,t.muted)+txt(x+14,y+62,v[1],26,t,v[2]);let n=Math.max(1,Math.min(9,Math.round(Math.log10(Number(v[1])+1)*3)));for(let j=0;j<n;j++)b+=tile(x+14+j*16,y+82,10,v[2],i*10+j);});b+=txt(38,245,data.live?'LIVE GITHUB DATA · UPDATED DAILY':'SAMPLE DATA · WAITING FOR FIRST ACTIONS RUN',11,t,t.muted);files['stats-'+mode+'.svg']=card(1000,320,t,b);
 b=txt(38,48,'LANGUAGES / each square = 1%',14,t,t.red);let pct=data.langs.map(x=>Math.round(x[1]*100));if(pct.length)pct[0]+=100-pct.reduce((a,v)=>a+v,0);let colors=[t.green,t.blue,t.red,'#d29922','#bc8cff','#f0883e'],cells=[];pct.forEach((n,j)=>{for(let q=0;q<n;q++)cells.push(colors[j%colors.length]);});while(cells.length<100)cells.push(t.grid);for(let i=0;i<100;i++)b+=tile(38+(i%20)*22,68+Math.floor(i/20)*22,16,cells[i],i);b+=txt(38,175,data.langs.slice(0,5).map(x=>x[0]+' '+Math.round(x[1]*100)+'%').join(' · '),11,t,t.muted);files['languages-'+mode+'.svg']=card(1000,220,t,b);
 b=txt(38,48,'STREAK / 365 days',14,t,t.red);data.days.forEach((d,i)=>{let color=d.contributionCount?t.green:t.grid;b+=tile(38+(i%53)*17,68+Math.floor(i/53)*20,12,color,i);});b+=txt(38,220,'LONGEST STREAK  '+longest+' DAYS · '+data.days[0].date+' — '+data.days.at(-1).date,11,t,t.muted);files['streak-'+mode+'.svg']=card(1000,270,t,b);
 c.projects.forEach((p,i)=>{b=txt(34,48,'PROJECT / 0'+(i+1),11,t,t.red);for(let j=0;j<16;j++)b+=tile(34+(j%8)*14,62+Math.floor(j/8)*14,10,j%3?t.green:t.blue,j*3);b+=txt(165,78,p[0],14,t,t.text)+txt(165,103,p[1].slice(0,40),10,t,t.muted);files['project-'+(i+1)+'-'+mode+'.svg']=card(500,158,t,b);});
 b=txt(38,46,'CONNECT / open paths',13,t,t.red);c.links.forEach((x,i)=>{let z=38+i*232;b+=tile(z,65,15,i%2?t.blue:t.green,i*9)+txt(z+25,77,x[0],11,t,t.text)+txt(z+25,97,x[1],10,t,t.muted);});files['links-'+mode+'.svg']=card(1000,132,t,b);
 b='';for(let i=0;i<48;i++)b+=tile(36+i*12,36,8,i<37?t.green:t.grid,i*2);b+=txt(640,42,'git push origin main',11,t,t.muted)+txt(790,42,'Everything up-to-date',11,t,t.green);files['footer-'+mode+'.svg']=card(1000,92,t,b);
}
for(const [name,content] of Object.entries(files))await fs.writeFile(path.join(out,name),content);
console.log('Generated '+Object.keys(files).length+' animated SVG cards.');

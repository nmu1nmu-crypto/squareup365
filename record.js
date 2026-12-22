// Films the first open one frame at a time, so both versions show the same moment.
const http=require('http'),fs=require('fs'),path=require('path');const {chromium}=require('playwright');
const name=process.argv[2],limit=+process.argv[3]||1e9,FPS=25,out='frames-'+name;
const types={'.js':'text/javascript','.html':'text/html','.webp':'image/webp','.ttf':'font/ttf','.jpg':'image/jpeg','.png':'image/png'};
const real0=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
 const s=http.createServer((q,r)=>{let p=path.join(name,decodeURIComponent(q.url.split('?')[0]));if(!fs.existsSync(p)||fs.statSync(p).isDirectory())p=name+'/index.html';r.setHeader('content-type',types[path.extname(p)]||'application/octet-stream');fs.createReadStream(p).pipe(r)});
 await new Promise(r=>s.listen(0,r));fs.mkdirSync(out,{recursive:true});
 const b=await chromium.launch();const c=await b.newContext({viewport:{width:390,height:844},deviceScaleFactor:2});
 await c.route(/supabase\.co/,async r=>{const q=r.request(),u=q.url(),headers={'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'*'};
  if(q.method()==='OPTIONS')return r.fulfill({status:200,headers});const j=x=>r.fulfill({status:200,headers,contentType:'application/json',body:JSON.stringify(x)});
  const id='11111111-1111-4111-8111-111111111111',user={id,aud:'authenticated',role:'authenticated',email:'a@example.com',app_metadata:{provider:'email'},user_metadata:{},created_at:'2026-01-01T00:00:00Z'};
  if(u.includes('/verify')){const e=1798000000+9e6,t=x=>Buffer.from(JSON.stringify(x)).toString('base64url');return j({access_token:[t({alg:'HS256',typ:'JWT'}),t({sub:id,exp:e}),'x'].join('.'),token_type:'bearer',expires_in:9e6,expires_at:e,refresh_token:'r',user})}
  return j(u.includes('/otp')?{}:u.includes('/user')?user:[])});
 const p=await c.newPage();p.setDefaultTimeout(15000);p.on('pageerror',e=>console.log('ERR',e.message));
 await p.clock.install({time:new Date('2026-12-22T12:00:00Z')});await p.clock.pauseAt(new Date('2026-12-22T12:00:01Z'));
 await p.goto(`http://localhost:${s.address().port}/`);await real0(1500);
 const cdp=await c.newCDPSession(p);let n=0;
 const real=real0;
 const film=async secs=>{for(let i=0;i<secs*FPS&&n<limit;i++){await p.clock.runFor(1000/FPS);const {data}=await cdp.send('Page.captureScreenshot',{format:'jpeg',quality:92,clip:{x:0,y:0,width:390,height:844,scale:2}});fs.writeFileSync(`${out}/${String(n++).padStart(5,'0')}.jpg`,Buffer.from(data,'base64'))}};
 const btn=x=>p.getByRole('button',{name:x,exact:true});
 // Lets the pretend server answer without moving the film on.
 const settle=async to=>{for(let i=0;i<40&&!(await btn(to).isVisible());i++){await p.clock.runFor(1);await real(50)}};
 for(let i=0;i<40&&!(await p.evaluate(()=>document.querySelectorAll('svg').length));i++){await p.clock.runFor(1);await real(50)}
 await film(27.2);if(n>=limit){await b.close();process.exit()}
 await cdp.send('DOM.enable');await cdp.send('CSS.enable');const {root}=await cdp.send('DOM.getDocument',{depth:-1});const used=new Set();
 const {nodeIds}=await cdp.send('DOM.querySelectorAll',{nodeId:root.nodeId,selector:'div,span'});for(const nodeId of nodeIds)for(const f of (await cdp.send('CSS.getPlatformFontsForNode',{nodeId})).fonts)used.add(f.familyName+' / '+f.postScriptName);console.log(name,'fonts:',[...used].join(', '));
 await btn('Use email instead').click();await film(1);
 const type=async(l,t)=>{for(const ch of t){await p.getByLabel(l,{exact:true}).press(ch==='@'?'@':ch);await film(0.08)}};
 await type('Email','a@example.com');await film(.4);await btn('Email me a code').click();await settle('Sign in');await film(.8);
 await type('Code','123456');await film(.4);await btn('Sign in').click();await settle('Agree and continue');await film(3);
 await btn('Agree and continue').click();await settle('Skip for now');await film(3.5);await btn('Skip for now').click();await settle('Set up my plan');await film(3.4);
 await btn('Set up my plan').click();await film(2);console.log(name,n,'frames');await b.close();process.exit()
})()

// Browser integration with a fake Android bridge. Never calls an AI or touches phone files.
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { readFileSync, existsSync, statSync } from 'node:fs';
import { resolve, extname } from 'node:path';
import assert from 'node:assert/strict';
const { chromium } = createRequire(import.meta.url)('playwright');
const root = resolve(new URL('..',import.meta.url).pathname);
const mime={'.js':'text/javascript','.html':'text/html','.css':'text/css','.json':'application/json','.png':'image/png','.svg':'image/svg+xml'};
const server=createServer((req,res)=>{const u=decodeURIComponent(req.url.split('?')[0]);const p=resolve(root,'.'+u);if(!p.startsWith(root+'/')||/(^|\/)\.|^\/(wrap|tools|tests|node_modules)(\/|$)/.test(u)||!existsSync(p)||!statSync(p).isFile()){res.writeHead(404);res.end();return;}res.setHeader('Content-Type',mime[extname(p)]||'application/octet-stream');res.end(readFileSync(p));});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const browser=await chromium.launch();
try {
  const page=await browser.newPage({viewport:{width:380,height:800}}), errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',route=>route.request().url().startsWith('http://127.0.0.1:')?route.continue():route.abort());
  await page.goto('http://127.0.0.1:'+server.address().port+'/footage.html');
  await page.waitForFunction(()=>window.FT?.organize && FT.ui?.refresh);
  await page.evaluate(async()=>{
    const source='/storage/emulated/0/Movies/รอจัด',root='/storage/emulated/0/Pictures/Gallery/owner';
    const rows=[['main.mp4','Wano'],['movie.mp4','Film Red'],['special.mp4','Heart of Gold'],['mixed.mp4','Wano','Marineford'],['new.mp4']];
    window.fakeFiles=rows.map((x,i)=>({name:x[0],size:100+i,mtime:1,album:'รอจัด',dir:source+'/',uri:'file://'+source+'/'+x[0]}));
    window.fakeAccess=true;window.fakeMoves=[];window.fakeReceipts={};
    window.Capacitor={isNativePlatform:()=>true,isPluginAvailable:()=>true,convertFileSrc:p=>p,Plugins:{
      Media:{getAlbums:async()=>({albums:[{identifier:source,name:'รอจัด'},{identifier:root+'/One Piece - Wano Country',name:'One Piece - Wano Country'}]})},
      Filesystem:{readdir:async({path,directory})=>{
        if(directory) throw Error('no library');
        const dir=path.replace(/\/$/,'')+'/'; const children=[...new Set(fakeFiles.filter(x=>x.dir.startsWith(dir)&&x.dir!==dir).map(x=>x.dir.slice(dir.length).split('/')[0]))].map(name=>({name,type:'directory'})); return {files:[...children,...fakeFiles.filter(x=>x.dir===dir).map(x=>({...x,type:'file'}))]};
      }},
      MediaScan:{hasAccess:async()=>({granted:fakeAccess}),requestAccess:async()=>{},moveStatus:async({operationId})=>({state:fakeReceipts[operationId]||'unknown'}),move:async x=>{
        if(!fakeAccess)throw Error('permission denied');
        const f=fakeFiles.find(f=>f.dir+f.name===x.from);if(!f)throw Error('source missing');
        if(fakeFiles.some(f=>f.dir+f.name===x.to))throw Error('target exists');
        f.dir=x.to.slice(0,x.to.lastIndexOf('/')+1);f.album=f.dir.split('/').at(-2);f.uri='file://'+x.to;fakeMoves.push(x);fakeReceipts[x.operationId]='done';
      }}
    }};
    for(let i=0;i<4;i++) await FT.store.put({id:rows[i][0],name:rows[i][0],size:100+i,status:'done',duration:2,album:'รอจัด',scenes:rows[i].slice(1).map(arc=>({s:0,e:1,ai:{arc}}))});
    MWStore.set('mw_org_settings_v2',{mode:'arc',source,root,auto:false});
    await MWLocal.scan();await FT.ui.refresh();
  });
  await page.click('#orgBtn');await page.waitForSelector('#orgTrial');
  assert.equal(await page.locator('#orgAuto').isChecked(),false);
  assert.equal(await page.evaluate(()=>FT.organize.buildPlan().moves.length),3);
  assert.equal(await page.evaluate(()=>FT.organize.buildPlan().noIdx.length),1);
  assert.equal(await page.evaluate(()=>FT.organize.buildPlan().unsure.length),1);
  await page.locator('[data-g="m:One Piece Movie - Film Red"]').click();
  assert.match(await page.locator('#orgBox').innerText(),/Movies\/รอจัด\/movie.mp4/);
  assert.match(await page.locator('#orgBox').innerText(),/One Piece Movie - Film Red\/movie.mp4/);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=380),true);
  // Use the actual MWLocal.scan, including overlapping scans and an externally moved file.
  await page.evaluate(async()=>{fakeFiles[0].dir='/storage/emulated/0/Movies/manual/';fakeFiles[0].album='manual';fakeFiles[0].uri='file://'+fakeFiles[0].dir+fakeFiles[0].name;
    const old=Capacitor.Plugins.Media.getAlbums;Capacitor.Plugins.Media.getAlbums=async()=>({albums:[...(await old()).albums,{identifier:fakeFiles[0].dir.slice(0,-1),name:'manual'}]});await Promise.all([MWLocal.scan(),MWLocal.scan()]);});
  assert.equal(await page.evaluate(()=>MWLocal.list().filter(x=>x.name==='main.mp4').length),1);
  assert.equal(await page.evaluate(()=>!!MWLocal.uriOf(FT.ui.clipFor('main.mp4',100))),true);
  assert.equal(await page.evaluate(()=>FT.organize.buildPlan().moves.length),2);
  await page.evaluate(()=>{fakeAccess=false;document.dispatchEvent(new Event('ft:files'));});
  await page.waitForSelector('#orgPerm');assert.equal(await page.locator('#orgTrial').count(),0);
  await page.evaluate(()=>{fakeAccess=true;document.dispatchEvent(new Event('ft:files'));});await page.waitForSelector('#orgTrial');
  await page.click('#orgTrial');await page.waitForFunction(()=>fakeMoves.length===2 && !document.getElementById('orgUndo')?.hidden);
  await page.waitForFunction(()=>document.getElementById('orgMsg').textContent.includes('ย้ายแล้ว'));
  assert.equal(await page.evaluate(()=>MWStore.get('mw_org_v1').batches[0].items.length),2);
  assert.equal(await page.evaluate(()=>FT.organize.buildPlan().moves.length),0);
  assert.equal(await page.evaluate(()=>MWLocal.list().filter(x=>x.name==='movie.mp4').length),1);
  assert.equal(await page.evaluate(()=>FT.ui.indexLocal(MWLocal.list().filter(x=>x.name==='movie.mp4'))),0);
  await page.click('#orgUndo');await page.waitForFunction(()=>fakeMoves.length===4);
  await page.waitForFunction(()=>document.getElementById('orgMsg').textContent.includes('เลิกทำแล้ว'));
  assert.equal(await page.evaluate(()=>FT.organize.buildPlan().moves.length),0);
  // No move candidates and no uncertain classifications must still expose every remaining file.
  await page.evaluate(()=>{FT.ui.clipFor('mixed.mp4',103).organizeKeep=true;FT.ui.clipFor('special.mp4',102).hide=true;document.dispatchEvent(new Event('ft:lib'));});
  await page.waitForFunction(()=>FT.organize.buildPlan().unsure.length===0);
  assert.equal(await page.evaluate(()=>FT.organize.buildPlan().moves.length),0);
  await page.click('#orgRemaining');await page.waitForSelector('#orgRemainingList');
  assert.equal(await page.locator('#orgRemainingList .orgremain').count(),4);
  assert.match(await page.locator('#orgRemainingList').innerText(),/คลิปถูกซ่อนไว้/);
  assert.match(await page.locator('#orgRemainingList').innerText(),/มีบันทึกจัดคลิปนี้แล้ว/);
  assert.match(await page.locator('#orgRemainingList').innerText(),/ผู้ใช้เลือกไม่ย้าย/);
  await page.locator('#orgRemainingList [data-pick="special.mp4"]').click();
  await page.getByRole('button',{name:'เลิกซ่อน',exact:true}).click();await page.waitForSelector('#pkList');
  assert.equal(await page.evaluate(()=>!!FT.ui.clipFor('special.mp4',102).hide),false);await page.click('#pkDone');
  // Re-selecting the same arc explicitly releases only the stored placement restriction.
  const placement=await page.evaluate(()=>FT.ui.clipFor('movie.mp4',101).orgPlaced);
  await page.locator('#orgRemainingList [data-pick="movie.mp4"]').click();await page.locator('#pkList [data-k="Film Red"]').click();
  await page.waitForFunction(()=>FT.organize.buildPlan().moves.length===1);
  assert.equal(await page.evaluate(()=>FT.organize.buildPlan().moves[0].name),'movie.mp4');
  assert.equal(await page.evaluate(()=>fakeMoves.length),4); // Manual selection still does not move any file.
  await page.evaluate(p=>{FT.ui.clipFor('movie.mp4',101).orgPlaced=p;FT.ui.clipFor('mixed.mp4',103).organizeKeep=false;document.dispatchEvent(new Event('ft:lib'));},placement);
  await page.locator('[data-g="unsure"]').click();await page.locator('[data-pick="mixed.mp4"][data-kind="un"]').click();
  await page.locator('#pkList [data-k="Film Red"]').click();await page.waitForFunction(()=>FT.ui.clipFor('mixed.mp4',103).arcFixed===true);
  assert.equal(await page.evaluate(()=>FT.organize.buildPlan().moves[0].toAlbum),'One Piece Movie - Film Red');
  await page.check('#orgAuto');await page.reload();await page.waitForFunction(()=>window.FT?.organize);await page.evaluate(()=>document.getElementById('orgBtn').click());await page.waitForSelector('#orgAuto');
  assert.equal(await page.isChecked('#orgAuto'),true);
  // AI response arriving after a manual correction must never overwrite it.
  await page.evaluate(async()=>{
    await FT.store.put({id:"race",name:"race.mp4",size:99,status:"done",album:"รอจัด",scenes:[{s:0,e:1,thumb:"data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=",ai:{arc:""}}]});
    await FT.ui.refresh(); MWStore.set("mw_openrouter_key_v1", "fake"); MWDialog.confirm=async()=>true;
    FT.classifyArcs=async()=>{window.raceStarted=true;return new Promise(resolve=>window.releaseArc=resolve);};
    FT.ui.runArcs();
  });
  await page.waitForFunction(()=>window.raceStarted);
  await page.evaluate(async()=>{const c=FT.ui.lib().find(c=>c.id==="race");c.arc="Marineford";c.arcFixed=true;await FT.store.put(c);window.releaseArc({map:{1:"Film Red"},cost:0});});
  await page.waitForFunction(()=>!document.getElementById("alArc").textContent.includes("กำลังดู"));
  const race=await page.evaluate(async()=>{await new Promise(r=>setTimeout(r,100));return (await FT.store.all()).find(c=>c.id==="race");});
  assert.equal(race.arc,"Marineford");assert.equal(race.arcFixed,true);assert.equal(race.arcAi,undefined);
  assert.equal(errors.length,0,errors.join('\n'));
  console.log('PASS: mobile UI, preview paths, review/manual selection, permissions, trial move, undo, real scanner deduplication, external move, index matching, saved auto preference; no AI calls.');
} finally {await browser.close();await new Promise(r=>server.close(r));}

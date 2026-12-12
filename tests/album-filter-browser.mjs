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
const browser=await chromium.launch(process.env.CHROMIUM_PATH ? {executablePath:process.env.CHROMIUM_PATH} : {});
try {
  const page=await browser.newPage({viewport:{width:390,height:820}}), errors=[];
  page.on('pageerror', e=>errors.push(e.message));
  await page.route('**/*', route=>route.request().url().startsWith('http://127.0.0.1:')?route.continue():route.abort());
  await page.goto('http://127.0.0.1:'+server.address().port+'/footage.html');
  await page.waitForFunction(()=>window.FT?.ui?.albumAskScope && window.MWLocal?.scan);
  await page.evaluate(async()=>{
    const root='/storage/emulated/0/Pictures/Gallery/owner/';
    const rows=[
      ['a','luffy','Luffy','Fish-Man Island'],
      ['b','strawhat gang','Luffy','Wano'],
      ['c','luffy','Nami','Fish-Man Island'],
      ['d','ยังไม่แยก','Luffy','Fish-Man Island'],
      ['e','luffy','Luffy','Wano'],
      ['f',null,'Luffy','Fish-Man Island']
    ];
    window.albumFiles=rows.filter(r=>r[1]).map((r,i)=>({album:r[1],name:r[0]+'.mp4',size:101+i,type:'file'}));
    window.Capacitor={isNativePlatform:()=>true,isPluginAvailable:()=>true,convertFileSrc:p=>p,Plugins:{
      Media:{getAlbums:async()=>({albums:[...new Set(albumFiles.map(f=>f.album))].map(name=>({identifier:root+name,name}))})},
      Filesystem:{readdir:async({path,directory})=>({files:directory ? [] : albumFiles.filter(f=>root+f.album===path).map(f=>({...f,uri:'file://'+path+'/'+f.name}))})}
    }};
    const pic='data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw==';
    for(const [i,r] of rows.entries()) await FT.store.put({id:r[0],name:r[0]+'.mp4',size:101+i,
      album:'ชื่อเก่าจากดัชนี',lastModified:123+i,status:'done',duration:10,cover:pic,
      scenes:[{s:4,e:8,thumb:pic,ai:{summary_th:r[2]+' กำลังหัวเราะ',characters:[r[2]],arc:r[3]}}]});
    await MWLocal.scan(); await FT.ui.refresh();
  });
  const chip=k=>page.locator('#chips [data-open='+k+']');
  const pick=k=>page.locator('#pkList [data-k='+JSON.stringify(k)+']');
  const done=()=>page.locator('#pkDone').click();
  const cards=page.locator('#results [data-current-album]');
  const expectIDs=async (...ids)=>assert.deepEqual((await cards.evaluateAll(es=>es.map(e=>e.dataset.currentAlbum))).sort(),ids.sort());
  await chip('c').click(); await pick('luffy').click(); await done(); await expectIDs('a','b','d','e','f');
  await chip('a').click();
  assert.match(await page.locator('#pkInfo').innerText(),/4 ฉาก/);
  assert.match(await pick('luffy').innerText(),/2 ฉาก/);
  assert.match(await pick('strawhat gang').innerText(),/1 ฉาก/);
  if(process.env.SCREENSHOT_PATH) await page.screenshot({path:process.env.SCREENSHOT_PATH});
  assert.equal(await pick('ชื่อเก่าจากดัชนี').count(),0);
  await page.locator('#pkQ').fill('ยังไม่');
  assert.equal(await pick('ยังไม่แยก').count(),1);
  assert.equal(await pick('luffy').count(),0);
  await page.locator('#pkQ').fill('');
  await pick('luffy').click(); await expectIDs('a','e');
  await pick('strawhat gang').click(); await done(); await expectIDs('a','b','e');
  await chip('r').click(); await pick('Fish-Man Island').click(); await done(); await expectIDs('a');
  await page.locator('#q').fill('Luffy'); await page.waitForFunction(()=>document.getElementById('findInfo').textContent.startsWith('คำค้น'));
  await expectIDs('a');
  assert.equal(await page.locator('#results [data-album]').count(),0);
  await page.evaluate(()=>{
    FT.orKey=()=> 'mock-only'; FT.askExpand=async()=>({chars:['Luffy'],keys:[],cost:0});
    FT.sem.ready=async()=>true;
    FT.sem.query=async()=>FT.ui.lib().filter(c=>c.id!=='a').map(c=>({c,sc:c.scenes[0],sim:.95}));
    FT.askPick=async(q, rows)=>{ window.scopedCandidates=rows.map(x=>x.clip); return {cost:0,answer:'ทดสอบ',picks:[{n:1}]}; };
  });
  await page.locator('#askBtn').click();
  await page.waitForFunction(()=>!!window.scopedCandidates);
  assert.deepEqual(await page.evaluate(()=>window.scopedCandidates),['a']);
  await expectIDs('a');
  await page.locator('#q').fill('');
  await page.waitForFunction(()=>document.getElementById('findInfo').textContent.includes('ตามชิป'));
  await page.evaluate(async()=>{albumFiles.find(f=>f.name==='a.mp4').album='ยังไม่แยก';await MWLocal.scan()});
  await expectIDs(); // scan removes the moved clip from the selected albums without clearing the chips
  await chip('a').click(); await pick('ยังไม่แยก').click(); await done(); await expectIDs('a','d');
  await page.locator('#chips [data-clr]').click(); await expectIDs();
  assert.equal(await chip('a').innerText(),'อัลบั้ม');
  assert.deepEqual(errors,[]);
  console.log('PASS: real scan album picker, Thai search, contextual counts, union, character + arc, keyword + AI scopes, rescan, clear');
} finally {await browser.close();server.close();}

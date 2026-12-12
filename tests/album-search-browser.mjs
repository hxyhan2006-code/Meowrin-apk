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
  await page.waitForFunction(()=>window.FT?.ui?.albumHit && window.MWLocal?.scan);
  await page.evaluate(async()=>{
    const root='/storage/emulated/0/Pictures/Gallery/owner/';
    window.albumName='luffy';
    window.Capacitor={isNativePlatform:()=>true,isPluginAvailable:()=>true,convertFileSrc:p=>p,Plugins:{
      Media:{getAlbums:async()=>({albums:[{identifier:root+albumName,name:albumName}]})},
      Filesystem:{readdir:async({path,directory})=>directory ? {files:[]} : {
        files:path===root+albumName && albumName!=='empty' ? [{name:'renamed.mp4',size:101,type:'file',uri:'file://'+path+'/renamed.mp4'}] : []}}
    }};
    const pic='data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw==';
    await FT.store.put({id:'a',name:'clip.mp4',size:101,aliases:[{name:'renamed.mp4',size:101}],
      album:'One Piece - Fish-Man Island',lastModified:123,status:'done',duration:10,cover:pic,
      scenes:[{s:4,e:8,thumb:pic,ai:{characters:['Luffy','Nami'],arc:'Fish-Man Island'}}]});
    await FT.ui.refresh();
  });
  await page.locator('#chips [data-open=c]').click();
  await page.getByRole('button',{name:/Luffy.*1/}).click();
  await page.getByRole('button',{name:'เสร็จ',exact:true}).click();
  const label=page.locator('#results .card b').first();
  const expected=async name=>{await page.waitForFunction(n=>document.querySelector('#results .card b')?.textContent===n,name)};
  await expected('One Piece - Fish-Man Island'); // before scanning, historical label is the only source
  if(process.env.EXPECT_OLD_BUG){
    await page.evaluate(()=>MWLocal.scan());
    await expected('One Piece - Fish-Man Island'); // original app reproduces the mismatch
    console.log('Baseline reproduced: character result still shows the old label after scan');
  }else{
    await page.evaluate(()=>MWLocal.scan());
    await expected('luffy');
    await page.locator('#results .scene').first().click();
    assert.match(await page.locator('#bigTxt').innerText(),/^luffy · .*ฉาก 0:04–0:08/);
    await page.locator('#bigX').click();
    await page.evaluate(async()=>{window.albumName='strawhat gang';await MWLocal.scan()});
    await expected('strawhat gang'); // selected character stays active after a real rescan cycle
    assert.match(await page.locator('#findInfo').innerText(),/1 ฉาก/);
    assert.equal(await page.evaluate(()=>FT.ui.lib()[0].scenes[0].ai.arc),'Fish-Man Island');
    assert.equal(await page.evaluate(async()=>(await FT.store.all())[0].album),'One Piece - Fish-Man Island');
    assert.equal(await page.evaluate(()=>FT.ui.lib()[0].album),'One Piece - Fish-Man Island');
    await page.evaluate(async()=>{window.albumName='empty';await MWLocal.scan()});
    await expected('ไม่พบในผลสแกน');
    assert.equal(await label.count(),1);
    assert.deepEqual(errors,[]);
    console.log('PASS: character UI, alias, photo detail, rescan, empty scan, original index unchanged');
  }
} finally {await browser.close();server.close();}

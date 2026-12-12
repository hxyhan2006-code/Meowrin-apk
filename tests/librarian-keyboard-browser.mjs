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
try{
  const page=await browser.newPage({viewport:{width:390,height:820}});
  page.setDefaultTimeout(6000);
  const errors=[]; page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',r=>r.request().url().startsWith('http://127.0.0.1:')?r.continue():r.abort());
  await page.addInitScript(()=>{
    const native=window.visualViewport;
    class SimViewport extends EventTarget {
      get height(){ return this.h ?? native.height; }
      get width(){ return native.width; }
      get offsetTop(){ return this.top ?? 0; }
      get offsetLeft(){ return this.left ?? 0; }
      get scale(){ return 1; }
    }
    const v=new SimViewport();
    Object.defineProperty(window,'visualViewport',{configurable:true,value:v});
    window.mockKeyboard=(height,top=0)=>{v.h=height;v.top=top;v.dispatchEvent(new Event('resize'));v.dispatchEvent(new Event('scroll'));};
  });
  await page.goto('http://127.0.0.1:'+server.address().port+'/footage.html');
  await page.locator('#sceneChatOpen').click();
  const input=page.locator('#sceneChatQ'), send=page.locator('#sceneChatGo');
  await input.focus(); await input.fill('ลูฟี่กำลังคิด');
  const read=()=>page.evaluate(()=>{
    const bottom=id=>document.getElementById(id).getBoundingClientRect().bottom, d=document.getElementById('sceneChat').getBoundingClientRect();
    return {visible:visualViewport.offsetTop+visualViewport.height,top:d.top, height:d.height,
      composer:bottom('sceneChatQ'), send:bottom('sceneChatGo'), total:bottom('sceneChatTotal'),
      layout:document.documentElement.clientHeight,pointer:document.elementFromPoint(document.getElementById('sceneChatGo').getBoundingClientRect().x+12, bottom('sceneChatGo')-12)?.closest('button')?.id};
  });
  await page.evaluate(()=>mockKeyboard(470,18));
  await page.waitForTimeout(150);
  const opened=await read();
  assert.ok(opened.layout>opened.visible,'fixture must shrink visual viewport only, not CSS layout size');
  assert.ok(opened.composer<=opened.visible && opened.send<=opened.visible && opened.total<=opened.visible,JSON.stringify(opened));
  assert.ok(Math.abs(opened.top-18)<=1,JSON.stringify(opened));
  assert.equal(opened.pointer,'sceneChatGo');
  // Long input must also be usable while the keyboard is still shown.
  await input.fill('ลูฟี่กำลังคิด\nอยู่บนเรือ\nก่อนตอบลูกเรือ\nจำบทพูดไม่เป๊ะ');
  const long=await read();
  assert.ok(long.composer<=long.visible && long.total<=long.visible,JSON.stringify(long));
  await send.click();
  await page.locator('.turn-cost').waitFor();
  await page.evaluate(()=>mockKeyboard(undefined));
  await page.waitForTimeout(150);
  const closed=await read();
  assert.ok(closed.height>=780 && closed.top<=1,JSON.stringify(closed));
  await page.locator('#sceneChatClose').click(); await page.locator('#sceneChat').waitFor({state:'hidden'});
  assert.deepEqual(errors,[]);
  console.log('PASS: visual-only Android keyboard resize, scroll offset, multiline input, send and close restore.');
}finally{await browser.close();server.close();}

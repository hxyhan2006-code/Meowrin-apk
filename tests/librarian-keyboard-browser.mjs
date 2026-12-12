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
  const page=await browser.newPage({viewport:{width:390,height:820},deviceScaleFactor:2});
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
      layout:document.documentElement.clientHeight, log:bottom('sceneChatLog'),pointer:document.elementFromPoint(document.getElementById('sceneChatGo').getBoundingClientRect().x+12, bottom('sceneChatGo')-12)?.closest('button')?.id};
  });
  await page.evaluate(()=>mockKeyboard(470,18));
  await page.waitForTimeout(150);
  const opened=await read();
  assert.ok(opened.layout>opened.visible,'fixture must shrink visual viewport only, not CSS layout size');
  assert.ok(opened.composer<=opened.visible && opened.send<=opened.visible && opened.total<=opened.visible,JSON.stringify(opened));
  assert.ok(Math.abs(opened.top-18)<=1,JSON.stringify(opened));
  assert.equal(opened.pointer,'sceneChatGo');
  assert.ok(opened.log < opened.send && opened.visible-opened.send <= 20, 'composer must stay at the bottom, just above the IME');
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
  // Simulate Android WindowInsets for an occluding IME that does not resize either web viewport.
  await page.evaluate(()=>{
    window.imeHeightPx=0;
    window.Capacitor={isPluginAvailable:n=>n==='SceneIme',Plugins:{SceneIme:{measure:async()=>({
      visible:window.imeHeightPx>0,heightPx:window.imeHeightPx
    })}}};
  });
  await input.focus(); await input.fill('ลองพิมพ์ตอนคีย์บอร์ดบังจอ');
  await page.evaluate(()=>{
    window.imeHeightPx=488*devicePixelRatio;
    const overlay=document.createElement('div'); overlay.id='mockAndroidOverlay';
    overlay.style.cssText='position:fixed;z-index:100;left:0;right:0;top:488px;bottom:0;background:#25282d;';
    document.getElementById('sceneChat').append(overlay);
  });
  await page.waitForFunction(()=>document.getElementById('sceneChat').getBoundingClientRect().bottom===488);
  const fallback=await read();
  assert.equal(fallback.layout,fallback.visible,'neither browser viewport changed');
  assert.ok(fallback.log < fallback.send && 488-fallback.send<=20 && fallback.send<488 && fallback.pointer==='sceneChatGo',JSON.stringify(fallback));
  // Preserve the latest message above the composer; do not relocate on Thai IME composition.
  assert.equal(await page.evaluate(()=>document.getElementById('sceneChatQ').dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',isComposing:true,bubbles:true,cancelable:true}))),true);
  await send.click();
  await page.waitForFunction(()=>document.querySelectorAll('.turn-cost').length===2);
  // If WebView also supplies keyboard geometry, use the minimum, not padding twice.
  await page.evaluate(()=>mockKeyboard(488));
  await page.waitForTimeout(180);
  assert.equal((await read()).height,488);
  await page.evaluate(()=>{window.imeHeightPx=0; mockKeyboard(undefined); document.getElementById('mockAndroidOverlay').remove();});
  await page.waitForFunction(()=>document.getElementById('sceneChat').getBoundingClientRect().height===820);
  assert.equal((await read()).height,820);
  await input.fill('ส่งด้วยปุ่มคีย์บอร์ด');
  await input.press('Enter');
  await page.waitForFunction(()=>document.querySelectorAll('.turn-cost').length===3);
  await page.locator('#sceneChatClose').click(); await page.locator('#sceneChat').waitFor({state:'hidden'});
  await page.setViewportSize({width:640,height:820});
  await page.locator('#sceneChatOpen').click(); await input.fill('ทดสอบ WebView Android ที่จอกว้าง');
  await page.evaluate(()=>{window.imeHeightPx=450*devicePixelRatio;});
  await page.waitForFunction(()=>document.getElementById('sceneChat').getBoundingClientRect().bottom===450);
  const wide=await read();
  assert.ok(wide.log < wide.send && wide.send > 430 && wide.send<450,JSON.stringify(wide));
  await page.locator('#sceneChatClose').click();
  assert.deepEqual(errors,[]);
  console.log('PASS: composer stays at visual/IME bottom, DPR conversion, no double inset, multiline, Thai IME, restore and wide Android.');
}finally{await browser.close();server.close();}

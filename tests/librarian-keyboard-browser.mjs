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
  // Xiaomi-style overlay: pretend Gboard covers the bottom, but do not shrink either viewport or emit resize.
  await input.focus();
  await input.fill('ลองพิมพ์ตอนคีย์บอร์ดบังจอ');
  const fallback=await page.evaluate(()=>{
    const d=document.getElementById('sceneChat'), btn=document.getElementById('sceneChatGo').getBoundingClientRect(), inp=document.getElementById('sceneChatQ').getBoundingClientRect();
    const overlay=document.createElement('div');overlay.id='mockAndroidOverlay';
    overlay.style.cssText='position:fixed;z-index:100;left:0;right:0;top:488px;bottom:0;background:#25282d;';
    d.append(overlay);
    const target=document.elementFromPoint(btn.x+btn.width/2,btn.y+btn.height/2)?.closest('button')?.id;
    return {btn:btn.bottom,input:inp.bottom,cover:overlay.getBoundingClientRect().top,layout:innerHeight,visual:visualViewport.height,target};
  });
  assert.equal(fallback.layout,fallback.visual,'second case must not report a viewport change');
  assert.ok(fallback.btn<fallback.cover && fallback.input<fallback.cover && fallback.target==='sceneChatGo',JSON.stringify(fallback));
  assert.equal(await page.evaluate(()=>document.getElementById('sceneChatQ').dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',isComposing:true,bubbles:true,cancelable:true}))),true);
  await send.click(); // do not remove the mock keyboard before hitting the send button
  await page.waitForFunction(()=>document.querySelectorAll('.turn-cost').length===2);
  await page.evaluate(()=>document.getElementById('mockAndroidOverlay').remove());
  await page.waitForFunction(()=>!document.getElementById('sceneChat').classList.contains('scene-compose-top'));
  await input.fill('ส่งด้วยปุ่มคีย์บอร์ด');
  await input.press('Enter');
  await page.waitForFunction(()=>document.querySelectorAll('.turn-cost').length===3);
  await page.locator('#sceneChatClose').click(); await page.locator('#sceneChat').waitFor({state:'hidden'});
  await page.setViewportSize({width:640,height:820});
  await page.evaluate(()=>{ window.Capacitor={getPlatform:()=> 'android'}; });
  await page.locator('#sceneChatOpen').click(); await input.fill('ทดสอบ WebView Android ที่จอกว้าง');
  const wide=await read();
  assert.ok(wide.composer<380 && wide.send<380,JSON.stringify(wide));
  await page.locator('#sceneChatClose').click();
  assert.deepEqual(errors,[]);
  console.log('PASS: visual-only Android keyboard resize, unchanged viewport with covering keyboard, multiline and Enter/IME send, and close restore.');
}finally{await browser.close();server.close();}

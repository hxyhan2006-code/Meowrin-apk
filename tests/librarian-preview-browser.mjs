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
  const page=await browser.newPage({viewport:{width:Number(process.env.VIEWPORT_WIDTH || 390),height:820}}), errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',route=>route.request().url().startsWith('http://127.0.0.1:')?route.continue():route.abort());
  await page.goto('http://127.0.0.1:'+server.address().port+'/footage.html');
  await page.locator('#sceneChatOpen').waitFor();
  assert.equal((await page.locator('#askBtn').innerText()).trim(),'ถาม AI');
  await page.evaluate(async()=>{
    const pic='data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw==';
    const rows=[
      ['repair','strawhat gang','ลูฟี่ถือค้อนเตรียมตอกตะปูเพื่อซ่อมเรือ',['Luffy'],'แสบจริง ๆ เจ็บใจจริง ๆ ทำเอาเรือเราเสียหายหมดเลย'],
      ['kid','pirates','ลูฟี่กับลอว์โวยวายเถียงกับคิดด้วยความโมโห',['Luffy','Kid','Law'],'ลูกน้องเหรอ ใครอ่ะ'],
      ['think','luffy','ลูฟี่กำลังคิดอยู่เงียบ ๆ ก่อนตอบ',['Luffy'],'เดี๋ยวขอคิดแป๊บนึง'],
      // Reference: official episode 773 (Zou), https://one-piece.com/anime/o3053/index.html
      // Synthetic index text from the synopsis; not a quoted transcript or a file from Han's phone.
      ['zou-773','strawhat gang','ที่โซว ลูฟี่นึกออกว่ามาร์โก้เป็นคนที่ช่วยเขาเมื่อโรบินใบ้ว่าหัวเหมือนสับปะรด',['Luffy','Robin'],'โรบินเปรียบทรงผมของเขากับสับปะรด'],
      ['wano-marco','pirates','มาร์โก้ช่วยลูฟี่ต่อสู้ในวาโนะ',['Luffy','Marco'],'มาร์โก้เห็นลูฟี่และรีบบินไปช่วย'],
      ['luffy-eyes','luffy','ลูฟี่ลืมตาขึ้นมา',['Luffy'],'เห็นลูฟี่ขยับตัว'],
      ['near','ยังไม่แยก','บนเรือ ผู้ชายสองคนคุยกัน',['Usopp'],'คนหัวสับปะรดน่ะ มาช่วยเราไว้']
    ];
    for(const [i,r] of rows.entries()) await FT.store.put({
      id:r[0],name:r[0]+'.mp4',album:r[1],size:100+i,lastModified:1,status:'done',duration:20,cover:pic,
      scenes:[{s:7,e:13,thumb:pic,ai:{summary_th:r[2],characters:r[3]}}],
      speech:{segs:[{s:8,e:12,t:r[4]}]}
    });
    await FT.ui.refresh();
    FT.orKey=()=>''; // no model tokens or real user files
  });
  assert.deepEqual(await page.evaluate(()=>FT.ui.terms('ลูฟี่ลืมมาร์โก้').map(x=>x[0])),['luffy','marco','ลืม']);
  assert.deepEqual(await page.evaluate(()=>FT.ui.nameHints('ลูฟี่จำมัลโก้ไม่ได้')),['luffy','marco']);
  await page.locator('#q').fill('ลูฟี่กำลังคิด');
  await page.waitForFunction(()=>document.querySelector('#results .card')?.innerText.includes('กำลังคิด'));
  const exact=await page.locator('#results .card').allInnerTexts();
  assert.ok(!exact.some(x=>x.includes('ตรงเป๊ะ')&&x.includes('โวยวายเถียงกับคิด')));
  await page.locator('#sceneChatOpen').click();
  const input=page.locator('#sceneChatQ'), submit=page.locator('#sceneChatGo'), newChat=page.locator('#sceneChatNew');
  const empty=page.locator('.scene-chat-empty');
  assert.equal(await empty.count(),1);
  assert.equal(await empty.locator('.scene-chat-sug').count(),3);
  if(process.env.SCREENSHOT_EMPTY){ await input.fill(''); await page.screenshot({path:process.env.SCREENSHOT_EMPTY}); }
  await empty.locator('.scene-chat-sug').first().click();
  assert.equal(await input.inputValue(),'ลูฟี่เหมือนจะจำมาร์โก้ไม่ได้');
  assert.equal(await page.locator('#sceneChatLog .turn').count(),0);
  await input.fill('');
  assert.equal(await submit.isDisabled(),true);
  await input.fill('ลูฟี่กำลังคิด\nอยู่บนเรือ\nก่อนตอบลูกเรือ');
  assert.ok(await input.evaluate(e=>e.clientHeight>42));
  await input.fill('ลูฟี่กำลังคิด');
  assert.equal(await submit.isEnabled(),true);
  await submit.click();
  let cards=page.locator('#sceneChatLog .evidence');
  await cards.first().waitFor();
  assert.match(await cards.first().innerText(),/think\.mp4/);
  assert.equal((await cards.allInnerTexts()).some(x=>x.includes('kid.mp4')),false);
  await newChat.click();
  await input.fill('ลูฟี่จำมัลโก้ไม่ได้'); await submit.click();
  await page.waitForFunction(()=>document.querySelectorAll('.turn-cost').length===1);
  assert.match((await cards.allInnerTexts())[0] || '',/zou-773\.mp4/,'Episode 773 should rank first using Han’s spelling and a synopsis that says นึกออก');
  assert.match(await page.locator('.turn-cost').last().innerText(),/รอบนี้ \$0 · ค้นในเครื่อง/);
  assert.equal((await cards.allInnerTexts()).some(x=>/repair\.mp4|wano-marco\.mp4|luffy-eyes\.mp4/.test(x)),false);
  await cards.first().getByRole('button',{name:'ไม่ใช่ฉากนี้'}).click();
  await input.fill('พูดประมาณว่า คนหัวสับปะรด มาช่วยเรา'); await submit.click(); await cards.first().waitFor();
  assert.match(await cards.first().innerText(),/บทถอดเสียง 0:08.*near\.mp4/s);
  if(process.env.SCREENSHOT_PATH) await page.screenshot({path:process.env.SCREENSHOT_PATH});
  await cards.first().getByRole('button',{name:'เปิดฉาก'}).click();
  assert.match(await page.locator('#bigTxt').innerText(),/ยังไม่แยก · ฉาก 0:07–0:13/);
  await page.locator('#bigX').click();
  await page.locator('#sceneChatOpen').click();
  assert.equal(await page.evaluate(()=>MWBackHook()),true);
  await page.locator('#sceneChat').waitFor({state:'hidden'});
  await page.locator('#sceneChatOpen').click(); await newChat.click();
  await input.fill('ลูฟี่ลืมมาร์โก้ พูดประมาณว่า กล้วยอวกาศ');
  // A true matching summary may still be suggested, but not misrepresented as a matching quote.
  await submit.click(); await cards.first().waitFor();
  assert.equal((await cards.first().innerText()).includes('บทถอดเสียง'),false);
  await page.evaluate(()=>{
    FT.orKey=()=> 'mock';
    FT.askExpand=async q=>{window.previewQuery=q;return {chars:['Luffy'],keys:['คุยกัน'],dialogue:[],cost:.00042,costKnown:true}};
    FT.askPick=async (q, rows)=>{window.previewCandidates=rows;return {picks:[{n:999,why:'invented filename'},{n:2}],cost:.00068,costKnown:true}};
  });
  await page.locator('#sceneChatClose').click();
  await page.locator('#sceneChatOpen').click();
  assert.equal(await page.locator('#sceneChatAi').isChecked(),false);
  await page.locator('#sceneChatAi').check();
  await page.locator('#sceneChatAiNote').waitFor();
  await newChat.click();
  await input.fill('ลูฟี่'); await submit.click();
  await page.waitForFunction(()=>window.previewCandidates?.length>1);
  await cards.first().waitFor();
  assert.match(await cards.first().innerText(),/\.mp4/);
  assert.ok(!(await cards.first().innerText()).includes('invented filename'));
  assert.equal(await cards.count(),1);
  assert.match(await page.locator('.turn-cost').last().innerText(),/รอบนี้ \$0\.0011 · OpenRouter/);
  assert.match(await page.locator('#sceneChatTotal').innerText(),/รวมแชท \$0\.0011/);
  assert.equal(await page.evaluate(()=>document.getElementById('sceneChat').scrollWidth <= document.getElementById('sceneChat').clientWidth),true);
  assert.ok(await page.locator('.evidence-head strong').first().isVisible());
  if(process.env.SCREENSHOT_COST) await page.screenshot({path:process.env.SCREENSHOT_COST});
  await page.evaluate(()=>{FT.askExpand=async q=>{window.previewQuery=q;return {chars:['Luffy'],keys:[],dialogue:[],cost:0,costKnown:false}};});
  await input.fill('ไม่ใช่อันแรก มีคนคุยกันบนเรือ'); await submit.click();
  await page.waitForFunction(()=>window.previewQuery.includes('มีคนคุยกันบนเรือ'));
  assert.match(await page.evaluate(()=>window.previewQuery),/ลูฟี่/);
  await submit.waitFor({state:'visible'});
  await page.waitForFunction(()=>document.querySelectorAll('.turn-cost').length===2);
  assert.match(await page.locator('.turn-cost').last().innerText(),/ยอดไม่ครบ|ไม่ทราบค่า API/);
  assert.match(await page.locator('#sceneChatTotal').innerText(),/รวมที่ทราบ/);
  assert.deepEqual(errors,[]);
  console.log('PASS: Thai name vs word, action vs Kid, two-turn dialogue, exclusion, grounded evidence and opening scene.');
} finally {await browser.close();server.close();}

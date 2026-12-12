/* footage-find.js — แท็บ "คลัง" ของหน้าฟุตเทจ: ค้นในเครื่อง (ชื่อตัวละคร/คำเหมือน/ตัดคำ) · ชิปตัวละคร/จำนวนคน · การ์ดฉาก · รูปใหญ่ + เล่นฉาก (ไฟล์ในเครื่อง/คลัง)
   โหลดหลัง footage.js (ใช้ FT.ui) ก่อน footage-plan.js · เพิ่ม terms/hay/card/chars/charKey/hasSrc/srcUrl/openFiles/search เข้า FT.ui */
(function(){
  "use strict";
  var FT = window.FT, U = FT && FT.ui; if(!U) return;
  var esc = U.esc, tm = U.tm, capDur = U.capDur;
  var $ = function(id){ return document.getElementById(id); };
  function day(ms){ return new Date(ms).toLocaleDateString("th-TH", { day:"numeric", month:"short", year:"numeric" }); }

  /* ---------- ค้นหา (ในเครื่อง ไม่เรียก AI) ---------- */
  var NAMES = [ /* ชื่อไทย/อังกฤษที่สะกดได้หลายแบบ — เจอในคำค้น/ป้ายของ AI จะนับเป็นตัวเดียวกัน (ตัวแรก = key) */
    ["luffy","ลูฟี่","ลูฟี","ลูฟฟี่","ลูฟี้","monkey d"],["zoro","โซโร","โซโล","โซโร่","zorro","roronoa"],["nami","นามิ"],["usopp","อุซป","อุซปป์","อุซบ","อุซป์","อุสป","อุซ๊ป","อุซอป","usop","sogeking","ซุปเปอร์ซอกกิ้ง","ซอกกิ้ง"],["sanji","ซันจิ","ซานจิ","sanchi"],
    ["chopper","ช็อปเปอร์","ชอปเปอร์","ช๊อปเปอร์","ช็อปเปอ","tony tony"],["robin","โรบิน","nico"],["franky","แฟรงกี้","แฟรงค์กี้","แฟรงกี","frankie","แฟรงกี้"],["brook","บรู๊ค","บรูค","บรุ๊ค","บรู๊ก"],["jinbe","จินเบ","จินเบอิ","jinbei","jimbei","จิมเบ"],
    ["marco","มาร์โก้","มาร์โก","มาโก้","มาโก","มัลโก้","มัลโก","มาลโก้","มาลโก"],["ace","เอส","portgas"],["sabo","ซาโบ้","ซาโบ"],["shanks","แชงคูส","แชงค์","แชงค์ส"],["garp","การ์ป","การ์ฟ"],["buggy","บากี้"],["hancock","ฮันค็อก","แฮนค็อก","ฮันค๊อก"],
    ["law","ลอว์","ลอ","trafalgar"],["kid","คิด"],["yamato","ยามาโตะ"],["kaido","ไคโด"],["big mom","บิ๊กมัม","บิ๊กมอม"],["blackbeard","หนวดดำ","ทีช","teach","marshall d"],
    ["whitebeard","หนวดขาว","newgate"],["vivi","วีวี่","วิวี่"],["shirahoshi","ชิราโฮชิ"],["mihawk","มิฮอว์ค","มิฮอว์ก","dracule"],["dragon","ดราก้อน"],["koby","โคบี้","โคบี"],["smoker","สโมกเกอร์"],
    ["crocodile","ครอคโคไดล์","ครอกโคไดล์","โครโคไดล์","เซอร์ ครอคโคไดล์"],["arlong","อาร์ลอง"],["enel","เอเนล","เอเนลล์"],["lucci","ลูชชี่","ลุชชี่","ลูชี่","rob lucci"],["doflamingo","โดฟลามิงโก้","โดฟลามิงโก","โดฟี่"],["akainu","อาคาอินุ","อากาอินุ","sakazuki"],["aokiji","อาโอคิจิ","คุซัน","kuzan"],["kizaru","คิซารุ","borsalino"],["rebecca","รีเบคก้า","รีเบกก้า"]
  ];
  var SYN = [ /* อารมณ์/การกระทำที่ AI อาจใช้คำต่างกัน (ไทย+อังกฤษ) → ค้นคำไหนก็เจอทุกคำในกลุ่ม */
    ["ตกใจ","ตกตะลึง","ช็อก","ช็อค","อึ้ง","สะดุ้ง","shock","surprise","startle","astonish"],["โกรธ","โมโห","เดือด","angry","anger","furious","rage"],
    ["ร้องไห้","น้ำตา","เสียใจ","cry","sad","tear"],["หัวเราะ","ขำ","ตลก","laugh","funny","smile"],["งง","สับสน","confus","puzzl"],
    ["กลัว","หวาดกลัว","scare","afraid","fear","terrif"],["ดีใจ","มีความสุข","ยินดี","happy","joy","excite"],["ต่อสู้","ต่อย","โจมตี","สู้","fight","battle","attack","punch"],
    ["ฟันดาบ","ดาบ","sword","slash"],["กิน","อาหาร","หิว","eat","food","hungry"],["วิ่ง","หนี","run","flee","chase"],["เท่","เจ๋ง","cool","badass"]
  ];
  SYN.push(["ชูสองนิ้ว","ชู 2 นิ้ว","ชูนิ้ว","ท่าสันติภาพ","สองนิ้ว","2 นิ้ว","peace sign","v sign","victory sign","two fingers"]); /* ตัวตัดคำของเบราว์เซอร์ตัด "ชูสองนิ้ว" เป็น ชูส/อง/นิ้ว → กันไว้เป็นวลีเดียว */
  SYN.push(["เศร้า","หดหู่","ซึม","เสียใจ","ร้องไห้","sad","sorrow","gloom"],["ยิ้ม","ยิ้มกว้าง","หัวเราะ","grin","smile"],["เตะ","กระทืบ","kick","stomp"],["กระโดด","โดด","พุ่ง","jump","leap","dash"],
    ["บิน","ลอย","fly","float","soar"],["ตาย","เสียชีวิต","จากไป","death","dead","die"],["ช่วย","ช่วยเหลือ","ช่วยชีวิต","help","rescue","save"],["ปกป้อง","คุ้มกัน","ขวาง","protect","guard","shield"],
    ["ระเบิด","ปะทุ","explode","explosion","blast"],["เผชิญหน้า","ประจันหน้า","จ้องหน้า","confront","stare","face-off","glare"],["ว่ายน้ำ","จมน้ำ","swim","drown"],["ดื่ม","เหล้า","เบียร์","drink","sake","beer"],
    ["ลืม","จำไม่ได้","นึกไม่ออก","forget","forgot"],["สัญญา","สาบาน","ปฏิญาณ","promise","vow","swear"],["ฝัน","ความฝัน","dream"],["ย้อนอดีต","อดีต","ความทรงจำ","flashback","memory","past"],["เขิน","อาย","เขินอาย","blush","shy","embarrass"],
    ["ภูมิใจ","เท่ห์","proud","triumph"],["ชนะ","ชัยชนะ","win","victory"],["แพ้","พ่ายแพ้","lose","defeat","beaten"],["จับ","คว้า","รัด","grab","grip","hold"],["ดึง","ลาก","ยืด","pull","drag","stretch"],
    ["คิด","think","กำลังคิด","ครุ่นคิด","นิ่งคิด","คิดอยู่","ใช้ความคิด","ponder","thought"],["นั่ง","พักผ่อน","sit","rest","relax"],["เดิน","ก้าวเดิน","walk","stroll"],["จ้อง","มอง","เหลือบมอง","look","gaze","watch"]);
  SYN.push(["พายเรือ","ล่องเรือ","แล่นเรือ","เรือ","พาย","boat","ship","row","sail","raft"],["ทะเล","มหาสมุทร","คลื่น","sea","ocean","wave"],["ป่า","ต้นไม้","forest","jungle"],
    ["เมือง","หมู่บ้าน","ชาวบ้าน","town","village"],["นอน","หลับ","เตียง","sleep","bed"],["พูด","คุย","บอก","talk","speak","say"],["ร้อง","ตะโกน","scream","shout","yell"],["ร้องเพลง","เพลง","sing","song"],
    ["ซ่อน","แอบ","hide","sneak"],["กอด","hug","embrace"],["วิ่ง","หนี","run","flee","chase"]);
  SYN.push(["สกายเปีย","เกาะบนฟ้า","skypiea","sky island"],["อลาบาสต้า","อลาบาสตา","อาราบาสต้า","alabasta","arabasta"],["เอนิเอสล็อบบี้","เอเนียสล็อบบี้","เอนีส","enies lobby","buster call"],["วอเตอร์เซเว่น","วอเตอร์ 7","water 7","water seven"],["มารีนฟอร์ด","มารีนฟอร์ต","สงครามสูงสุด","marineford","summit war"],["อิมเพลดาวน์","impel down"],["เกาะมนุษย์เงือก","ฟิชแมน","fish-man","fishman","fish man"],["พังค์ฮาซาร์ด","พังก์ฮาซาร์ด","punk hazard"],["เดรสโรซา","dressrosa"],["โฮลเค้ก","ฮอลเค้ก","whole cake"],["วาโนะ","วาโนคุนิ","wano"],["เอ้กเฮด","egghead"],["ธริลเลอร์บาร์ค","thriller bark"],["ชาบอนดี้","ซาโบดี้","sabaody"],["อเมซอนลิลลี่","amazon lily"],["บาราตี้","baratie"],["อาร์ลองปาร์ค","arlong park"],["ล็อกทาวน์","logue town","loguetown"],["ดรัมไอส์แลนด์","เกาะดรัม","drum island"],["ลิตเติ้ลการ์เด้น","little garden"],["วิสกี้พีค","whisky peak"],["จายา","jaya"],["ลองริงลองแลนด์","long ring long land"],["โรแมนซ์ดอว์น","romance dawn"],["ออเรนจ์ทาวน์","orange town"],["ซีรัป","หมู่บ้านซีรัป","syrup village"],["ริเวิร์สเมาน์เทน","reverse mountain"]); /* ชื่อภาค ไทย↔อังกฤษ (ป้าย arc ของ AI เป็นอังกฤษ) */
  SYN.push(["ทหารเรือ","ทหาร","นาวิกโยธิน","marine","marines","navy","naval","soldier"],["เงิน","เงินทอง","ทองคำ","ทอง","เบลลี่","เหรียญ","ขุมทรัพย์","สมบัติ","รวย","money","gold","coin","berry","berries","treasure","cash","rich","wealth"],
    ["หน้าแปลก","หน้าตลก","หน้าเพี้ยน","หน้าเอ๋อ","หน้าบูด","หน้าเหวอ","หน้าเบ้","หน้าทะเล้น","หน้าบึ้ง","funny face","weird face","silly face","goofy","derp","grimace","wacky","comical"],["แปลก","ประหลาด","weird","strange","odd","bizarre"],
    ["โจรสลัด","pirate","pirates"],["ผลปีศาจ","ผลไม้ปีศาจ","devil fruit"],["ค่าหัว","โปสเตอร์ค่าหัว","bounty","wanted"],["แกล้ง","ล้อเลียน","หยอก","tease","prank","mock"],["น้ำลายไหล","น้ำลาย","drool"],["ง่วง","หาว","ง่วงนอน","yawn","sleepy"]); /* v9.06 คำที่ Han พิมพ์บ่อย: ลูฟี่ เงิน / ลูฟี่ ทหารเรือ / ลูฟี่ทำหน้าแปลกๆ */
  var STOP = ["ภาค","ฉาก","ฉากที่","ที่","ซึ่ง","อยู่","กับ","และ","ของ","ใน","ตอน","ตอนที่","แบบ","มี","เป็น","ให้","ไป","มา","คือ","หา","อยาก","ได้","เวลา","เจอ","ครับ","ค่ะ","หน่อย","ด้วย","แล้ว","จะ","ก็","ไหม","มั้ย","อะ","นะ","เมื่อ","กำลัง","แต่","หรือ","กัน","เรื่อง","ภาพ","คลิป","ช่วง","ที","ทำ","ถาม","เห็น","ขอ","อะไร","ยัง"];
  var seg = null; try{ seg = new Intl.Segmenter("th", { granularity:"word" }); }catch(e){}
  /* ปรับข้อความให้เทียบกันได้แม้สะกดต่าง: ตัดวรรณยุกต์/ไม้ยมก · เลขไทย→อารบิก · สอง/สาม/หนึ่ง→2/3/1 · compact = ตัดช่องว่างด้วย (ภาษาไทยไม่เว้นวรรคสม่ำเสมอ) */
  var NZC = {};
  function nzk(s){
    return String(s || "").toLowerCase().replace(/[๐-๙]/g, function(d){ return d.charCodeAt(0) - 0xE50; }).replace(/[\u0e48-\u0e4c\u0e46]/g, "")
      .replace(/สอง/g, "2").replace(/สาม/g, "3").replace(/หนึง/g, "1");
  }
  function nzc(s){ var k = String(s); return NZC[k] || (NZC[k] = nzk(k).replace(/\s+/g, "")); }
  var SKC = {};
  function skel(s){ return SKC[s] || (SKC[s] = s.replace(/[\u0e31\u0e34-\u0e3a\u0e47]/g, "")); }
  function fuzzyHas(h, w){ /* เจอคำเกือบครบ: มีช่วงยาว ≥70% ของคำอยู่ในข้อความ (ทนพิมพ์ตกหล่น/สะกดต่างหนึ่งตัว) */
    var L = w.length; if(L < 4) return false;
    var m = Math.max(3, Math.ceil(L * 0.7));
    for(var i = 0; i + m <= L; i++) if(h.indexOf(w.substr(i, m)) >= 0) return true;
    return false;
  }
  function lev1(a, b){ /* ต่างกันไม่เกิน 1 ตัวอักษร (แทน/เพิ่ม/ลบ) */
    if(a === b) return true; var d = a.length - b.length; if(d > 1 || d < -1) return false;
    if(d < 0){ var t = a; a = b; b = t; } var i = 0; while(i < b.length && a[i] === b[i]) i++;
    return d ? a.slice(i + 1) === b.slice(i) : a.slice(i + 1) === b.slice(i + 1);
  }
  function pk(s){ return s.replace(/[\u0e30\u0e31\u0e4d]/g, "").replace(/ร/g, "ล"); } /* เทียบเสียงหยาบๆ: ร=ล ไม่นับสระอะ/ไม้หันอากาศ (อารอง ≈ อาร์ลอง) */
  var NAMEK = null, SYNK = null;
  function wordsOf(q){ /* คำเต็มที่ผู้ใช้พิมพ์ (ตามช่องว่าง + ตัวตัดคำ) ไว้ตัดสินว่าคำสั้นๆ เช่น ร้อง/ทอง/เรือ เป็นคำเต็มจริงไหม ไม่ใช่เศษของคำยาว (อารอง ≠ อา+ร้อง) */
    var w = {}; String(q).toLowerCase().split(/[\s,]+/).forEach(function(p){ if(!p) return; w[nzk(p)] = 1; if(seg) Array.from(seg.segment(p)).forEach(function(x){ if(x.isWordLike) w[nzk(x.segment)] = 1; }); }); return w;
  }
  function terms(q){ /* คืนกลุ่มคำ [[คำที่ความหมายเดียวกัน...]] แต่ละกลุ่ม = 1 เงื่อนไขที่ต้องตรง · เงื่อนไขคำธรรมดามี .chunk = ก้อนที่พิมพ์ติดกัน (ใช้กู้เมื่อตัวตัดคำต่างจากข้อความ)
     ลำดับ: ชื่อตัวละคร (ตรง) → ชื่อสะกดเพี้ยน 1 ตัว → กลุ่มคำพ้อง (คำยาวก่อน ทหารเรือ ชนะ เรือ) · คำสั้น ≤3 ตัว (ทอง/ร้อง/เรือ) ต้องเป็นคำเต็ม ไม่ใช่เศษกลางคำ */
    var out = [], rest = nzk(q).split(nzk("เรื่อง")).join(" "), words = wordsOf(q); /* v8.83 nzk ตัดวรรณยุกต์ → เรื่อง=เรือง ซึ่งมี "เรือ" (กลุ่มคำพ้องความหมายของเรือ) ทำให้ทุกคำถามที่มี "เรื่อง" ค้นหาฉากเรือ/พายเรือ */
    rest = rest.replace(/(?:ครุน|นิง)คิด/g, " think ").replace(/(กำลัง|ลอง|แอบ|หยุด|เริม)\s*คิด/g, "$1 think "); /* "คิด" = ชื่อ Kid แต่ใน กำลังคิด/ครุ่นคิด/นิ่งคิด เป็นคำกริยา (think) — ไม่งั้นชื่อตัวละครกินไปก่อนกลุ่มคำพ้อง ค้น "ลูฟี่กำลังคิด" ได้ luffy+kid */
    function has(n, lim){ var k = nzk(n); if(!k || rest.indexOf(k) < 0) return 0; return k.length > lim || !/[฀-๿]/.test(k) || words[k] ? k.length : 0; }
    function eat(v){ out.push(v); v.forEach(function(n){ rest = rest.split(nzk(n)).join(" "); }); }
    NAMES.forEach(function(v){ if(v.some(function(n){ return has(n, 2); })) eat(v); });
    if(!NAMEK){ NAMEK = []; NAMES.forEach(function(v){ v.forEach(function(n){ var k = nzc(n); if(k.length >= 4) NAMEK.push([k, pk(k), v]); }); }); SYNK = {}; SYN.forEach(function(v){ v.forEach(function(n){ SYNK[nzc(n)] = 1; }); }); }
    rest.split(/[\s,]+/).forEach(function(p){ /* ชื่อสะกดเพี้ยนตัวเดียว (อารอง→อาร์ลอง) ทั้งคำเท่านั้น */
      var k = nzc(p); if(k.length < 4 || SYNK[k] || STOP.indexOf(k) >= 0) return; var kp = pk(k);
      var m = NAMEK.find(function(x){ return out.indexOf(x[2]) < 0 && x[0] !== k && lev1(kp, x[1]); });
      if(m){ out.push(m[2]); rest = rest.split(p).join(" "); }
    });
    SYN.map(function(v){ return { v:v, len:Math.max.apply(null, v.map(function(n){ return has(n, 3); })) }; }).filter(function(x){ return x.len; }).sort(function(a, b){ return b.len - a.len; })
      .forEach(function(x){ if(x.v.some(function(n){ return has(n, 3); }) && out.indexOf(x.v) < 0) eat(x.v); });
    rest.split(/[\s,]+/).filter(Boolean).forEach(function(p){
      if(/[฀-๿]/.test(p) && seg){
        var ws = Array.from(seg.segment(p)).filter(function(x){ return x.isWordLike && x.segment.length >= 2; }).map(function(x){ return x.segment; }).filter(function(w){ return STOP.indexOf(w) < 0; });
        var chunk = ws.join("");
        (ws.length || STOP.indexOf(p) >= 0 ? ws : [p]).forEach(function(w){ var g = [w]; g.chunk = chunk; out.push(g); });
      } else if(p.length >= 2 && STOP.indexOf(p) < 0) out.push([p]);
    });
    return out;
  }
  /* เงื่อนไขหนึ่งตรงกับข้อความระดับไหน: คืน index ในอาเรย์ hay (0 ตัวละคร · 1 แท็ก · 2 สรุป) หรือ -1 · hn = hayN() */
  function matchIdx(v, hn){
    if(v[0] === "คิด" && v.indexOf("think") >= 0) v = v.slice(1); /* คงชื่อกลุ่มภาษาไทย แต่ไม่ใช้คำเปล่า ๆ ที่ตรงกับชื่อ Kid */
    var k, i;
    for(k = 0; k < hn.length; k++) for(i = 0; i < v.length; i++) if(hn[k].indexOf(nzc(v[i])) >= 0) return k;
    if(v.chunk && v.chunk.length >= 4){ /* ตัวตัดคำอาจตัดผิด (ชู|ส|อง) → ลองทั้งก้อนที่พิมพ์ติดกัน */
      for(k = 0; k < hn.length; k++) if(fuzzyHas(hn[k], v.chunk)) return k;
    }
    var w = v[0]; /* พิมพ์ตกสระ (ศตรู ↔ ศัตรู): เทียบโครงพยัญชนะ ไม่นับสระบน/ล่าง */
    if(w.length >= 3){ var sk = skel(w); if(sk.length >= 3) for(k = 0; k < hn.length; k++) if(skel(hn[k]).indexOf(sk) >= 0) return k; }
    return -1;
  }
  function speechOf(c, sc){ /* บทพูด+ชื่อคนพูด (ไทย/อังกฤษ)+สีหน้าท่าทางของฉากนี้ (footage-speech.js เก็บที่ c.speech) · เวลาเผื่อขอบ 0.3 วิ เพราะเวลาจากเสียงกับเวลาฉากคลาดได้ */
    var sp = c && c.speech; if(!sp || !((sp.segs && sp.segs.length) || sp.looks)) return "";
    var t = (sp.segs || []).filter(function(g){ return g.e >= sc.s - 0.3 && g.s <= sc.e + 0.3; }).map(function(g){
      var th = String(g.who || "").split(/\s*,\s*/).map(function(w){ var low = w.toLowerCase(), nx = low ? NAMEX.find(function(x){ return x.en.test(low); }) : null; return nx ? nx.ths.join(" ") : ""; }).join(" "); /* พูดพร้อมกันหลายคน: ชื่อคั่น , */
      return (g.who ? g.who + " " + th + " " : "") + g.t; }).join(" ");
    var lk = sp.looks && sp.looks[c.scenes.indexOf(sc)]; return lk ? t + " " + lk : t;
  }
  function speechLines(c, sc){ /* v8.61 บทพูดของฉาก (แยกเป็นบรรทัด ไว้โชว์ในการ์ด/รูปใหญ่) + คำบรรยายฉาก · lines[].i = ลำดับใน c.speech.segs (ไว้แก้ชื่อคนพูด) */
    var sp = c && c.speech, r = { lines:[], look:"" }; if(!sp) return r;
    (sp.segs || []).forEach(function(g, i){ if(g.e >= sc.s - 0.3 && g.s <= sc.e + 0.3) r.lines.push({ i:i, s:g.s, who:g.who || "", t:g.t, sure:g.sure !== false }); });
    r.look = sp.looks && sp.looks[c.scenes.indexOf(sc)] || ""; return r;
  }
  function editWho(c, i, done, t){ /* t = เวลาเริ่มบรรทัดตอนวาด · บทพูดถูกทำใหม่ระหว่างนั้น (ลำดับเปลี่ยน) = หาบรรทัดจากเวลาแทน ไม่แก้ผิดบรรทัด */
    var sg = c.speech && c.speech.segs || []; if(t != null && !isNaN(t) && !(sg[i] && Math.abs(sg[i].s - t) < 0.05)) i = sg.findIndex(function(g){ return Math.abs(g.s - t) < 0.05; }); if(!sg[i]) return; /* v8.61 แตะชื่อคนพูดเพื่อแก้ · ตัวหลักเลือกจากรายการ ตัวประกอบพิมพ์บทบาทเอง · เลือก "ทั้งคลิป" = เปลี่ยนทุกบรรทัดที่ใช้ชื่อเดิม · ล็อก (fixed) ไม่ให้ทำเสียงซ้ำทับ */
    var segs = c.speech.segs, seg = segs[i], old = seg.who, all = false;
    FT.pick.open({ title:"ใครเป็นคนพูด", placeholder:"ตัวหลักพิมพ์ชื่อ หรือพิมพ์บทบาท เช่น พ่อค้า ลุง", icon:"user",
      barFn:function(){ return old ? [{ k:"all", label:"เปลี่ยนทุกบรรทัดของ \"" + old + "\" ในคลิปนี้", on:all }] : []; }, onBar:function(){ all = !all; },
      items:function(q){ var raw = $("pkQ").value.trim(), l = NAMEX.filter(function(n){ return !q || (n.key + " " + n.th + " " + n.ths.join(" ")).toLowerCase().indexOf(q) >= 0; }).map(function(n){ return { k:"c:" + n.key, name:enName(n.key), sub:n.th }; });
        if(raw) l.push({ k:"t:" + raw, name:"ใช้ \"" + raw + "\"", desc:"พิมพ์เอง เช่น พ่อค้า ลุง ป้า ทหารเรือ", icon:"user" });
        if(!q) l.push({ k:"x:", name:"ไม่ทราบ (ล้างชื่อ)" }); return l; }, /* ชื่อที่พิมพ์เอง อยู่ท้ายรายการ (ตัวหลักที่ตรงมาก่อน) */
      onPick:function(k){ var kind = k.slice(0, 1), v = k.slice(2), name = kind === "c" ? enName(v) : kind === "t" ? v : "";
        (all && old ? segs.filter(function(g){ return g.who === old; }) : [seg]).forEach(function(g){ g.who = name; g.sure = true; g.fixed = true; });
        FT.store.put(c).then(function(){ syncSpeakers(c); if(done) done(); }); } });
  }
  function hay(c, sc){
    var a = sc.ai || {};
    return [ (a.characters || []).concat(a.characters_th || []).join(" "),
             (a.tags_en || []).concat(a.tags_th || [], [a.action, a.emotion, a.mood], a.objects || []).join(" "),
             [a.summary_th, a.location, a.arc, c && c.arcFixed ? c.arc : "", a.event, a.text, speechOf(c, sc)].concat((a.fr || []).map(function(f){ return f.d; })).join(" ") ].map(nzc); /* mood/arc/event มีเฉพาะดัชนีรุ่นละเอียด */ /* ระดับฉากเท่านั้น: ไม่รวมสรุปทั้งคลิป (ไม่งั้นทุกฉากในคลิปที่มีลูฟี่ตรงหมด) และไม่รวมชื่ออัลบั้ม */
  }
  /* "ลูฟี่ตกใจ" ต้องหมายถึงลูฟี่เป็นคนตกใจ ไม่ใช่แค่มีลูฟี่อยู่ในฉากแล้วคนอื่นตกใจ → ดูว่าชื่อตัวละครตามด้วยคำอารมณ์ติดกันในสรุปของฉาก (ไม่เกิน NEAR ตัวอักษร) */
  var NEAR = 24;
  function near(sum, nameGrp, emoGrp){
    if(emoGrp[0] === "คิด" && emoGrp.indexOf("think") >= 0) emoGrp = emoGrp.slice(1);
    return nameGrp.some(function(n){
      for(var i = sum.indexOf(n); i >= 0; i = sum.indexOf(n, i + 1)){
        var w = sum.slice(i + n.length, i + n.length + NEAR);
        if(emoGrp.some(function(e){ return w.indexOf(e) >= 0; })) return true;
      }
      return false;
    });
  }
  /* ---------- อัลบั้มอัตโนมัติ: ชิปตัวละครสร้างจากป้ายของแต่ละฉากจริงๆ (ฉากเดียวอยู่ได้หลายชิป ไม่ย้ายไฟล์) ----------
     ชื่อใน NAMES รวมสะกดต่างให้เป็นคนเดียวกัน · ตัวละครอื่นที่ AI เห็น ≥ MINSC ฉากได้ชิปเอง · เลือกหลายชิป = ต้องมีทุกคน · ชิปจำนวนคน = เดี่ยว/คู่/กลุ่ม/หมู่ */
  var NAMEX = NAMES.map(function(g){ var en = g.filter(function(n){ return /^[a-z ]+$/.test(n); }); /* ชื่ออังกฤษทุกแบบในกลุ่ม · ที่เหลือเป็นชื่อไทย */
    return { key:g[0], th:g[1], en:new RegExp("(^|[^a-z])(" + en.join("|") + ")([^a-z]|$)"), ths:g.filter(function(n){ return !/^[a-z ]+$/.test(n); }) }; });
  var MINSC = 3, SKIPN = /^(unknown|none|n\/a|na|-|unnamed)$/;
  var chipCache = new WeakMap(), labelOf = {}, sel = [], only = false, sizeSel = "";
  NAMEX.forEach(function(n){ labelOf[n.key] = n.th; });
  /* v8.62 คนพูดช่วยบอกตัวละครของฉาก: ชื่อตัวหลักในบทพูดที่ AI แน่ใจ (sure) ของฉากนั้น เติมเข้ารายการตัวละคร (ไม่เก็บลงฐาน คำนวณใหม่ทุก ft:lib) · ฉากที่ Han แก้ตัวละครเอง (ai.fixed) ไม่เติม · ผู้บรรยาย/ตัวประกอบที่ไม่อยู่ในรายชื่อ ไม่นับ */
  var spkMap = new WeakMap();
  function syncSpeakers(c){
    (c.scenes || []).forEach(function(sc){ var ks = [];
      if(c.speech && !(sc.ai && sc.ai.fixed)) speechLines(c, sc).lines.forEach(function(l){ if(!l.sure || !l.who) return;
        l.who.split(/\s*,\s*/).forEach(function(w){ var low = w.toLowerCase(), nx = NAMEX.find(function(x){ return x.en.test(low) || x.ths.indexOf(w.trim()) >= 0; }); /* ชื่อไทยต้องตรงทั้งคำ (เดิม "ลุงปลอมตัว" มีคำว่า "ลอ" กลายเป็น Law) */ if(nx && ks.indexOf(nx.key) < 0) ks.push(nx.key); }); });
      if(ks.length) spkMap.set(sc, ks); else spkMap.delete(sc); chipCache.delete(sc); });
  }
  function syncAllSpeakers(){ U.lib().forEach(function(c){ if(c.speech) syncSpeakers(c); }); }
  function sceneChars(sc){ /* คืนรายการ key ตัวละครในฉากนี้ (จากป้าย AI) */
    var r = chipCache.get(sc); if(r) return r;
    var a = sc.ai || {}, en = a.characters || [], th = a.characters_th || []; r = [];
    var add = function(k, lab){ if(k && r.indexOf(k) < 0){ r.push(k); if(!labelOf[k] && lab) labelOf[k] = lab; } };
    en.forEach(function(raw, i){
      var low = String(raw).toLowerCase().replace(/\s+/g, " ").trim(); if(!low || SKIPN.test(low)) return;
      var n = NAMEX.find(function(x){ return x.en.test(low); }); add(n ? n.key : low, th.length === en.length ? th[i] : raw);
    });
    var jt = th.join(" | "); NAMEX.forEach(function(n){ if(r.indexOf(n.key) < 0 && n.ths.some(function(t){ return jt.indexOf(t) >= 0; })) add(n.key); }); /* ป้ายอังกฤษไม่มี/สะกดต่าง → ดูชื่อไทย */
    var sk = spkMap.get(sc); if(sk && !a.fixed) sk.forEach(function(k){ add(k); }); /* เสียงช่วยบอกตัวละคร */
    chipCache.set(sc, r); return r;
  }
  function sizeOf(n){ return n >= 5 ? "5" : n >= 3 ? "3" : String(n); }
  /* ---------- ภาค (arc) ---------- */
  var UNSURE = "ยังไม่แน่ใจ";
  var ARCS = ["Romance Dawn", "Orange Town", "Syrup Village", "Baratie", "Arlong Park", "Loguetown", "Reverse Mountain", "Whisky Peak", "Little Garden", "Drum Island", "Alabasta", "Jaya", "Skypiea", "Long Ring Long Land", "Water 7", "Enies Lobby", "Thriller Bark", "Sabaody Archipelago", "Amazon Lily", "Impel Down", "Marineford", "Return to Sabaody", "Fish-Man Island", "Punk Hazard", "Dressrosa", "Zou", "Whole Cake Island", "Wano Country", "Egghead", "Movies", "TV Specials", "Filler"]; /* สามอันท้าย = ภาคพิเศษนอกเนื้อเรื่องหลัก (มูฟวี่/สเปเชียล/ฉากที่อนิเมะเติมเอง) */
  ARCS = ARCS.concat(FT.classification.titles);
  function arcRank(n){ if(n === UNSURE) return 1000; var i = ARCS.indexOf(n); return i < 0 ? 500 : i; }
  function arcOf(c){ /* One shared conservative result for browsing, search and actual file moves. */
    return FT.classification.resolve(c, { speech:speechArc });
  }

  /* ภาคจากเสียง (v8.59) · c.speech.arc = AI ที่ดู+ฟังตอบมาเอง (เลือกจาก ARCS) · ไม่มี = นับชื่อสถานที่ของภาคที่ถูกเอ่ยในบทพูด (ฟรี ไม่เรียก AI)
     เอ่ยหลายภาคปนกัน = ไม่ใช้ (เช่น คุยถึงอลาบาสต้าตอนอยู่ดรัม) · ชื่อตัวละครไม่นับ เพราะโผล่ข้ามภาค */
  var SP_ARC = [[/อ[ลร]าบาส[ตด]้?า|alabasta|arabasta/, "Alabasta"], [/วอเตอร์ ?(เซเว่น|เซเวน|7)|water ?(7|seven)/, "Water 7"], [/เอนิเอส|เอเนียส|enies ?lobby|บัสเตอร์คอล|buster call/, "Enies Lobby"],
    [/สกาย[เพป]ีย|เกาะลอยฟ้า|skypiea/, "Skypiea"], [/[ทธ]ริลเลอร์ ?บาร์?ค|thriller ?bark/, "Thriller Bark"], [/[ชซ]าบ[อโ]?[นด]ดี้|ซาบาโอดี้|sabaody/, "Sabaody Archipelago"], [/อเมซอน ?ลิล|amazon ?lily/, "Amazon Lily"],
    [/อิมเพล ?ดาวน์|impel ?down/, "Impel Down"], [/มารีน ?ฟอร์ด|marine ?ford/, "Marineford"], [/เกาะมนุษย์เงือก|ฟิชแมน|fish.?man island/, "Fish-Man Island"], [/พั[งง]ค์ ?ฮา[ซส]าร์ด|punk hazard/, "Punk Hazard"],
    [/เดรส ?โร[ซส]่?า|dressrosa/, "Dressrosa"], [/โฮล ?เค้ก|whole cake|โทตแลนด์|totto land/, "Whole Cake Island"], [/วาโนะ|โอนิงะชิมะ|wano|onigashima/, "Wano Country"], [/เอ[้็]?กเฮด|egg ?head/, "Egghead"],
    [/เกาะดรัม|อาณาจักรดรัม|drum (island|kingdom)/, "Drum Island"], [/(อาร์?ลอง|อารอน) ?ปาร์ค|arlong park|โคโคยาชิ|cocoyasi/, "Arlong Park"], [/บาราติเอ|baratie/, "Baratie"], [/ล็อก ?ทาวน์|โล๊?ก ?ทาวน์|loguetown/, "Loguetown"],
    [/ลิตเติ้ล ?การ์เด้น|little garden/, "Little Garden"], [/วิสกี้ ?พีค|whisk?e?y ?peak/, "Whisky Peak"], [/จาย่า|jaya|โมค ?ทาวน์|mock town/, "Jaya"], [/ลองริงลองแลนด์|long ring long land|เดวี่ ?แบ็ค|davy back/, "Long Ring Long Land"], [/ไซรัป|syrup village/, "Syrup Village"]];
  var spArcCache = new WeakMap();
  function speechArc(c){
    var sp = c.speech; if(!sp) return null; var hit = spArcCache.get(sp); if(hit !== undefined) return hit;
    var r = null;
    if(sp.arc && ARCS.indexOf(sp.arc) >= 0) r = { arc:sp.arc, ai:true, n:1 };
    else {
      var txt = ((sp.segs || []).map(function(g){ return g.t; }).join(" ") + " " + (sp.sum || "")).toLowerCase(), cnt = {};
      SP_ARC.forEach(function(x){ var m = txt.match(new RegExp(x[0].source, "g")); if(m) cnt[x[1]] = (cnt[x[1]] || 0) + m.length; });
      var ks = Object.keys(cnt); if(ks.length === 1) r = { arc:ks[0], ai:false, n:cnt[ks[0]] };
    }
    spArcCache.set(sp, r); return r;
  }
  /* ---------- หมวดฉาก (v8.49): เรือ/ทะเล/ท้องฟ้า/ป่า/หิมะ-ภูเขา/เมือง/ภายใน/เอฟเฟกต์/ข้อความ · จัดจากคำที่ AI เขียนไว้แล้ว (location, tags, คำอธิบาย) ด้วยกฎคำในเครื่อง ฟรี ไม่เรียก AI
     ฉากหนึ่งอยู่ได้หลายหมวด · จับไม่ได้เลย = "other" (อื่นๆ) · ไม่ได้บอกว่า "ไม่มีตัวละคร" — อันนั้นเป็นสวิตช์แยก (catNoChar) */
  var CATS = [["merry", "เรือเมอร์รี่", /going merry|\bmerry\b|เมอร์รี/], ["sunny", "เรือซันนี่", /thousand sunny|\bsunny\b|ซันนี่/],
    ["ship", "เรืออื่น ๆ", /\bships?\b|\bboat|warship|galleon|vessel|เรือ/], ["sea", "ทะเล", /\bsea\b|ocean|wave|seawater|ทะเล|มหาสมุทร|(?<!กระแทก)คลื่น|ผิวน้ำ/],
    ["sky", "ท้องฟ้า", /\bsky\b|cloud|sunset|sunrise|moon|stars?\b|ท้องฟ้า|เมฆ|พระอาทิตย์|พระจันทร์|ดวงดาว|ยามเย็น|รุ่งอรุณ/],
    ["nature", "ป่า / ธรรมชาติ", /forest|jungle|\btrees?\b|grass|field|meadow|garden|river|lake|waterfall|ป่า|ต้นไม้|หญ้า|ทุ่ง|สวน|แม่น้ำ|ทะเลสาบ|น้ำตก|ธรรมชาติ/],
    ["snow", "หิมะ / ภูเขา / ทะเลทราย", /snow|\bice\b|blizzard|mountain|cliff|desert|volcano|canyon|หิมะ|น้ำแข็ง|ภูเขา|หน้าผา|ทะเลทราย|ทราย|ภูเขาไฟ|หุบเขา/],
    ["town", "เมือง / อาคาร", /\bcity\b|\btown\b|village|building|castle|\bport\b|harbou?r|street|ruins|tower|bridge|palace|fortress|เมือง|หมู่บ้าน|อาคาร|ปราสาท|ท่าเรือ|ถนน|ซากปรัก|หอคอย|สะพาน|วังหลวง|ป้อม|ตึก/],
    ["inside", "ภายใน / ห้อง", /\broom\b|hall|corridor|hallway|interior|\bcell\b|kitchen|stairs|dungeon|ห้อง|ทางเดิน|ภายใน|โถง|บันได|ครัว|ห้องขัง|คุกใต้ดิน/],
    ["fx", "ระเบิด / เอฟเฟกต์", /explosion|blast|smoke|flame|energy|beam|shockwave|dust|impact|ระเบิด|เปลวไฟ|ควัน|ฝุ่น|แสงวาบ|พลังงาน|คลื่นกระแทก|เอฟเฟกต์/],
    ["text", "ข้อความ / หน้าจอ", /to be continued|title card|logo|credits|caption|ข้อความ|ตัวอักษร|โลโก้|เครดิต|ชื่อตอน|หน้าจอแสดง/]];
  var catNames = { other:"อื่น ๆ (จัดหมวดไม่ได้)" }; CATS.forEach(function(r){ catNames[r[0]] = r[1]; });
  var catCache = new WeakMap();
  function catsOf(sc){
    var a = sc && sc.ai; if(!a) return ["other"]; var hit = catCache.get(a); if(hit) return hit;
    var t = [a.location, (a.tags_en || []).join(" "), (a.tags_th || []).join(" "), a.summary_th, (a.objects || []).join(" "), a.event, a.action, a.text].join(" ").toLowerCase(), out = [];
    CATS.forEach(function(r){ if(r[2].test(t)) out.push(r[0]); });
    if(out.indexOf("ship") >= 0 && (out.indexOf("merry") >= 0 || out.indexOf("sunny") >= 0)) out.splice(out.indexOf("ship"), 1); /* เรือที่รู้ชื่อแล้วไม่ซ้ำใน "เรืออื่น ๆ" */
    if(!out.length) out.push("other"); catCache.set(a, out); return out;
  }
  var arcSel = [], albumSel = [], catSel = [], catNoChar = false; /* arcSel = ภาคที่เลือกกรอง (หลายภาค = ภาคไหนก็ได้) · catSel = หมวดฉาก (หลายหมวด = หมวดไหนก็ได้) */
  function albumsOf(c){ return window.MWLocal && MWLocal.albumNamesOf ? MWLocal.albumNamesOf(c) : []; }
  function passAlbum(c){ return !albumSel.length || albumsOf(c).some(function(n){ return albumSel.indexOf(n) >= 0; }); }
  function passSc(sc, c, skipAlbum){ /* ฉากนี้ผ่านตัวกรองชิปที่เลือกไหม · ภาคใช้ภาคของทั้งคลิป (ที่ผู้ใช้ตั้งเองชนะ) */
    if(!skipAlbum && !passAlbum(c)) return false;
    if(arcSel.length){ var r = arcOf(c); if(arcSel.indexOf(r.sure ? r.arc : UNSURE) < 0) return false; }
    if(catSel.length){ var cc = catsOf(sc); if(!catSel.some(function(k){ return cc.indexOf(k) >= 0; })) return false; }
    var cs = sceneChars(sc); if(catNoChar && cs.length) return false;
    if(sel.length && !sel.every(function(k){ return k === "?" ? !cs.length : cs.indexOf(k) >= 0; })) return false;
    if(only && sel.length && sel.indexOf("?") < 0 && cs.length !== sel.length) return false;
    return !sizeSel || (cs.length && sizeOf(cs.length) === sizeSel);
  }
  function filtering(){ return sel.length > 0 || !!sizeSel || arcSel.length > 0 || albumSel.length > 0 || catSel.length > 0 || catNoChar; }
  var dat = null; /* ข้อมูลล่าสุดของตัวกรอง (renderChips คำนวณใหม่ทุกครั้งที่ค้นหา · ชีตอ่านจากนี่) */
  function enName(k){ return /^[\x20-\x7e]+$/.test(k) ? k.replace(/(^| )\w/g, function(m){ return m.toUpperCase(); }) : (labelOf[k] || k); } /* ชื่อ canon อังกฤษ */
  var SIZES = [["", "ทุกจำนวนคน"], ["1", "เดี่ยว"], ["2", "คู่"], ["3", "กลุ่ม 3-4"], ["5", "หมู่ 5+"]];
  function renderChips(){
    var cnt = {}, none = 0, total = 0, sz = { "1":0, "2":0, "3":0, "5":0 }, ac = {};
    U.lib().forEach(function(c){ if(c.status !== "done" || c.hide) return; var ar = arcOf(c), ak = ar.sure ? ar.arc : UNSURE; ac[ak] = (ac[ak] || 0) + 1;
      c.scenes.forEach(function(sc){ total++; var cs = sceneChars(sc); if(!cs.length) none++; else sz[sizeOf(cs.length)]++; cs.forEach(function(k){ cnt[k] = (cnt[k] || 0) + 1; }); }); });
    if(!total){ $("chips").innerHTML = ""; $("onlyRow").hidden = true; return; }
    var ks = Object.keys(cnt).filter(function(k){ return cnt[k] >= MINSC || labelOf[k] && NAMEX.some(function(n){ return n.key === k; }) || sel.indexOf(k) >= 0; }).sort(function(x, y){ return enName(x).localeCompare(enName(y)); });
    dat = { ks:ks, cnt:cnt, none:none, sz:sz, ac:ac };
    var btn = function(w, icon, lab, on){ return '<button class="chip fbtn' + (on ? " on" : "") + '" data-open="' + w + '">' + MWIcon(icon) + "<span>" + esc(lab) + "</span></button>"; };
    $("chips").innerHTML = btn("c", "user", !sel.length ? "ตัวละคร" : sel.map(function(k){ return k === "?" ? "ไม่ระบุตัวละคร" : enName(k); }).join(", "), sel.length)
      + (albumSel.length || (window.MWLocal && MWLocal.native() && MWLocal.list().length) ? btn("a", "folder", !albumSel.length ? "อัลบั้ม" : albumSel.length === 1 ? albumSel[0] : "อัลบั้ม " + albumSel.length, albumSel.length) : "")
      + btn("r", "folder", !arcSel.length ? "ภาค" : arcSel.join(", "), arcSel.length)
      + btn("z", "sliders", sizeSel ? SIZES.find(function(x){ return x[0] === sizeSel; })[1] : "จำนวนคน", sizeSel)
      + btn("t", "cloud", catSel.length ? catSel.map(function(k){ return catNames[k]; }).join(", ") : catNoChar ? "ฉากไม่มีตัวละคร" : "ฉาก", catSel.length || catNoChar)
      + (filtering() ? '<button class="chip" data-clr="1">ล้างทั้งหมด</button>' : "");
    $("onlyRow").hidden = !sel.length || sel.indexOf("?") >= 0; $("onlySel").checked = only;
  }
  function matchCount(){ /* จำนวนฉากที่ผ่านตัวกรองอัลบั้ม/ตัวละคร/จำนวนคนตอนนี้ (ยังไม่นับคำค้นในช่องค้นหา) */
    var n = 0; U.lib().forEach(function(c){ if(c.status !== "done" || c.hide) return; c.scenes.forEach(function(sc){ if(passSc(sc, c)) n++; }); }); return n;
  }
  function ctxCounts(skipArc, skipCat){ /* นับฉากตามที่เลือกอยู่ตอนนี้ (ชีตตัวละครนับในภาคที่เลือก · ชีตภาคนับเฉพาะตัวละครที่เลือก · ชีตหมวดฉากไม่นับหมวดที่เลือกเอง) → { chars:{key:n}, arcs:{arc:n}, cats:{cat:n}, all:n } */
    var chars = {}, arcs = {}, cats = {}, all = 0;
    U.lib().forEach(function(c){ if(c.status !== "done" || c.hide) return; var ar = arcOf(c), ak = ar.sure ? ar.arc : UNSURE;
      if(!passAlbum(c)) return;
      if(!skipArc && arcSel.length && arcSel.indexOf(ak) < 0) return;
      c.scenes.forEach(function(sc){ var cs = sceneChars(sc), cc = catsOf(sc);
        if(sel.length && !sel.every(function(k){ return k === "?" ? !cs.length : cs.indexOf(k) >= 0; })) return;
        if(sizeSel && !(cs.length && sizeOf(cs.length) === sizeSel)) return;
        if(catNoChar && cs.length) return;
        if(!skipCat && catSel.length && !catSel.some(function(k){ return cc.indexOf(k) >= 0; })) return;
        all++; arcs[ak] = (arcs[ak] || 0) + 1; cs.forEach(function(k){ chars[k] = (chars[k] || 0) + 1; }); cc.forEach(function(k){ cats[k] = (cats[k] || 0) + 1; }); }); });
    return { chars:chars, arcs:arcs, cats:cats, all:all };
  }
  function pickChars(){ /* เลือกหลายคนได้ = ฉากต้องมีทุกคนที่เลือก · "ไม่ระบุตัวละคร" เลือกร่วมกับตัวอื่นไม่ได้ */
    FT.pick.open({ title:"เลือกตัวละคร", placeholder:"พิมพ์ชื่อเพื่อหา เช่น Zoro หรือ โซโร", icon:"user", multi:true, count:matchCount,
      items:function(q){ var cx = ctxCounts(false), n = function(k){ return cx.chars[k] || 0; };
        var rows = dat.ks.filter(function(k){ var nx = NAMEX.find(function(x){ return x.key === k; }); return !q || (enName(k) + " " + k + " " + (labelOf[k] || "") + " " + (nx ? nx.ths.join(" ") : "")).toLowerCase().indexOf(q) >= 0; })
          .map(function(k){ var on = sel.indexOf(k) >= 0, c = on ? cx.all : n(k); return { k:k, name:enName(k), sub:c + " ฉาก", on:on, dim:!on && !c, n:c }; });
        rows = rows.filter(function(r){ return r.on || r.n || dat.cnt[r.k] >= MINSC; }); /* เรียงมากไปน้อยตามที่เลือกอยู่ · 0 ฉากอยู่ล่างสุดสีจาง */
        rows.sort(function(a, b){ return b.n - a.n || enName(a.k).localeCompare(enName(b.k)); });
        if(dat.none && (!q || "ไม่ระบุตัวละคร unknown".indexOf(q) >= 0)) rows.push({ k:"?", name:"ไม่ระบุตัวละคร", sub:dat.none + " ฉาก", on:sel.indexOf("?") >= 0 }); /* ล่างสุด */
        return rows; },
      onPick:function(k){ var i = sel.indexOf(k);
        if(k === "?") sel = i >= 0 ? [] : ["?"]; else { sel = sel.filter(function(x){ return x !== "?"; }); if(i >= 0) sel.splice(i, 1); else sel.push(k); }
        chipMax = 40; search(); },
      onClear:function(){ sel = []; chipMax = 40; search(); } });
  }
  function pickAlbums(){
    var counts = new Map(), eligible = 0;
    U.lib().forEach(function(c){
      if(c.status !== "done" || c.hide) return;
      var names = albumsOf(c); if(!names.length) return;
      var n = c.scenes.filter(function(sc){ return passSc(sc, c, true); }).length;
      eligible += n;
      if(n) names.forEach(function(name){ counts.set(name, (counts.get(name) || 0) + n); });
    });
    FT.pick.open({ title:"เลือกอัลบั้มในมือถือ", placeholder:"พิมพ์ชื่ออัลบั้ม", icon:"folder", multi:true, count:function(){ return albumSel.length ? matchCount() : eligible; },
      items:function(q){
        var names = new Set(Array.from(counts.keys()).concat(albumSel));
        return Array.from(names).filter(function(name){ return name.toLowerCase().indexOf(q) >= 0; }).map(function(name){
          var n = counts.get(name) || 0; return { k:name, name:name, sub:n + " ฉาก", on:albumSel.indexOf(name) >= 0, n:n };
        }).sort(function(a, b){ return b.n - a.n || a.name.localeCompare(b.name, "th"); });
      },
      onPick:function(name){ var i = albumSel.indexOf(name); if(i >= 0) albumSel.splice(i, 1); else albumSel.push(name); chipMax = 40; search(); },
      onClear:function(){ albumSel = []; chipMax = 40; search(); } });
  }
  function albumAskScope(){
    if(!albumSel.length) return null;
    var allowed = new Set();
    function sceneKey(c, sc){ return c.id + "|" + sc.s + "|" + sc.e; }
    U.lib().forEach(function(c){ if(c.status === "done" && !c.hide && passAlbum(c)) c.scenes.forEach(function(sc){ if(passSc(sc, c, true)) allowed.add(sceneKey(c, sc)); }); });
    return function(c, sc){ return allowed.has(sceneKey(c, sc)); };
  }
  function pickArcs(){ /* เลือกภาคได้หลายภาค · รวมกับตัวละครได้ (ลูฟี่ + Skypiea) · "ยังไม่แน่ใจ" = คลิปที่ AI ยังบอกภาคไม่ได้ */
    var PK = "mw_arcpick_v1", pv = MWStore.get(PK, null) || {}, byOrder = pv.sort === "order", hide0 = !!pv.hide0; /* จำตัวเลือกเรียง/ซ่อน 0 ไว้ใช้รอบหน้า */
    function savePv(){ MWStore.set(PK, { sort:byOrder ? "order" : "n", hide0:hide0 }); }
    FT.pick.open({ title:"เลือกภาค", placeholder:"พิมพ์ชื่อภาค เช่น Skypiea", icon:"folder", multi:true, count:matchCount,
      barFn:function(){ return [{ k:"n", label:"ตามจำนวนฉาก", on:!byOrder }, { k:"order", label:"ตามเนื้อเรื่อง", on:byOrder }, { k:"hide0", label:"ซ่อน 0 ฉาก", on:hide0 }]; },
      onBar:function(k){ if(k === "hide0") hide0 = !hide0; else byOrder = k === "order"; savePv(); },
      items:function(q){ var cx = ctxCounts(true), ks = ARCS.concat(Object.keys(dat.ac), arcSel).filter(function(k, i, a){ return a.indexOf(k) === i; }); /* ทุกภาคในรายชื่อ รวมภาคพิเศษ (แม้ยังไม่มีคลิป) */
        return ks.filter(function(k){ return !q || k.toLowerCase().indexOf(q) >= 0; }).map(function(k){ var on = arcSel.indexOf(k) >= 0, c = cx.arcs[k] || 0; return { k:k, name:k, sub:c + " ฉาก", on:on, dim:!on && !c, n:c }; })
          .filter(function(r){ return r.on || r.n || !hide0; })
          .sort(function(a, b){ return byOrder ? arcRank(a.k) - arcRank(b.k) || a.k.localeCompare(b.k) : b.n - a.n || arcRank(a.k) - arcRank(b.k) || a.k.localeCompare(b.k); }); }, /* ภาคที่ไม่มีฉากตามที่เลือกอยู่ (0) สีจาง · ซ่อนได้ด้วยปุ่ม */
      onPick:function(k){ var i = arcSel.indexOf(k); if(i >= 0) arcSel.splice(i, 1); else arcSel.push(k); chipMax = 40; search(); },
      onClear:function(){ arcSel = []; chipMax = 40; search(); } });
  }
  function pickSize(){
    FT.pick.open({ title:"จำนวนคนในฉาก", search:false, icon:"users", count:matchCount, /* มีแค่ 5 ตัวเลือก ไม่ต้องมีช่องค้นหา */
      items:function(){ return SIZES.map(function(x){ return { k:x[0], name:x[1], sub:x[0] ? dat.sz[x[0]] + " ฉาก" : "", icon:x[0] === "1" ? "user" : "users", on:sizeSel === x[0] }; }); },
      onPick:function(k){ sizeSel = k === sizeSel ? "" : k; chipMax = 40; search(); } });
  }
  function pickCats(){ /* หมวดฉาก (เรือ/ทะเล/ป่า ฯลฯ) เลือกหลายหมวด · สวิตช์ "เฉพาะฉากที่ไม่มีตัวละคร" · นับตามตัวกรองอื่นที่เลือกอยู่ */
    FT.pick.open({ title:"หมวดฉาก", search:false, icon:"cloud", multi:true, count:matchCount,
      barFn:function(){ return [{ k:"noChar", label:"เฉพาะฉากที่ไม่มีตัวละคร", on:catNoChar }]; },
      onBar:function(){ catNoChar = !catNoChar; chipMax = 40; search(); },
      items:function(){ var cx = ctxCounts(false, true), keys = CATS.map(function(r){ return r[0]; });
        return keys.map(function(k){ var on = catSel.indexOf(k) >= 0, c = cx.cats[k] || 0; return { k:k, name:catNames[k], sub:c + " ฉาก", on:on, dim:!on && !c, n:c }; })
          .sort(function(a, b){ return b.n - a.n; }).concat([{ k:"other", name:catNames.other, sub:(cx.cats.other || 0) + " ฉาก", on:catSel.indexOf("other") >= 0, dim:!cx.cats.other && catSel.indexOf("other") < 0 }]); }, /* มากไปน้อย · อื่น ๆ ล่างสุด */
      onPick:function(k){ var i = catSel.indexOf(k); if(i >= 0) catSel.splice(i, 1); else catSel.push(k); chipMax = 40; search(); },
      onClear:function(){ catSel = []; catNoChar = false; chipMax = 40; search(); } });
  }
  $("chips").addEventListener("click", function(e){
    if(e.target.closest("[data-clr]")){ arcSel = []; albumSel = []; sizeSel = ""; sel = []; catSel = []; catNoChar = false; chipMax = 40; search(); return; }
    var b = e.target.closest("[data-open]"); if(!b) return;
    ({ c:pickChars, a:pickAlbums, r:pickArcs, z:pickSize, t:pickCats })[b.dataset.open]();
  });
  $("onlySel").addEventListener("change", function(){ only = this.checked; chipMax = 40; search(); });
  var sT = 0, shown = [], lastQ = "", showPartial = false, chipMax = 40; /* shown = รายการที่โชว์อยู่ (ให้ปุ่มดูรูปใหญ่อ้างถึง) */
  $("q").addEventListener("input", function(){ clearTimeout(sT); sT = setTimeout(search, 250); });
  var semC = { q:"", list:null }, semTok = 0, semT = 0;
  function semAuto(q, names){ /* v9.06 ค้นตามความหมายอัตโนมัติ (ไม่ต้องกด ถาม AI): ถ้าทำดัชนีความหมายไว้ + มี OpenRouter key → ฝังคำค้น (≈ $0.000001) หาฉากใกล้ความหมาย แล้วรวมเข้าผล · ไม่มี/ล้ม = ค้นด้วยคำอย่างเดียวเหมือนเดิม */
    clearTimeout(semT); if(!FT.sem || !FT.orKey || !FT.orKey() || q.length < 2 || semC.q === q) return; var tok = ++semTok;
    semT = setTimeout(async function(){
      try{
        if(!(await FT.sem.ready()) || tok !== semTok) return;
        var hits = await FT.sem.query(q, 40); if(tok !== semTok || (U.askActive && U.askActive())) return;
        var cost = hits.cost || 0, best = hits.length ? hits[0].sim : 0; hits = hits.filter(function(x){ return x.sim > 0.2 && x.sim >= best * 0.8; });
        if(names.length){ var want = names.map(function(v){ return v[0]; }); hits = hits.filter(function(x){ var cs = U.chars(x.sc); return want.every(function(k){ return cs.indexOf(k) >= 0; }); }); } /* พิมพ์ชื่อตัวละคร = ฉากต้องมีตัวละครนั้น */
        semC = { q:q, list:hits }; if(U.addCost) U.addCost(cost); search(true);
      }catch(e){}
    }, 400);
  }
  function search(again){
    if(!again){ if(U.askReset) U.askReset(); semTok++; }
    var q = $("q").value.trim();
    document.dispatchEvent(new CustomEvent("ft:search", { detail:{ active:!!q || filtering() } })); /* หน้าอัลบั้มสลับระหว่างตารางอัลบั้ม/ผลค้นหา */
    var clips = U.lib().filter(function(c){ return c.status === "done" && !c.hide ; }); /* c.hide = ซ่อนเพราะซ้ำ (footage-dup.js) */
    renderChips();
    if(!q){ return browse(clips); }
    var ts = terms(q), hits = [];
    var names = ts.filter(function(v){ return NAMES.indexOf(v) >= 0; }), emos = ts.filter(function(v){ return SYN.indexOf(v) >= 0; });
    clips.forEach(function(c){ c.scenes.forEach(function(sc){
      if(!passSc(sc, c)) return;
      var h = hay(c, sc), hit = 0, score = 0;
      ts.forEach(function(v){
        var k = matchIdx(v, h);
        if(k >= 0){ hit++; score += [4, 2, 1][k]; }
      });
      var exact = false, sm = (sc.ai && sc.ai.summary_th || "").toLowerCase();
      names.forEach(function(ng){ emos.forEach(function(eg){ if(near(sm, ng, eg)) exact = true; }); });
      if(exact) score += 20;
      if(hit) hits.push({ c:c, sc:sc, hit:hit, score:score, exact:exact });
    }); });
    hits.sort(function(a, b){ return b.hit - a.hit || b.score - a.score; }); /* ตรงเป๊ะ (ตัวละครเป็นคนมีอารมณ์นั้น) ได้คะแนนพิเศษ จึงขึ้นก่อน */
    var full = hits.filter(function(h){ return h.hit === ts.length; }), part = hits.filter(function(h){ return h.hit < ts.length; }), semN = 0;
    if(semC.q === q && semC.list && semC.list.length){ /* รวมผลความหมายกับผลค้นคำแบบจัดอันดับ (RRF) · ฉากที่ตรงความหมายอย่างเดียวก็เข้ากลุ่ม "ตรงครบ" */
      var fz = new Map(), byScene = new Map(); hits.forEach(function(h){ byScene.set(h.sc, h); });
      full.forEach(function(h, i){ fz.set(h.sc, { h:h, s:1 / (60 + i) }); });
      semC.list.forEach(function(x, i){ var f = fz.get(x.sc); if(f){ f.s += 1 / (60 + i); return; } if(!passSc(x.sc, x.c)) return;
        var h = byScene.get(x.sc) || { c:x.c, sc:x.sc, hit:0, score:0, exact:false }; fz.set(x.sc, { h:h, s:1 / (60 + i) }); semN++; });
      full = Array.from(fz.values()).sort(function(a, b){ return b.s - a.s; }).map(function(f){ return f.h; }); part = part.filter(function(h){ return !fz.has(h.sc); });
    }
    if(q !== lastQ){ lastQ = q; showPartial = !full.length; } /* คำค้นใหม่ = ซ่อนที่ตรงบางส่วนไว้ก่อน (ถ้ามีตรงครบ) */
    var ab = !albumSel.length && ts.length === 1 && names.length === 1 && U.albumHit ? U.albumHit(names[0][0]) : null; /* ค้นชื่อตัวละครตัวเดียว = มีทางลัดไปอัลบั้มของเขา (ผลค้นเป็นร้อยฉากไม่ช่วยอะไร) */
    var list = full.slice(0, 60), html = (ab ? '<button type="button" class="albanner" data-album="' + esc(ab.name) + '">' + MWIcon("folder") + "อัลบั้ม " + esc(ab.name) + " · " + ab.n + " คลิป<span>เปิด</span></button>" : "") + (full.length ? '<p class="hint">ตรงครบทุกคำ ' + full.length + " ฉาก" + (full.length > 60 ? " (โชว์ 60 อันดับแรก)" : "") + "</p>" : "");
    var out = list.map(function(h){ return card(h.c, h.sc, h.exact); }).join("");
    if(part.length){
      if(showPartial) out += '<p class="hint">ตรงบางส่วน (มีแค่บางคำ) ' + part.length + " ฉาก</p>" + part.slice(0, 40).map(function(h){ return card(h.c, h.sc, false); }).join("");
      out += '<button class="btn ghost small" id="partialBtn" style="width:100%">' + (showPartial ? "ซ่อน" : "ดู") + "ที่ตรงบางส่วน (" + part.length + ")</button>";
    }
    $("findInfo").textContent = "คำค้น: " + ts.map(function(v){ return v[0]; }).join(" + ") + " · ตรงครบ " + full.length + " ฉาก · ตรงบางส่วน " + part.length + " ฉาก" + (semN ? " · รวมที่ใกล้ความหมายอีก " + semN + " ฉาก" : "");
    $("results").innerHTML = (html + out) || '<p class="empty">ไม่เจอฉากที่ตรง ลองคำอื่น หรือแตะชิปตัวละคร</p>'; if(U.sharpen) U.sharpen($("results"));
    if(!again) semAuto(q, names);
  }
  $("results").addEventListener("click", function(e){
    var al = e.target.closest("[data-album]"); if(al && U.openAlbumNamed){ U.openAlbumNamed(al.dataset.album); return; }
    if(e.target.closest("#partialBtn")){ showPartial = !showPartial; search(); }
    if(e.target.closest("#moreBtn")){ chipMax += 40; search(); }
  });
  function browse(clips){ /* ไม่พิมพ์คำค้น = ไม่โชว์ผล (หน้าอัลบั้มโชว์แทน) · เลือกชิป = โชว์เป็นฉาก (ใหม่สุดก่อน) */
    if(!filtering()){ $("results").innerHTML = ""; $("findInfo").textContent = ""; return; }
    var sc = []; clips.forEach(function(c){ c.scenes.forEach(function(s){ if(passSc(s, c)) sc.push({ c:c, sc:s }); }); });
    sc.sort(function(a, b){ return (b.c.lastModified || 0) - (a.c.lastModified || 0) || a.sc.s - b.sc.s; });
    $("findInfo").textContent = sc.length + " ฉากตามชิปที่เลือก (จากป้ายตัวละครที่ AI ติดให้) · พิมพ์คำค้นเพื่อกรองต่อ";
    $("results").innerHTML = sc.slice(0, chipMax).map(function(h){ return card(h.c, h.sc); }).join("")
      + (sc.length > chipMax ? '<button class="btn ghost small" id="moreBtn" style="width:100%">ดูเพิ่ม 40 ฉาก</button>' : "") || '<p class="empty">ไม่มีฉาก</p>'; if(U.sharpen) U.sharpen($("results"));
  }
  function strip(c){
    return '<div class="strip">' + c.scenes.map(function(s){
      var k = shown.push({ c:c, sc:s }) - 1;
      return '<div class="st" data-k="' + k + '"><img src="' + s.thumb + '" alt="ฉาก"><em>' + tm(s.s) + "</em></div>";
    }).join("") + "</div>";
  }
  var SHOT = { close:"ภาพใกล้", medium:"ภาพกลาง", wide:"ภาพไกล" };
  function spBlock(c, sc, k){ /* v8.61 บทพูด+คำบรรยายฉากในการ์ด (ไม่ต้องกดเข้าไปดู) */
    var r = speechLines(c, sc); if(!r.lines.length && !r.look) return "";
    return '<div class="sps" data-k="' + k + '">' + (r.look ? '<p class="lk">' + esc(r.look) + "</p>" : "") + r.lines.slice(0, 4).map(function(l){ return '<p><button type="button" class="spwho' + (l.sure ? "" : " un") + (l.who ? "" : " empty") + '" data-cid="' + esc(c.id) + '" data-seg="' + l.i + '" data-s="' + l.s + '">' + (l.who ? esc(l.who) + (l.sure ? "" : "?") : "+") + "</button> " + esc(l.t) + "</p>"; }).join("") + (r.lines.length > 4 ? '<p class="hint">+อีก ' + (r.lines.length - 4) + " บรรทัด (เปิดดูฉาก)</p>" : "") + "</div>";
  }
  function albumLabel(c){ return window.MWLocal && MWLocal.albumLabelOf ? MWLocal.albumLabelOf(c) : c.album || "ไม่ระบุ"; }
  var lastScanned = null;
  document.addEventListener("ft:files", function(){
    var scanned = window.MWLocal && MWLocal.list();
    if(scanned !== lastScanned){
      lastScanned = scanned;
      if(albumSel.length && !(U.askActive && U.askActive())){ search(true); return; }
      renderChips();
    }
    var labels = document.querySelectorAll("[data-current-album]"); if(!labels.length) return;
    var clips = new Map(U.lib().map(function(c){ return [String(c.id), c]; }));
    labels.forEach(function(el){ var c = clips.get(el.dataset.currentAlbum); if(c) el.textContent = albumLabel(c); });
  }); /* อัปเดตป้ายหลังสแกน โดยไม่รีเซ็ตผลค้นหรือคำตอบ AI */
  function card(c, sc, exact, why){
    var a = sc && sc.ai || {}, who = (sc ? sceneChars(sc) : []).map(enName).join(", "); /* ชื่ออังกฤษ canon เหมือนตัวกรอง */
    var kc = shown.push({ c:c, cover:true }) - 1, k = sc ? shown.push({ c:c, sc:sc }) - 1 : kc; /* แตะปก = ดูปกใหญ่ · แตะรูปฉาก = ดูรูปฉากใหญ่ */
    return '<div class="card"><div class="shots"><div class="cover" data-k="' + kc + '"><img src="' + (c.cover || "") + '" alt="ปกคลิป"><em>' + capDur(c.duration) + "</em></div>"
      + (sc ? '<img class="scene" src="' + (sc.img || sc.thumb) + '" alt="ฉาก" data-k="' + k + '" decoding="async">' : "") + '</div><div class="t">'
      + '<b data-current-album="' + esc(c.id) + '">' + esc(albumLabel(c)) + "</b>" + (sc ? ' · <span class="when">ฉาก ' + tm(sc.s) + "–" + tm(sc.e) + "</span>" : " · " + c.scenes.length + " ฉาก")
      + "<p>" + (exact ? '<span class="tag ok">' + MWIcon("star") + 'ตรงเป๊ะ</span> ' : "") + (why ? '<span class="tag run">AI: ' + esc(why) + "</span> " : "") + esc(sc ? (a.summary_th || "(AI ไม่ได้อธิบายฉากนี้)") : (c.summary_th || "")) + "</p>"
      + (who ? "<p>" + MWIcon("user") + esc(who) + "</p>" : "")
      + (sc ? spBlock(c, sc, k) : "")
      + (sc && window.FT && FT.basket ? '<button type="button" class="bskadd' + (FT.basket.has(c, sc) ? " on" : "") + '" data-bk="' + k + '">' + MWIcon("star") + (FT.basket.has(c, sc) ? "ในตะกร้า" : "เก็บฉาก") + "</button>" : "") /* v8.64 ตะกร้าฉาก (footage-basket.js) */
      + (sc && (a.shot || a.intensity || a.event || a.multi) ? '<p class="meta">' + MWIcon("film") + esc([SHOT[a.shot], a.intensity ? "แรง " + a.intensity + "/5" : "", a.event || a.arc, (a.issues || []).length ? "ปัญหาภาพ: " + a.issues.map(function(x){ return /screen/.test(x) ? "อัดจากหน้าจอ" : x; }).join(", ") : "", a.multi ? "หลายช็อตปน" : "", a.usable && a.usable <= 2 ? "คุณภาพต่ำ" : ""].filter(Boolean).join(" · ")) + "</p>" : "") /* ป้ายดัชนีรุ่นละเอียด */
      + (sc ? "" : strip(c)) /* โหมดดูทั้งคลิป: แถบรูปทุกฉาก แตะดูรูปใหญ่ + คำอธิบายฉากนั้น */
      + '<div class="fname">' + day(c.lastModified) + " · " + esc(c.name) + "</div></div></div>";
  }
  document.querySelector("main").addEventListener("click", function(e){ /* การ์ดในทุกหน้า (ค้นหา/ผลที่ AI เลือก/วางแผนฉาก) */
    var w = e.target.closest(".spwho[data-cid]"); if(w){ /* v8.62 แตะชื่อคนพูดบนการ์ด = แก้ชื่อ แล้ววาดกล่องบทพูดของการ์ดนั้นใหม่ (ไม่ค้นใหม่ ผลถาม AI ไม่หาย) */
      var box = w.closest(".sps"), hh = shown[+box.dataset.k], cc = hh && hh.c; if(cc) editWho(cc, +w.dataset.seg, function(){ box.outerHTML = spBlock(cc, hh.sc, box.dataset.k); }, parseFloat(w.dataset.s)); return; }
    var el = e.target.closest("[data-k]"), h = el && shown[+el.dataset.k], c = h && h.c, sc = h && h.sc;
    if(h && h.cover){ openBig(c, null, c.cover, albumLabel(c) + " · ปกคลิป (เฟรมแรก) · " + capDur(c.duration)); return; }
    if(!sc) return;
    openBig(c, sc, sc.img || sc.thumb, albumLabel(c) + " · " + capDur(c.duration) + " · ฉาก " + tm(sc.s) + "–" + tm(sc.e) + (sc.ai && sc.ai.summary_th ? " · " + sc.ai.summary_th : "") + bigSpeech(c, sc));
  });
  U.openFoundScene = function(c, sc){
    openBig(c, sc, sc.img || sc.thumb, albumLabel(c) + " · ฉาก " + tm(sc.s) + "–" + tm(sc.e) + (sc.ai && sc.ai.summary_th ? " · " + sc.ai.summary_th : "") + bigSpeech(c, sc));
  };
  function bigSpeech(c, sc){ var r = speechLines(c, sc); return (r.look ? "\n" + r.look : "") + r.lines.map(function(l){ return "\n" + (l.who ? l.who + ": " : "") + l.t; }).join(""); }
  /* ---------- ดูฉากนี้ (เล่นจากไฟล์จริงในเครื่อง ไม่อัปโหลด) ---------- */
  var pf = {}, bySize = {}, bigCur = null; /* pf = ไฟล์ที่เปิดไว้ในรอบนี้ (ชื่อ|ขนาด → File) หายเมื่อปิดหน้า · bySize = สำรองจับด้วยขนาดอย่างเดียว (แอพไฟล์กับแกลเลอรีอาจตั้งชื่อไม่ตรงกัน) false = ขนาดชนกัน · bigCur = ฉากที่เปิดอยู่ */
  function pfKey(name, size){ return name + "|" + size; }
  function fileOf(c){ return c && (pf[pfKey(c.name, c.size)] || bySize[c.size]) || null; }
  function localOf(c){ return window.MWLocal ? MWLocal.urlOf(c) : null; } /* ไฟล์ในมือถือที่ MWLocal สแกนเจอ (เฉพาะในแอพ APK) */
  function hasSrc(c){ return !!fileOf(c) || !!localOf(c); } /* ไฟล์ที่เปิดไว้ในรอบนี้ / ไฟล์ในมือถือ / อยู่ในคลัง */
  async function srcUrl(c){ /* { url, done() } · ในเครื่องก่อน (เร็ว ไม่เปลืองเน็ต) ไม่มีค่อยสตรีมจากคลัง */
    var f = fileOf(c); if(f){ var u = URL.createObjectURL(f); return { url:u, done:function(){ URL.revokeObjectURL(u); } }; }
    var l = localOf(c); if(l) return { url:l, done:function(){} };
    return null;
  }
  /* ---------- แก้ตัวละครของฉากเอง (AI ติดป้ายพลาด/ขาด) · แตะชิป = เพิ่ม/เอาออก · เก็บ ai.fixed ไว้ ไม่ให้การอัปเกรดดัชนีทับ ---------- */
  function renderBigChars(){
    var el = $("bigChars"); el.hidden = !(bigCur && bigCur.sc); $("bigCharsHint").hidden = el.hidden; $("bigDet").hidden = el.hidden; if(el.hidden) return;
    var cur = sceneChars(bigCur.sc); $("bigDetS").textContent = "ตัวละคร: " + (cur.map(enName).join(", ") || "ยังไม่มี") + " · แตะแก้";
    var keys = cur.concat(NAMEX.map(function(n){ return n.key; }).filter(function(k){ return cur.indexOf(k) < 0; }));
    el.innerHTML = keys.map(function(k){ return '<button class="chip' + (cur.indexOf(k) >= 0 ? " on" : "") + '" data-bc="' + esc(k) + '">' + esc(enName(k)) + "</button>"; }).join("");
  }
  $("bigChars").addEventListener("click", async function(e){
    var b = e.target.closest("[data-bc]"); if(!b || !bigCur) return; var k = b.dataset.bc, sc = bigCur.sc, a = sc.ai = sc.ai || {}, nx = NAMEX.find(function(n){ return n.key === k; });
    var en = (a.characters || []).slice(), th = (a.characters_th || []).slice(), cur = sceneChars(sc), has = cur.indexOf(k) >= 0;
    if(!a.fixed) cur.forEach(function(x){ if(!en.some(function(n){ return charKey(n) === x; })){ en.push(enName(x)); th.push(labelOf[x] || x); } }); /* ก่อนล็อก (fixed) เก็บตัวละครที่เห็นอยู่ตอนนี้ (รวมที่ได้จากคนพูด) ลงป้ายจริง ไม่งั้นล็อกแล้วหาย */
    var keep = function(arr){ return arr.filter(function(n){ return charKey(n) !== k; }); };
    if(has){ en = keep(en); th = keep(th); }
    else { en.push(nx ? nx.key.replace(/(^| )\w/g, function(m){ return m.toUpperCase(); }) : k); th.push(labelOf[k] || k); }
    a.characters = en; a.characters_th = th; a.fixed = true; chipCache.delete(sc);
    try{ await FT.store.put(bigCur.c); }catch(err){ await MWDialog.alert("บันทึกไม่ได้: " + err.message); }
    renderBigChars(); if(!(U.askActive && U.askActive())) search(); /* กำลังโชว์คำตอบถาม AI = ไม่ค้นทับ (คำตอบที่จ่ายเงินแล้วหาย) */
  });
  function openBig(c, sc, src, text){
    bigCur = { c:c, sc:sc }; stopPlay(); renderBigChars();
    $("bigImg").src = src; if(sc && U.sceneSharp) U.sceneSharp(c, sc).then(function(u){ if(u && bigCur && bigCur.sc === sc) $("bigImg").src = u; }); /* รูปใหญ่: เฟรมคมจากไฟล์จริงถ้ามี */
    $("bigTxt").textContent = text; $("playMsg").textContent = ""; $("big").hidden = false; renderPlayBtn();
  }
  function renderPlayBtn(){ var has = bigCur && hasSrc(bigCur.c); $("playBtn").innerHTML = MWIcon("play") + (has ? "ดูฉากนี้" : "ดูฉากนี้ (เลือกไฟล์)"); $("loopSc").parentNode.hidden = !(bigCur && bigCur.sc); }
  var playDone = null;
  function stopPlay(){ var v = $("bigVid"); v.pause(); if(window.MWLocal) MWLocal.release(v); if(playDone){ playDone(); playDone = null; } if(v.src){ v.removeAttribute("src"); v.load(); } v.hidden = true; $("bigImg").hidden = false; v.ontimeupdate = v.onloadedmetadata = v.onseeking = null; }
  async function playScene(){
    if(!bigCur || !hasSrc(bigCur.c)){ $("playFiles").click(); return; } /* ไม่มีในเครื่องและไม่อยู่ในคลัง → ให้เลือกไฟล์ (ต้องเรียกตอนแตะ ก่อน await) */
    var cur = bigCur, v = $("bigVid"), s = cur.sc ? cur.sc.s : 0, e = cur.sc ? cur.sc.e : Infinity;
    stopPlay(); $("playMsg").textContent = "กำลังเปิด...";
    var src; try{ src = await srcUrl(cur.c); }catch(err){ $("playMsg").textContent = err.message; return; }
    if(bigCur !== cur){ src.done(); return; } /* ปิด/เปลี่ยนฉากไประหว่างรอ */
    if(window.MWLocal) MWLocal.seekable(v, function(m){ $("playMsg").textContent = m; }); /* เริ่มที่ฉากกลางคลิป/กรอแล้วเด้งไป 0:00 = โหลดเป็น Blob ให้กรอได้ */
    playDone = src.done; v.src = src.url; v.hidden = false; $("bigImg").hidden = true; $("playMsg").textContent = "";
    v.onloadedmetadata = function(){ v.currentTime = Math.min(s, Math.max(0, v.duration - 0.1)); v.play().catch(function(){ $("playMsg").textContent = "กดปุ่มเล่นที่ตัวเล่นเพื่อเริ่ม"; }); };
    var free = false; /* ผู้ใช้กรอออกนอกฉากเอง = เล่นอิสระ (เดิมตัวล็อกท้ายฉากดีดกลับ/หยุดทุกครั้งที่กรอเลยท้ายฉาก → กรอไม่ได้เลย) */
    v.onseeking = function(){ var t = v.currentTime; free = t < s - 0.3 || t > e + 0.3; };
    v.ontimeupdate = function(){ if(!free && v.currentTime >= e - 0.05){ if($("loopSc").checked && bigCur.sc) v.currentTime = s; else v.pause(); } }; /* เล่นถึงท้ายฉากเอง: วนซ้ำฉาก/หยุด ไม่เลยไปฉากอื่น */
    v.onerror = function(){ $("playMsg").textContent = "เบราว์เซอร์เล่นไฟล์นี้ไม่ได้ (รูปแบบไฟล์ไม่รองรับ?)"; };
  }
  function addPlayFiles(files){
    var lib = U.lib(), sizes = {}; lib.forEach(function(c){ sizes[c.size] = 1; }); /* เก็บเฉพาะไฟล์ที่ขนาดตรงกับคลิปในดัชนี (เลือกทั้งโฟลเดอร์มาเป็นร้อยก็ไม่เปลือง) */
    Array.prototype.forEach.call(files, function(f){
      if(!sizes[f.size]) return;
      pf[pfKey(f.name, f.size)] = f;
      var o = bySize[f.size]; bySize[f.size] = o === undefined || (o && o.name === f.name) ? f : false;
    });
    var n = lib.filter(fileOf).length;
    document.dispatchEvent(new CustomEvent("ft:files", { detail:files.length })); /* แท็บผู้กำกับอัปเดตสถานะไฟล์ที่พร้อมใช้ */
    if(!$("big").hidden && bigCur){
      renderPlayBtn();
      if(fileOf(bigCur.c)) playScene(); else $("playMsg").textContent = "ไม่เจอไฟล์ " + bigCur.c.name + " ในที่เลือก (ชื่อและขนาดไฟล์ต้องตรงกับตอนทำดัชนี) ลองเลือกไฟล์จากตำแหน่งปัจจุบันในเครื่อง";
    }
  }
  $("playBtn").addEventListener("click", playScene);
  $("playFiles").addEventListener("change", function(){ addPlayFiles(this.files); this.value = ""; });
  $("pickDocs").addEventListener("change", function(){ addPlayFiles(this.files); this.value = ""; });
  $("bigX").addEventListener("click", closeBig);
  function closeBig(){ stopPlay(); $("big").hidden = true; bigCur = null; }

  function charKey(name){ var low = String(name).toLowerCase().trim(), n = NAMEX.find(function(x){ return x.en.test(low) || x.ths.indexOf(name) >= 0; }); return n ? n.key : low; } /* ชื่อที่ AI ตอบ → key เดียวกับ sceneChars */
  function addChars(sc, keys){ /* เติมตัวละครที่ตรวจซ้ำเจอ (ไม่ลบของเดิม · ฉากที่ Han แก้เอง ai.fixed ไม่แตะ) คืนจำนวนที่เติม */
    var a = sc.ai = sc.ai || {}; if(a.fixed) return 0; var cur = sceneChars(sc), n = 0;
    keys.forEach(function(k){ if(cur.indexOf(k) >= 0) return; var nx = NAMEX.find(function(x){ return x.key === k; });
      a.characters = (a.characters || []).concat(nx ? nx.key.replace(/(^| )\w/g, function(m){ return m.toUpperCase(); }) : k); a.characters_th = (a.characters_th || []).concat(nx ? nx.th : k); n++; });
    if(n){ a.rc = 1; chipCache.delete(sc); } return n;
  }
  Object.assign(U, { nameHints:function(q){ return terms(q).filter(function(v){ return NAMES.indexOf(v)>=0; }).map(function(v){ return v[0]; }); },
                     nameAliases:function(k){ var v=NAMES.find(function(names){ return names[0]===k; }); return v || [k]; }, cancelSearch:function(){ clearTimeout(sT); clearTimeout(semT); semTok++; }, shownAt:function(k){ return shown[k]; }, syncSpeakers:syncSpeakers, speechOf:speechOf, speechLines:speechLines, editWho:editWho, addChars:addChars, show:function(c, sc){ return shown.push({ c:c, sc:sc }) - 1; }, terms:terms, hay:hay, matchIdx:matchIdx, card:card, chars:sceneChars, enName:enName, ARCS:ARCS, UNSURE:UNSURE, arcOf:arcOf, speechArc:speechArc, arcRank:arcRank, charKey:charKey, fileFor:fileOf, hasSrc:hasSrc, srcUrl:srcUrl, search:search,
                     albumAskScope:albumAskScope, openFiles:function(docs){ $(docs ? "pickDocs" : "playFiles").click(); } });
  document.addEventListener("ft:lib", syncAllSpeakers); syncAllSpeakers();
  search();
})();

/* Experimental footage chat. One conversation, real-index results only. */
(function(){
  "use strict";
  var FT = window.FT, U = FT && FT.ui;
  if(!U) return;
  var $ = function(id){ return document.getElementById(id); }, dialog = $("sceneChat"), log = $("sceneChatLog"), q = $("sceneChatQ");
  if(!dialog || !dialog.showModal) return;
  var openBtn = $("sceneChatOpen"), ai = $("sceneChatAi"); if(!openBtn || !ai) return;
  var turns = [], previous = [], excluded = new Set(), epoch = 0, busy = false, total = 0, totalUnknown = false;
  var namesOf = U.nameAliases || function(k){ return [k]; };
  var recall = /ลืม|จำ.{0,8}ไม่ได้|นึกไม่ออก|forget|forgot|remember/i;
  var recallOutcome = /นึก(?:ขึ้นได้|ออก)|จำได้แล้ว|เตือนความจำ|recollect|recogniz(?:e|ed|es)|jog.{0,20}memor/i;
  var thought = /กำลังคิด|ครุ่นคิด|นิ่งคิด|คิดอยู่|ใช้ความคิด|thinking|ponder|คิดว่า|นึกถึง/i;
  var eye = /ลืมตา/;
  function norm(s){ return String(s || "").normalize("NFC").toLowerCase().replace(/[่้๊๋์]/g,"").replace(/[^\p{L}\p{N}\p{M}]/gu,""); }
  function set2(s){ var a = new Set(); for(var i=0;i+1<s.length;i++) a.add(s.slice(i,i+2)); return a; }
  function similarity(a,b){ var x=set2(a), y=set2(b), n=0; x.forEach(function(k){ if(y.has(k)) n++; }); return 2*n/(x.size+y.size || 1); }
  function quoteMatch(needle, text){
    var a=norm(needle), b=norm(text); if(a.length<5 || !b) return 0;
    if(b.indexOf(a)>=0) return 1;
    var best=similarity(a,b);
    if(b.length>a.length+6){
      var width=a.length+3;
      for(var i=0;i<b.length;i+=Math.max(1,Math.floor(a.length/3))){
        best=Math.max(best,similarity(a,b.slice(i,i+width))); if(best>=.9) break;
      }
    }
    return best;
  }
  var sceneKey=function(c,sc){ return c.id + "|" + sc.s + "|" + sc.e; };
  function hints(raw,exp){
    var quotes=(exp.dialogue || []).concat(Array.from(raw.matchAll(/[“"]([^”"\n]{5,160})[”"]/g),function(m){ return m[1]; }));
    var plain=raw.match(/(?:พูดประมาณว่า|พูดว่า|จำบทได้ว่า|ประโยคประมาณว่า)\s*([^\n]{5,160})/);
    if(plain) quotes.push(plain[1]);
    var last=raw.split("\n").filter(Boolean).slice(-1)[0] || "";
    if(!quotes.length && norm(last).length>=9 && last.length<=130) quotes.push(last); // a bare fragment can be a remembered line
    var recognized=U.nameHints ? U.nameHints(raw) : [];
    var who=Array.from(new Set((exp.chars || []).map(U.charKey).concat(recognized))).slice(0,10);
    return {quotes:quotes.slice(0,5), who:who, rawGroups:U.terms(raw), supplemental:U.terms((exp.keys || []).join(" ")), wantsRecall:recall.test(raw), wantsThought:thought.test(raw)};
  }
  function evidence(c,sc, h){
    var ai=sc.ai || {}, ss=[ai.summary_th,ai.action,ai.event,ai.location].filter(Boolean).join(" · ");
    var lines=U.speechLines(c,sc).lines, spoken=lines.map(function(l){ return l.t || ""; }).join(" ");
    var qbest=0, line=null;
    h.quotes.forEach(function(quote){
      lines.forEach(function(l,i){
        var n=quoteMatch(quote,l.t), next=lines[i+1], matched=l;
        if(next && next.s-l.s<10){
          var combined=quoteMatch(quote,l.t+" "+next.t);
          if(combined>n){ n=combined; matched={s:l.s,t:l.t+" / "+next.t}; }
        }
        if(n>qbest){ qbest=n; line=matched; }
      });
    });
    var cs=U.chars(sc), who=h.who, text=ss+" "+spoken, nv=norm(text);
    var hits=who.filter(function(k){ return cs.indexOf(k)>=0 || namesOf(k).some(function(n){ return norm(n).length>=3 && nv.indexOf(norm(n))>=0; }); }).length;
    var hay=U.hay(c,sc), words=h.rawGroups.filter(function(g){ return U.matchIdx(g,hay)>=0; }).length;
    var extra=h.supplemental.filter(function(g){ return U.matchIdx(g,hay)>=0; }).length;
    var wantsRecall=h.wantsRecall, wantsThought=h.wantsThought;
    var rememberText=text.replace(new RegExp(eye.source,"g"),"");
    var actionRecall=recall.test(rememberText) || recallOutcome.test(rememberText), actionThought=thought.test(text);
    if(wantsRecall && !actionRecall && qbest<.72) return null;
    if(wantsThought && !actionThought && qbest<.72) return null; // Captain Kid alone is not the action "think".
    if(who.length>1 && hits<2 && qbest<.72 && words<2) return null;
    if(qbest<.57 && !words && !extra && !actionRecall && !actionThought) return null;
    var score=(qbest>=.57 ? 36*qbest : 0)+ hits*5 + words*2 + Math.min(5,extra)*1.2
      + (wantsRecall && actionRecall || wantsThought && actionThought ? 8 : 0);
    if(who.length && !hits && qbest<.57) score*=.52; // a guessed character is not a hard exclusion.
    return score>=5 ? {c:c,sc:sc,score:score,key:sceneKey(c,sc),line:qbest>=.57 ? line : null,summary:ss} : null;
  }
  function renderLine(text, cls, parent){
    var el=document.createElement("p"); if(cls) el.className=cls;
    el.textContent=text; (parent || log).appendChild(el); log.scrollTop=log.scrollHeight; return el;
  }
  function usd(x){ return x>0 && x<0.00000001 ? "<$0.00000001" : "$"+x.toFixed(8).replace(/0+$/,"").replace(/\.$/,""); }
  function updateTotal(){
    $("sceneChatTotal").textContent=(totalUnknown ? "รวมที่ทราบ " : "รวมแชท ")+usd(total);
  }
  function evidenceCard(x, parent){
    var node=document.createElement("article"), head=document.createElement("div"), data=document.createElement("strong"), time=document.createElement("span"), detail=document.createElement("div"), name=document.createElement("small"), row=document.createElement("div");
    node.className="evidence"; head.className="evidence-head"; time.className="evidence-time";
    detail.className="evidence-text"; name.className="evidence-name"; row.className="evidence-actions";
    var album=window.MWLocal && MWLocal.albumLabelOf ? MWLocal.albumLabelOf(x.c) : x.c.album;
    data.textContent=album || "ไม่ระบุอัลบั้ม"; time.textContent=U.tm(x.sc.s)+"–"+U.tm(x.sc.e);
    head.innerHTML=MWIcon("film"); head.append(data,time);
    detail.textContent=x.line ? "บทถอดเสียง "+U.tm(x.line.s)+" · "+x.line.t : (x.summary || "ไม่มีบทถอดเสียงที่ตรง");
    name.textContent=x.c.name;
    function button(name, icon, action){
      var b=document.createElement("button"); b.type="button"; b.className="evidence-action";
      b.innerHTML=MWIcon(icon); b.append(document.createTextNode(name)); b.addEventListener("click",action); row.appendChild(b);
    }
    button("เปิดฉาก","play",function(){ dialog.close(); U.openFoundScene(x.c,x.sc); });
    button("ไม่ใช่ฉากนี้","x",function(){
      excluded.add(x.key); node.remove();
      if(!parent.querySelector(".turn-feedback")) renderLine("ตัดฉากที่ไม่ใช่ออกแล้ว · เพิ่มเบาะแสเพื่อหาต่อได้","turn-note turn-feedback",parent);
    });
    node.append(head,detail,name,row); parent.appendChild(node);
  }
  var send=$("sceneChatGo"), viewportFrame=0, vv=window.visualViewport;
  var imeTimer=0, imeEpoch=0, nativeIme=null;
  function stopNativeIme(){
    imeEpoch++; clearTimeout(imeTimer); nativeIme=null;
  }
  function watchNativeIme(){
    stopNativeIme();
    var cap=window.Capacitor;
    if(!cap || !cap.isPluginAvailable || !cap.isPluginAvailable("SceneIme")) return;
    var token=imeEpoch;
    async function sample(){
      if(token!==imeEpoch || !dialog.open) return;
      try{
        var next=await cap.Plugins.SceneIme.measure();
        if(token!==imeEpoch || !dialog.open) return;
        if(!nativeIme || nativeIme.visible!==next.visible || nativeIme.heightPx!==next.heightPx){
          nativeIme=next; scheduleViewport();
        }
      }catch(_){ return; } // Older APK or unavailable bridge: keep browser behavior.
      if(nativeIme?.visible || document.activeElement===q) imeTimer=setTimeout(sample, document.hidden ? 500 : 120);
    }
    sample();
  }
  function syncViewport(){
    viewportFrame=0;
    var h=vv?.height || window.innerHeight, w=vv?.width || document.documentElement.clientWidth;
    var top=Math.max(0,Number(vv?.offsetTop)||0), left=Math.max(0,Number(vv?.offsetLeft)||0);
    var browserKeyboard=window.innerHeight-h>100;
    var nativeKeyboard=nativeIme?.visible && Number.isFinite(nativeIme.heightPx) && nativeIme.heightPx>0;
    // Use absolute visible height, never subtract IME height again when WebView already resized.
    if(nativeKeyboard && (!vv || Math.abs(vv.scale-1)<.01)){
      h=Math.min(h,Math.max(0,nativeIme.heightPx/(window.devicePixelRatio||1)-top));
    }
    var keyboard=browserKeyboard || nativeKeyboard || (document.activeElement===q && h<560);
    var fit=dialog.open && h>0 && w>0 && (window.matchMedia("(max-width: 520px)").matches || keyboard);
    if(!fit){
      dialog.removeAttribute("data-visible-viewport");
      dialog.classList.remove("scene-chat-keyboard");
      return;
    }
    var stick=log.scrollHeight-log.clientHeight-log.scrollTop<36;
    dialog.style.setProperty("--sc-visible-height",Math.floor(h)+"px");
    dialog.style.setProperty("--sc-visible-width",Math.min(document.documentElement.clientWidth,Math.floor(w))+"px");
    dialog.style.setProperty("--sc-visible-top",top+"px");
    dialog.style.setProperty("--sc-visible-left",left+"px");
    dialog.setAttribute("data-visible-viewport","");
    dialog.classList.toggle("scene-chat-keyboard",!!keyboard);
    if(stick) log.scrollTop=log.scrollHeight;
  }
  function scheduleViewport(){
    if(dialog.open && !viewportFrame) viewportFrame=requestAnimationFrame(syncViewport);
  }
  function syncInput(){
    send.disabled=busy || !q.value.trim();
    q.style.height="42px"; q.style.height=Math.min(106, Math.max(42,q.scrollHeight))+"px";
  }
  function syncMode(){
    var hasKey=!!(FT.orKey && FT.orKey());
    $("sceneChatAiChoice").hidden=!hasKey;
    if(!hasKey) ai.checked=false;
    $("sceneChatAiNote").hidden=!hasKey || !ai.checked;
  }
  function emptyView(){ log.replaceChildren($("sceneChatEmpty").content.cloneNode(true)); }
  emptyView();
  openBtn.hidden=false;
  openBtn.addEventListener("click",function(){
    syncMode();
    if(!dialog.open){ dialog.showModal(); if(!turns.length && !q.value) q.value=$("q").value; }
    syncInput(); scheduleViewport();
  });
  if(vv){
    vv.addEventListener("resize",scheduleViewport,{passive:true});
    vv.addEventListener("scroll",scheduleViewport,{passive:true});
  }
  window.addEventListener("resize",scheduleViewport,{passive:true});
  q.addEventListener("focus",function(){
    watchNativeIme();
    scheduleViewport();
  },{passive:true});
  q.addEventListener("blur",scheduleViewport,{passive:true});
  q.addEventListener("keydown",function(e){
    if(e.key!=="Enter" || e.shiftKey || e.isComposing || e.keyCode===229) return;
    e.preventDefault();
    if(!e.repeat && !send.disabled) $("sceneChatForm").requestSubmit();
  });
  dialog.addEventListener("close",function(){
    if(viewportFrame) cancelAnimationFrame(viewportFrame);
    stopNativeIme();
    syncViewport();
  });
  ai.addEventListener("change",syncMode);
  q.addEventListener("input",syncInput);
  log.addEventListener("click",function(e){
    var b=e.target.closest(".scene-chat-sug"); if(!b) return;
    q.value=b.querySelector("span").textContent; q.focus(); syncInput();
  });
  $("sceneChatClose").onclick=function(){ dialog.close(); };
  $("sceneChatNew").onclick=function(){ epoch++; turns=[]; previous=[]; excluded.clear(); total=0; totalUnknown=false; updateTotal(); emptyView(); q.value=""; syncInput(); };
  $("sceneChatForm").addEventListener("submit",async function(e){
    e.preventDefault(); var input=q.value.trim(); if(!input || busy) return;
    q.value=""; var empty=log.querySelector(".scene-chat-empty"); if(empty) empty.remove();
    var token=epoch, group=document.createElement("section"); group.className="turn"; log.appendChild(group); renderLine(input,"human",group);
    var skip=input.match(/ไม่ใช่(?:ฉาก|อัน|คลิป|ตัว)?(?:ที่)?\s*(แรก|[123๑๒๓])/);
    if(skip){
      var at=skip[1]==="แรก" ? 0 : (/^[๑๒๓]$/.test(skip[1]) ? skip[1].charCodeAt(0)-0x0e51 : Number(skip[1])-1);
      if(previous[at]) excluded.add(previous[at].key);
      input=input.replace(skip[0],"").trim();
    }
    if(input) turns.push(input);
    busy=true; syncInput();
    var useAi=ai.checked && FT.orKey && !!FT.orKey();
    var known=0, unknown=false, apiCalls=0;
    function record(r){
      apiCalls++;
      if(!r || r.costKnown===false || !Number.isFinite(r.cost) || r.cost<0){ unknown=true; return; }
      known+=r.cost;
      if(epoch===token){ total+=r.cost; updateTotal(); }
      if(U.addCost && r.cost) U.addCost(r.cost);
    }
    var pending=renderLine("กำลังไล่หาในคลัง…","turn-note turn-pending",group);
    try{
      var raw=turns.slice(-4).join("\n"), exp={chars:[],keys:[],dialogue:[]};
      if(useAi && FT.askExpand){
        try{
          var parsed=await FT.askExpand("Earlier user clues may be corrected by the latest.\n"+raw);
          record(parsed); exp=parsed;
        }catch(err){ record(err); /* local fallback */ }
      }
      if(epoch!==token) return;
      var scope=U.albumAskScope && U.albumAskScope(), found=[], clues=hints(raw,exp);
      U.lib().forEach(function(c){
        if(c.status!=="done" || c.hide) return;
        c.scenes.forEach(function(sc){
          if(excluded.has(sceneKey(c,sc)) || scope && !scope(c,sc)) return;
          var row=evidence(c,sc,clues); if(row) found.push(row);
        });
      });
      found.sort(function(a,b){ return b.score-a.score; });
      var usedClips=new Set();
      var candidates=found.filter(function(x){ if(usedClips.has(x.c.id)) return false; usedClips.add(x.c.id); return true; }).slice(0,12), picks=candidates.slice(0,3);
      if(candidates.length>1 && useAi && FT.askPick){
        try{
          var choice=await FT.askPick("Use the latest clue if it corrects an earlier clue. "+raw,candidates.map(function(x,n){
            return {n:n+1,clip:x.c.name,at:U.tm(x.sc.s),who:U.chars(x.sc).map(U.enName).join(", "),
              sum:(x.summary || "ไม่มีคำบรรยาย")+(x.line ? " · พูดว่า: "+x.line.t : "")};
          }));
          record(choice);
          var ids=new Set(), ranked=(choice.picks || []).filter(function(p){ return Number.isInteger(p.n) && candidates[p.n-1] && !ids.has(p.n) && ids.add(p.n); }).map(function(p){ return candidates[p.n-1]; });
          if(ranked.length) picks=ranked.slice(0,3);
          else if(choice.none) picks=picks.filter(function(x){ return x.line && x.score>=34; });
        }catch(err){ record(err); /* Keep local candidates if AI reranking is unavailable. */ }
      }
      if(epoch!==token) return;
      pending.remove(); previous=picks;
      if(!picks.length) renderLine("ยังไม่เจอฉากที่ยืนยันได้ ลองเติมคำพูดสั้น ๆ หรือบอกว่าเกิดอะไรขึ้นก่อนฉากนี้","turn-note",group);
      else {
        renderLine(picks[0].line ? "เจอบทพูดที่ใกล้เคียง ลองเปิดฟังตรงเวลาที่ระบุ" : "มี "+picks.length+" ฉากที่น่าลองเปิดดู จากคำบรรยายที่ตรงกัน","turn-note",group);
        picks.forEach(function(x){ evidenceCard(x,group); });
      }
    }catch(err){ if(epoch===token) renderLine("ค้นไม่สำเร็จ ลองส่งเบาะแสนี้อีกครั้ง","turn-note",group); }
    finally{
      pending.remove(); busy=false; syncInput();
      if(epoch===token){
        totalUnknown=totalUnknown || unknown; updateTotal();
        var label=document.createElement("small"); label.className="turn-cost";
        label.textContent=apiCalls ? (unknown ? (known ? "รอบนี้ยืนยันได้ "+usd(known)+" · ยอดไม่ครบ" : "รอบนี้ไม่ทราบค่า API") : "รอบนี้ "+usd(known)+" · OpenRouter") : "รอบนี้ $0 · ค้นในเครื่อง";
        group.appendChild(label); log.scrollTop=log.scrollHeight;
      }else if(apiCalls){ /* Cleared chat: billing was already counted globally, not in the new chat. */ }
    }
  });
})();

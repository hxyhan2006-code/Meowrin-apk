/* Shared, conservative classification. Existing arc/arcFixed/arcAi records stay valid.
   Precise film/special names are also accepted in scene.ai.arc and speech.arc. */
(function(){
  "use strict";
  var catalog = [
    ["movie", "One Piece: The Movie", "one piece movie 1|วันพีซ เดอะมูฟวี่"],
    ["movie", "Clockwork Island Adventure", "การผจญภัยบนเกาะจักรกล"],
    ["movie", "Chopper's Kingdom on the Island of Strange Animals", "chopper kingdom"],
    ["movie", "Dead End Adventure", "เดดเอนด์"],
    ["movie", "The Cursed Holy Sword", "sacred sword|ดาบศักดิ์สิทธิ์"],
    ["movie", "Baron Omatsuri and the Secret Island", "baron omatsuri|บารอนโอมัตสึริ"],
    ["movie", "The Giant Mechanical Soldier of Karakuri Castle", "karakuri castle"],
    ["movie", "Episode of Alabasta", "episode of arabasta"],
    ["movie", "Episode of Chopper Plus", "episode of chopper"],
    ["movie", "Strong World", "สตรองเวิลด์|สตรอง เวิลด์"],
    ["movie", "Straw Hat Chase", "one piece 3d"],
    ["movie", "Film Z", "one piece z|ฟิล์ม แซด|ฟิล์มแซด"],
    ["movie", "Film Gold", "one piece gold|ฟิล์ม โกลด์|ฟิล์มโกลด์"],
    ["movie", "Stampede", "สแตมปีด"],
    ["movie", "Film Red", "one piece red|ฟิล์ม เรด|ฟิล์มเรด"],
    ["special", "3D2Y", "3d 2y"],
    ["special", "Episode of Nami", ""], ["special", "Episode of Luffy", ""],
    ["special", "Episode of Merry", ""], ["special", "Episode of Sabo", ""],
    ["special", "Episode of East Blue", ""],
    ["special", "Episode of Sky Island", "episode of skypiea"],
    ["special", "Heart of Gold", "ฮาร์ท ออฟ โกลด์"],
    ["special", "Adventure of Nebulandia", "nebulandia"],
    ["special", "Glorious Island", ""], ["special", "Dream Soccer King", "dream soccer"],
    ["special", "Fan Letter", "แฟน เลตเตอร์|แฟนเลตเตอร์"]
  ];
  function key(s){ return String(s || "").normalize("NFKC").toLowerCase().replace(/^one piece (movie|special)\s*[-:]\s*/, "").replace(/[’']/g, "").replace(/[^\p{L}\p{N}]+/gu, " ").trim(); }
  var aliases = new Map();
  catalog.forEach(function(x){ [x[1]].concat(x[2].split("|")).filter(Boolean).forEach(function(a){ aliases.set(key(a), x); aliases.set(key("One Piece " + a), x); }); });
  function custom(){ return window.MWStore ? MWStore.get("mw_content_titles_v1", []) : []; }
  function addTitle(kind, raw){
    var title = String(raw || "").normalize("NFKC").replace(/[\\/:*?"<>|\x00-\x1f]/g, " ").replace(/\s+/g, " ").trim().replace(/[. ]+$/, "").slice(0, 100);
    if(!title || !/^(movie|special)$/.test(kind)) return "";
    var known = identify(title); if(known) return known.title;
    var list = custom(); list.push({ kind:kind, title:title }); MWStore.set("mw_content_titles_v1", list);
    if(FT.ui && FT.ui.ARCS.indexOf(title) < 0) FT.ui.ARCS.push(title);
    return title;
  }
  function identify(raw){
    var k = key(raw).replace(/ arc$/, ""), found = aliases.get(k);
    var user = custom().find(function(x){ return key(x.title) === k; });
    if(!found && user) return { kind:user.kind, title:user.title, id:user.kind + ":" + key(user.title) };
    if(found) return { kind:found[0], title:found[1], id:found[0] + ":" + key(found[1]) };
    var mains = FT.ui && FT.ui.ARCS || [];
    var a = { "wano":"Wano Country", "วาโนะ":"Wano Country", "มารีนฟอร์ด":"Marineford", "marine ford":"Marineford", "arabasta":"Alabasta", "onigashima":"Wano Country", "water seven":"Water 7", "water7":"Water 7", "marineford war":"Marineford", "fishman island":"Fish-Man Island", "sabaody":"Sabaody Archipelago" }[k];
    if(!a) a = mains.find(function(n){ return key(n) === k && !/^(Movies|TV Specials|Filler)$/.test(n) && !aliases.has(key(n)); });

    return a ? { kind:"arc", title:a, id:"arc:" + key(a) } : null;
  }
  function result(x, fixed, why){ return { arc:x.title, title:x.title, kind:x.kind, id:x.id, sure:true, fixed:!!fixed, why:why, folder:"One Piece" + (x.kind === "movie" ? " Movie" : x.kind === "special" ? " Special" : "") + " - " + x.title }; }
  function resolve(c, helpers){
    helpers = helpers || {};
    if(c.organizeKeep) return { arc:"", sure:false, keep:true, why:"ผู้ใช้เลือกให้อยู่ที่เดิม" };
    if(c.arcFixed){ var manual = identify(c.arc); return manual ? result(manual, true, "ผู้ใช้เลือกเอง") : { arc:c.arc || "", sure:false, why:"กรุณาเลือกภาคหรือชื่อมูฟวี่/ตอนพิเศษให้ชัดเจน" }; }
    var values = [], unknown = 0, scenes = c.scenes || [];
    scenes.forEach(function(s){ var raw = s.ai && s.ai.arc, x = identify(raw); if(x) values.push(x); else if(raw && !/^(unknown|none|n\/a|unsure)$/i.test(raw)) unknown++; });
    var ai = c.arcAi || {}, speech = c.speech || {}, extra = [];
    if(ai.arc) extra.push({ raw:ai.arc, sure:ai.sure !== false && !(typeof ai.confidence === "number" && ai.confidence < 0.8) });
    if(speech.arc) extra.push({ raw:speech.arc, sure:speech.sure !== false });
    extra.forEach(function(e){ var x = identify(e.raw); if(x && e.sure) values.push(x); else unknown++; });
    var ids = new Set(values.map(function(x){ return x.id; }));
    if(ids.size > 1) return { arc:"", sure:false, why:"พบหลายภาค/มูฟวี่/ตอนพิเศษปนกัน" };
    // Generic Movies / TV Specials do not identify a destination, even alongside a main arc.
    if(unknown) return { arc:"", sure:false, why:"ข้อมูลไม่ชัดเจน หรือยังไม่มีชื่อมูฟวี่/ตอนพิเศษ" };
    if(values.length && (extra.some(function(e){ return e.sure; }) || values.length >= Math.max(1, Math.ceil(scenes.length * 0.6)))) {
      var resolved = result(values[0], false, "จากดัชนีภาพ/เสียงที่มีอยู่: " + values[0].title); if(speech.arc && !ai.arc) resolved.by = "speech"; return resolved;
    }
    if(helpers.speech){
      var sp = helpers.speech(c), x = sp && identify(sp.arc);
      if(x && (sp.n >= 2 && !values.length || values.length && x.id === values[0].id)) {
        var resolved = result(x, false, "จากสถานที่ในบทพูดเดิม" + (values.length ? " ตรงกับป้ายภาพ" : "")); resolved.by = "speech"; return resolved;
      }
    }
    return { arc:"", sure:false, why:"ข้อมูลไม่พอหรือไม่มั่นใจ รอผู้ใช้เลือก" };
  }
  window.FT.classification = { resolve:resolve, identify:identify, addTitle:addTitle, titles:catalog.map(function(x){ return x[1]; }).concat(custom().map(function(x){ return x.title; })), catalog:catalog };
})();

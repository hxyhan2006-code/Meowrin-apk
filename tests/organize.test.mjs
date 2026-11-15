import { test } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync, mkdtempSync, writeFileSync, existsSync, mkdirSync, renameSync, readdirSync, statSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';

const code = name => readFileSync(new URL('../' + name, import.meta.url), 'utf8');
function fixture() {
  const temp = mkdtempSync(join(tmpdir(), 'meowrin-organize-'));
  const prefix = '/storage/emulated/0';
  const source = prefix + '/Movies/รอจัด', root = prefix + '/Pictures/Gallery/owner';
  const records = new Map(), events = {}, elements = {}, clips = [], files = [], receipts = new Map();
  let granted = true, failJournal = false, scanCount = 0, moves = 0, beforeMove;
  const element = id => elements[id] ||= { hidden:false, innerHTML:'', textContent:'', className:'', scrollTop:0, addEventListener(n, fn){ this[n] = fn; }, contains(){return false;} };
  const localPath = p => join(temp, p.replace(/^\//, ''));
  const scan = async () => {
    scanCount++; files.length = 0;
    function walk(p) { if(!existsSync(localPath(p))) return; for (const name of readdirSync(localPath(p))) { const path = p + '/' + name, st = statSync(localPath(path)); if(st.isDirectory()) walk(path); else files.push({name, size:st.size, dir:p+'/', album:p.split('/').at(-1), uri:'file://'+path}); } }
    walk(prefix); return {};
  };
  const store = {
    get(k, fallback){ return records.has(k) ? structuredClone(records.get(k)) : fallback; },
    set(k, v){ records.set(k, structuredClone(v)); },
    async setDurable(k, v){ if(failJournal && v.batches?.some(b=>b.items.length)) throw Error('disk full'); this.set(k,v); }
  };
  const M = { async hasAccess(){return {granted};}, async moveStatus({operationId}){return {state:receipts.get(operationId)||'unknown'};},
    async move(x){ if(beforeMove) await beforeMove(x); if(!granted) throw Error('permission denied');
      if(!existsSync(localPath(x.from))) {receipts.set(x.operationId,'failed'); throw Error('source missing');}
      if(existsSync(localPath(x.to))) {receipts.set(x.operationId,'failed'); throw Error('target exists');}
      mkdirSync(dirname(localPath(x.to)), {recursive:true}); renameSync(localPath(x.from), localPath(x.to)); receipts.set(x.operationId,'done'); moves++;
    }
  };
  const U = {lib:()=>clips, clipFor:(name,size)=>clips.find(c=>[c,...(c.aliases||[])].some(x=>x.name===name && x.size===size)), esc:s=>String(s).replaceAll('<','&lt;'), queueInfo:()=>queue, wake:async()=>{}, ARCS:['Wano Country','Marineford','Alabasta','Movies','TV Specials','Filler']};
  let queue = {running:false,wait:0,errs:0,paused:false};
  const context = vm.createContext({console, setTimeout, clearTimeout, Promise, Set, Map, Date, Math, MWStore:store, MWLocal:{list:()=>files,scan},
    document:{getElementById:element, addEventListener(n,fn){(events[n]||=[]).push(fn);},dispatchEvent(e){(events[e.type]||[]).forEach(f=>f(e));},documentElement:{classList:{toggle(){}}}},
    CustomEvent:class{constructor(type){this.type=type;}}, history:{pushState(){}}, MWDialog:{confirm:async()=>true,alert:async()=>{}},
    Capacitor:{isNativePlatform:()=>true,Plugins:{MediaScan:M,Filesystem:{}},isPluginAvailable:()=>true}, addEventListener(){}, FT:{ui:U,store:{put:async()=>{}},pick:{open(){}}} });
  context.window = context;
  vm.runInContext(code('footage-classification.js'),context);
  U.ARCS.push(...context.FT.classification.titles);
  U.arcOf = c => context.FT.classification.resolve(c);
  vm.runInContext(code('footage-organize.js'), context);
  store.set('mw_org_settings_v2',{mode:'arc',source,root,auto:false});
  function add(name, arcs, fields={}) {
    const c = {id:name,name,size:24,status:'done',scenes:arcs.map(arc=>({ai:{arc}})),...fields};
    clips.push(c); const path = source+'/'+name; mkdirSync(dirname(localPath(path)),{recursive:true}); writeFileSync(localPath(path),Buffer.alloc(c.size,clips.length)); return c;
  }
  return { context,U,store,M,clips,files,source,root,localPath,scan,add,org:context.FT.organize,
    get moves(){return moves;},get scans(){return scanCount;}, set access(v){granted=v;},set failJournal(v){failJournal=v;},set beforeMove(v){beforeMove=v;},
    event(n){context.document.dispatchEvent({type:n});},set queue(v){queue=v;},cleanup(){rmSync(temp,{recursive:true,force:true});} };
}

for (const [name,arc,kind,title] of [['main','Wano','arc','Wano Country'],['film','ฟิล์มเรด','movie','Film Red'],['special','Heart of Gold','special','Heart of Gold']]) {
  test('classification: '+name,()=>{const f=fixture();try {const r=f.U.arcOf({scenes:[{ai:{arc}}]});assert.equal(r.kind,kind);assert.equal(r.arc,title);assert.equal(r.sure,true);}finally{f.cleanup();}});
}
test('mixed, uncertain, generic categories and sparse data remain for review; manual wins',()=>{
  const f=fixture();try {
    for(const c of [{scenes:[{ai:{arc:'Wano'}},{ai:{arc:'Marineford'}}]},{arcAi:{arc:'Movies'}},{arcAi:{arc:'Film Red',sure:false}},{scenes:[{ai:{arc:'Wano'}},{},{},{}]},{scenes:[{ai:{arc:'Episode of Sabo'}},{ai:{arc:'Film Red'}}]},{arcFixed:true,arc:'TV Specials'}]) assert.equal(f.U.arcOf(c).sure,false);
    assert.equal(f.U.arcOf({arcFixed:true,arc:'Marineford',arcAi:{arc:'Film Red'},scenes:[{ai:{arc:'Wano'}}]}).arc,'Marineford');
    assert.equal(f.U.arcOf({scenes:[{ai:{arc:'Episode of Sabo'}}]}).kind,'special');
  }finally{f.cleanup();}
});
test('preview, create albums lazily, future clips reuse album, rescan and undo without loop',async()=>{
  const f=fixture();try{
    f.add('a.mp4',['Wano']); f.add('b.mp4',['Film Red']); f.add('c.mp4',['Heart of Gold']); f.add('mixed.mp4',['Wano','Marineford']);
    await f.scan(); const p=f.org.buildPlan(); assert.equal(p.moves.length,3); assert.equal(p.unsure.length,1); assert.equal(existsSync(f.localPath(f.root)),false);
    await f.org.move(p.moves,'test'); assert.equal(f.moves,3); assert.equal(f.org.buildPlan().moves.length,0);
    assert.equal(f.store.get('mw_org_v1').batches[0].items.length,3);
    f.add('new.mp4',['Wano']); await f.scan(); assert.equal(f.org.buildPlan().moves.length,1); await f.org.move(f.org.buildPlan().moves,'new');
    assert.equal(f.files.filter(x=>x.name==='new.mp4').length,1); assert.equal(f.U.clipFor('new.mp4',24).id,'new.mp4');
    await f.org.undo(); assert.equal(existsSync(f.localPath(f.source+'/new.mp4')),true); assert.equal(f.org.buildPlan().moves.length,0);
    await f.org.undo(); assert.equal(existsSync(f.localPath(f.source+'/a.mp4')),true); assert.equal(f.org.buildPlan().moves.length,0);
  }finally{f.cleanup();}
});
test('scope, locked albums, hidden clips, duplicates and permissions',async()=>{
  const f=fixture();try{
    f.add('a.mp4',['Wano']);f.add('b.mp4',['Film Red']);f.add('hidden.mp4',['Wano'],{hide:true});await f.scan();
    f.store.set('mw_albrules_v1',{state:{'one piece movie - film red':'lock'}}); assert.equal(f.org.buildPlan().moves.length,1);
    const p=f.org.buildPlan().moves; f.access=false;await f.org.move(p,'blocked');assert.equal(f.moves,0);
    f.access=true; const target=p[0].to;mkdirSync(dirname(f.localPath(target)),{recursive:true});writeFileSync(f.localPath(target),'existing');
    await f.org.move(p,'duplicate');assert.equal(f.moves,0);assert.match(f.store.get('mw_org_v1').errors[0].error,/target exists/);assert.equal(readFileSync(f.localPath(target),'utf8'),'existing');
    const pref=f.store.get('mw_org_settings_v2');pref.source=f.source+'/other';f.store.set('mw_org_settings_v2',pref);assert.equal(f.org.buildPlan().moves.length,0);
  }finally{f.cleanup();}
});
test('selected plan remains fixed when classification changes during a batch',async()=>{
  const f=fixture();try{
    f.add('a.mp4',['Wano']);const b=f.add('b.mp4',['Marineford']);await f.scan();const list=f.org.buildPlan().moves;
    f.beforeMove=async()=>{b.arc='Film Red';b.arcFixed=true;};await f.org.move(list,'snapshot');assert.equal(f.moves,1);assert.equal(existsSync(f.localPath(f.source+'/b.mp4')),true);
  }finally{f.cleanup();}
});
test('recover native success after journal failure, then undo; undo collision retains history',async()=>{
  const f=fixture();try{
    f.add('a.mp4',['Wano']);await f.scan();const p=f.org.buildPlan().moves;f.failJournal=true;await f.org.move(p,'crash');assert.equal(f.moves,1);assert.ok(f.store.get('mw_org_v1').pending);
    f.failJournal=false;assert.equal(await f.org.recover(),true);assert.equal(f.store.get('mw_org_v1').batches[0].items.length,1);
    writeFileSync(f.localPath(f.source+'/a.mp4'),'different');await f.org.undo();assert.equal(f.store.get('mw_org_v1').batches[0].items.length,1);
    rmSync(f.localPath(f.source+'/a.mp4'));await f.org.undo();assert.equal(existsSync(f.localPath(f.source+'/a.mp4')),true);
  }finally{f.cleanup();}
});
test('legacy album rules and old history remain compatible',async()=>{
  const f=fixture();try{
    const c=f.add('a.mp4',['Wano'],{albAi:{a:'luffy',sure:true,fixed:true}});await f.scan();f.files[0].dir=f.root+'/ยังไม่แยก/';f.files[0].album='ยังไม่แยก';f.files.push({name:'other.mp4',size:2,dir:f.root+'/luffy/',album:'luffy'});
    f.store.set('mw_org_settings_v2',{mode:'rules'});assert.equal(f.org.buildPlan().moves[0].clipId,c.id);assert.equal(f.org.buildPlan().moves[0].toAlbum,'luffy');
  }finally{f.cleanup();}
});
test('automatic organization defaults off and only runs at completed foreground indexing',async()=>{
  const f=fixture();try{
    f.add('a.mp4',['Wano']);await f.scan();f.queue={running:true};f.event('ft:queue');f.queue={running:false,wait:0,errs:0};f.event('ft:queue');await new Promise(r=>setTimeout(r,10));assert.equal(f.moves,0);
    const p=f.store.get('mw_org_settings_v2');p.auto=true;f.store.set('mw_org_settings_v2',p);f.queue={running:true};f.event('ft:queue');f.queue={running:false,wait:0,errs:0};f.event('ft:queue');await new Promise(r=>setTimeout(r,30));assert.equal(f.moves,1);
  }finally{f.cleanup();}
});
test('canonical movie aliases, custom specials and existing alternate album names',async()=>{
 const f=fixture();try{
  assert.equal(f.U.arcOf({arcFixed:true,arc:'ฟิล์มเรด'}).id,f.U.arcOf({arcFixed:true,arc:'Film Red'}).id);
  const custom=f.context.FT.classification.addTitle('special','ตอนพิเศษ: / ทดสอบ');assert.equal(custom,'ตอนพิเศษ ทดสอบ');assert.equal(f.U.arcOf({arcFixed:true,arc:custom}).kind,'special');
  f.add('a.mp4',['Wano']);await f.scan();f.files.push({name:'old.mp4',size:1,dir:f.root+'/One Piece - Wano/',album:'One Piece - Wano'});
  assert.equal(f.org.buildPlan().moves[0].toAlbum,'One Piece - Wano');
  f.store.set('mw_albrules_v1',{state:{'one piece - wano':'lock'}});assert.equal(f.org.buildPlan().moves.length,0);
 }finally{f.cleanup();}
});
test('leftover files are accounted for even when no move or uncertain-review button existed',async()=>{
 const f=fixture();try{
  f.add('hidden.mp4',['Wano'],{hide:true}); f.add('keep.mp4',['Wano'],{organizeKeep:true});
  f.add('placed.mp4',['Wano'],{orgPlaced:{id:'arc:wano country',path:f.root+'/One Piece - Wano Country/placed.mp4'}});
  f.add('locked.mp4',['Wano']); await f.scan();
  f.store.set('mw_albrules_v1',{state:{'รอจัด':'lock'}});const locked=f.org.buildPlan();assert.equal(locked.remaining.length,4);assert.ok(locked.remaining.every(x=>x.status==='locked'&&!x.actionable));
  f.store.set('mw_albrules_v1',{});f.files.push({name:'missing-index.mp4',size:9,dir:f.source+'/',album:'รอจัด'});
  const p=f.org.buildPlan();assert.equal(p.scoped,5);assert.equal(p.moves.length,1);assert.equal(p.unsure.length,0);assert.equal(p.same,0);
  assert.deepEqual(Array.from(p.remaining,x=>x.status),['hidden','keep','placed','no-index']);assert.equal(p.scoped,p.moves.length+p.remaining.length+p.same);
  assert.ok(p.remaining.find(x=>x.name==='placed.mp4').actionable);assert.equal(p.noIdx.length,1);
 }finally{f.cleanup();}
});
test('a second physical copy is not mislabeled as already in its destination after first move',async()=>{
 const f=fixture();try{
  const c=f.add('original.mp4',['Wano']);c.aliases=[{name:'copy.mp4',size:24}];
  mkdirSync(f.localPath(f.source),{recursive:true});writeFileSync(f.localPath(f.source+'/copy.mp4'),Buffer.alloc(24));await f.scan();
  const list=f.org.buildPlan().moves;await f.org.move([list[0]],'first copy');const p=f.org.buildPlan();
  assert.equal(p.moves.length,0);assert.equal(p.same,0);assert.equal(p.remaining.length,1);assert.equal(p.remaining[0].status,'placed');assert.equal(p.remaining[0].clipId,c.id);
 }finally{f.cleanup();}
});

/* Firebase Realtime Database: only lesson state; never send learning records or names. */
window.FirebaseClassroom=(()=>{
 'use strict';
 const config={"apiKey":"AIzaSyApyxQqH1sk3MSmSDTD8hlhataN70fMAQg","authDomain":"nanzan-learning-classroom.firebaseapp.com","databaseURL":"https://nanzan-learning-classroom-default-rtdb.asia-southeast1.firebasedatabase.app","projectId":"nanzan-learning-classroom","storageBucket":"nanzan-learning-classroom.firebasestorage.app","messagingSenderId":"70841657189","appId":"1:70841657189:web:2c867202c42ed0a729a38c"};
 const sdk='https://www.gstatic.com/firebasejs/13.5.1/';
 const latest=new Map();
 let offset=null,started=false;
 function valid(s){return !!s&&s.schema===1&&typeof s.enabled==='boolean'&&Number.isSafeInteger(s.updatedAt)&&s.updatedAt>=0&&Number.isSafeInteger(s.expiresAt)&&(s.enabled?s.expiresAt>s.updatedAt&&s.expiresAt-s.updatedAt<=7200000:s.expiresAt===0)}
 function accept(id,s){
   if(!valid(s))throw Error('invalid lesson state');
   const old=latest.get(id);
   if(old&&(s.updatedAt<old.updatedAt||(s.updatedAt===old.updatedAt&&(s.enabled!==old.enabled||s.expiresAt!==old.expiresAt))))throw Error('stale lesson state');
   latest.set(id,s);return s;
 }
 async function read(id,signal){
   const r=await fetch(config.databaseURL+'/classrooms/'+encodeURIComponent(id)+'.json',{cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer',signal});
   if(!r.ok)throw Error('HTTP '+r.status);
   return {state:accept(id,await r.json()),serverDate:offset!==null?new Date(Date.now()+offset).toUTCString():r.headers.get('date')};
 }
 function watch(id,onData,onFault){
   if(started)return;started=true;
   Promise.all([import(sdk+'firebase-app.js'),import(sdk+'firebase-database.js')]).then(([A,D])=>{
     const db=D.getDatabase(A.initializeApp(config,'classroom-view'));
     let connected=false;
     D.onValue(D.ref(db,'.info/serverTimeOffset'),s=>{const n=s.val();if(Number.isFinite(n))offset=n});
     D.onValue(D.ref(db,'.info/connected'),s=>{if(connected&&s.val()!==true)onFault();connected=s.val()===true});
     D.onValue(D.ref(db,'classrooms/'+id),s=>{try{onData(accept(id,s.val()))}catch{onFault()}},onFault);
   }).catch(()=>{/* The direct Firebase polling path remains active if SDK access is blocked. */});
 }
 return Object.freeze({read,watch});
})();

/* School session gate + device-local named profiles. No learner data is sent to Firebase. */
(()=>{
'use strict';
const BUILD=24, OLD='shakai-tanken-lab-v1', REG=OLD+':players-v1', SELECT=OLD+':selected-v1';
// Firebase Realtime Database is the sole lesson authority.
const REFRESH_MS=5000, LEASE_MS=15000;
const app=document.getElementById('app'), gate=document.getElementById('school-gate');
let registry, player=null, started=false, loading=false, storageError='', phase='checking', lesson=null, checkedAt=0, pending=null, shown='', formError='', foreignWrite=false, saveHook=null, activeQuiz=null;
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const key=id=>OLD+':player:'+id;
function readRegistry(){
 const raw=localStorage.getItem(REG);
 if(raw===null)return {schema:1,players:[],legacyClaimed:false};
 const value=JSON.parse(raw);
 if(value?.schema!==1||!Array.isArray(value.players)||typeof value.legacyClaimed!=='boolean'||value.players.some(p=>!p||typeof p.id!=='string'||!/^[-a-z0-9]+$/.test(p.id)||typeof p.name!=='string'||!p.name.trim())||new Set(value.players.map(p=>p.id)).size!==value.players.length)throw Error('invalid registry');
 return value;
}
function legacy(){
 const raw=localStorage.getItem(OLD);if(raw===null)return null;
 const parsed=JSON.parse(raw);
 if(!parsed||typeof parsed!=='object'||Array.isArray(parsed))throw Error('invalid legacy');
 return raw;
}
function init(){
 try{
   const probe=REG+':probe';localStorage.setItem(probe,'1');localStorage.removeItem(probe);
   registry=readRegistry();const id=sessionStorage.getItem(SELECT);
   player=registry.players.find(p=>p.id===id)||null;
   if(player){const raw=localStorage.getItem(key(player.id));if(raw!==null){const value=JSON.parse(raw);if(!value||typeof value!=='object'||Array.isArray(value))throw Error('invalid record')}}
 }catch(e){storageError='記録を読み込めません。先生に相談してください。記録は消していません。'}
}
function canPlay(){return window.SchoolUpdateAllowed?.()!==false&&!storageError&&!foreignWrite&&!!player&&phase==='open'&&!!lesson&&Date.now()<lesson.expiresAt&&performance.now()-checkedAt<LEASE_MS&&!document.hidden}
function isOpen(){return window.SchoolUpdateAllowed?.()!==false&&!storageError&&!foreignWrite&&phase==='open'&&!!lesson&&Date.now()<lesson.expiresAt&&performance.now()-checkedAt<LEASE_MS&&!document.hidden}
function shell(title,copy,body){
 return '<section class="school-panel" aria-labelledby="school-title"><div class="school-logo"><span>🧭</span><div>社会科たんけんラボ<small>Ver.1.23</small></div></div><h1 id="school-title">'+title+'</h1><p class="school-copy">'+copy+'</p>'+body+'<div class="school-footer"><button type="button" class="school-secondary" data-school="update">↻ アップデート</button><span id="school-update-note" role="status"></span></div></section>';
}
function setGate(content,mode){
 if(shown!==mode){gate.innerHTML=content;shown=mode}
 gate.hidden=false;app.inert=true;app.setAttribute('aria-hidden','true');document.body.classList.add('school-blocked');
}
function refreshUI(){
 if(storageError||foreignWrite){
  setGate(shell('記録を守るために一時停止',esc(storageError||'同じプレイヤーの記録が別のタブで更新されました。そちらを閉じてから、もう一度読み込んでね。'),'<button class="school-primary" data-school="reload">もう一度読み込む</button>'),'storage');return;
 }
 if(!isOpen()){
  const why=phase==='checking'?'先生が授業を始めたか確認しています。':phase==='error'?'通信を確認してね。授業の開始を確認できるまでお休みします。':'先生が授業を始めるまで待ってね。学習のきろくはこの端末に残っているよ。';
  setGate(shell(phase==='checking'?'授業の確認中':'いまは授業時間外です',why,'<button class="school-primary" data-school="retry">授業が始まったか確認</button><p class="school-hint">先生の操作で利用できるようになります。</p>'),'closed:'+phase);return;
 }
 if(!player){
  if(shown==='picker')return;
  try{registry=readRegistry();const old=!registry.legacyClaimed&&legacy()!==null;
    const list=registry.players.length?'<h2>自分の名前をえらぼう</h2><div class="school-players">'+registry.players.map(p=>'<button type="button" class="school-player" data-school="select" data-id="'+esc(p.id)+'"><span>👤</span><strong>'+esc(p.name)+'</strong><span>›</span></button>').join('')+'</div>':'';
    setGate(shell('プレイヤーをえらぼう','自分の名前で学習すると、ポイント・図鑑・きろくが保存されるよ。',list+'<form id="school-name-form"><h2>新しいプレイヤー</h2><label for="school-name">プレイヤー名（ニックネーム）</label><input id="school-name" maxlength="24" required autocomplete="off" placeholder="名前を入力" />'+(old?'<label class="school-import"><input type="checkbox" id="school-import"> この端末の以前の学習記録を引き継ぐ</label><p class="school-hint">以前使っていた人だけが選んでね。元の記録は残します。</p>':'')+'<p id="school-form-error" role="alert"></p><button type="submit" class="school-primary">登録してスタート</button><p class="school-hint">本名でなくても大丈夫。名前はこの端末にだけ保存されます。</p></form>'),'picker');
  }catch(e){storageError='保存済みの記録を確認できません。先生に相談してください。';refreshUI()}
  return;
 }
 if(!started){
  setGate(shell('学習を準備中','少し待ってね。','<p class="school-hint">学習データを読み込んでいます。</p>'),'loading');
  if(!loading){loading=true;const src=document.createElement('script');src.src='app-v1-23.js';src.onload=()=>{loading=false;if(!saveHook){storageError='学習画面を開けません。もう一度読み込んでください。';refreshUI();return}started=true;refreshUI()};src.onerror=()=>{loading=false;storageError='学習データを読み込めません。もう一度読み込んでください。';refreshUI()};document.head.append(src)}
  return;
 }
 shown='';gate.hidden=true;app.inert=false;app.removeAttribute('aria-hidden');document.body.classList.remove('school-blocked');
}
function startPlayer(p){sessionStorage.setItem(SELECT,p.id);player=p;shown='';refreshUI()}
function register(name,claim){
 if(!isOpen()||player)return false;
 name=name.normalize('NFC').trim();
 if(!name||name.length>24||/[\u0000-\u001f\u007f]/.test(name)){formError='1〜24文字で名前を入力してね。';return false}
 try{
  const current=readRegistry();
  if(current.players.some(p=>p.name===name)){formError='同じ名前があるよ。上から選ぶか、別の名前にしてね。';return false}
  if(claim&&current.legacyClaimed){formError='以前の記録はすでに引き継がれています。';return false}
  const raw=claim?legacy():null,id=crypto.randomUUID(),p={id,name};
  if(raw!==null)localStorage.setItem(key(id),raw);
  const next={schema:1,players:[...current.players,p],legacyClaimed:current.legacyClaimed||raw!==null};
  localStorage.setItem(REG,JSON.stringify(next));registry=next;startPlayer(p);return true;
 }catch(e){formError='登録できませんでした。記録を消さずに先生に相談してね。';return false}
}
function select(id){
 if(!isOpen()||player)return;
 try{registry=readRegistry();const found=registry.players.find(p=>p.id===id);if(found){const raw=localStorage.getItem(key(id));if(raw!==null){const data=JSON.parse(raw);if(!data||typeof data!=='object'||Array.isArray(data))throw Error('bad data')}startPlayer(found)}}
 catch(e){storageError='このプレイヤーのきろくが読み込めません。先生に相談してください。';refreshUI()}
}
function validLesson(x){
 return x&&x.schema===1&&typeof x.enabled==='boolean'&&Number.isSafeInteger(x.updatedAt)&&x.updatedAt>=0&&Number.isSafeInteger(x.expiresAt)&&x.expiresAt>=0&&(!x.enabled||(x.expiresAt>x.updatedAt&&x.expiresAt-x.updatedAt<=7200000))&&(!x.enabled?x.expiresAt===0:true)
}
async function request(url){
 const c=new AbortController(), timeout=setTimeout(()=>c.abort(),8000);
 try{const r=await fetch(url+(url.includes('?')?'&':'?')+'t='+Date.now(),{cache:'no-store',credentials:'omit',signal:c.signal});if(!r.ok)throw Error('HTTP '+r.status);return await r.json()}finally{clearTimeout(timeout)}
}
async function check(){
 if(pending)return pending;
 pending=(async()=>{
  try{
   const c=new AbortController(),timer=setTimeout(()=>c.abort(),8000);let x;
   try{x=(await window.FirebaseClassroom.read('shakai-tanken-lab',c.signal)).state}finally{clearTimeout(timer)}
   if(!validLesson(x))throw Error('invalid status');
   // Reject stale responses after newer status was observed; fail closed.
   if(lesson&&x.updatedAt<lesson.updatedAt)throw Error('old status');
   lesson=x;checkedAt=performance.now();phase=x.enabled&&Date.now()<x.expiresAt?'open':'closed';
  }catch(e){phase='error';checkedAt=0}
  finally{pending=null;refreshUI()}
 })();return pending;
}
function switchPlayer(){
 if(!player)return;
 if(activeQuiz?.()&&!window.confirm('ここまでの答えとポイントは保存されます。プレイヤーを切り替えますか？'))return;
 if(saveHook&&saveHook()===false){window.alert('保存できません。先生に相談してください。');return}
 sessionStorage.removeItem(SELECT);location.reload()
}
let updating=false;
function note(s){const el=document.getElementById('school-update-note');if(el)el.textContent=s;const appNote=document.getElementById('school-app-note');if(appNote)appNote.textContent=s}
async function update(){
 if(updating)return;updating=true;note('更新を確認中…');
 try{
  const ver=await request('version.json');if(!ver||!Number.isSafeInteger(ver.build)||ver.build<BUILD)throw Error('invalid version');
  if(ver.build===BUILD){note('最新版（Ver.1.23）です。');await check();return;}
  if(activeQuiz?.()&&!window.confirm('答えとポイントは保存されます。新しい版を読み込みますか？')){note('学習を終えてから更新できます。');return}
  if(saveHook&&saveHook()===false){note('保存できないため更新を中止しました。');return}
  const url=new URL(location.href);url.searchParams.set('v',String(ver.build));url.searchParams.set('refresh',String(Date.now()));location.replace(url.href);
 }catch(e){note('更新を確認できません。通信を確認してね。')}
 finally{updating=false}
}
gate.addEventListener('submit',e=>{if(e.target.id!=='school-name-form')return;e.preventDefault();if(!register(document.getElementById('school-name').value,!!document.getElementById('school-import')?.checked)){const err=document.getElementById('school-form-error');if(err)err.textContent=formError||'授業の開始を確認してね。'}});
gate.addEventListener('click',e=>{const b=e.target.closest('[data-school]');if(!b)return;switch(b.dataset.school){case'retry':check();break;case'update':update();break;case'reload':location.reload();break;case'select':select(b.dataset.id);break}});
window.addEventListener('storage',e=>{
 if(player&&e.key===key(player.id)&&e.newValue!==e.oldValue){foreignWrite=true;refreshUI()}
 if(!player&&e.key===REG&&shown==='picker'){shown='';refreshUI()}
});
document.addEventListener('visibilitychange',()=>{if(document.hidden){phase='checking';refreshUI()}else{phase='checking';refreshUI();check()}});
window.addEventListener('pageshow',e=>{if(e.persisted){phase='checking';refreshUI();check()}});
init();
window.ShakaiSchool=Object.freeze({
 get storageKey(){return player?key(player.id):null},get name(){return player?.name||''},
 canPlay, switchPlayer, update, storageFailed(){storageError='学習記録を保存できません。先生に相談してください。';refreshUI()}, attach(save,isQuiz){saveHook=save;activeQuiz=isQuiz}
});
refreshUI();check();
window.FirebaseClassroom?.watch('shakai-tanken-lab',x=>{if(!x.enabled){lesson=x;checkedAt=performance.now();phase='closed';refreshUI()}else check()},()=>{phase='error';checkedAt=0;refreshUI()});
setInterval(check,REFRESH_MS);setInterval(()=>{if(phase==='open'&&!isOpen()){phase='closed';refreshUI()}},1000);

/* 学校版共通・強制自動更新 v1（家庭版URLでは実行しない） */
function installSchoolAutoUpdate({id,entry,revision,save,canReload=()=>true}){
 const base='https://mizukosi-spec.github.io/'+id+'/';
 const route=new URL(base), current=new URL(location.href);
 if(current.origin!==route.origin||!(current.pathname===route.pathname+(entry==='index.html'?'':entry)||current.pathname===route.pathname+entry))return;
 const manifest=new URL('school-update.json',base), key='nanzan.school.update.attempt.'+id+'.'+entry;
 const POLL=5000,LEASE=15000;
 let ready=false,lastGood=0,request=null,serial=0,required=revision,reloading=false,reason='checking',attempted=0;
 const panel=document.createElement('dialog');panel.id='school-auto-update-dialog';panel.setAttribute('aria-labelledby','school-auto-update-title');
 panel.style.cssText='position:fixed;inset:0;margin:auto;width:min(92vw,480px);max-height:90vh;box-sizing:border-box;padding:28px;border:1px solid #b9cddf;border-radius:20px;background:#fff;color:#23405a;text-align:center;font:16px/1.65 system-ui,sans-serif;z-index:2147483647;box-shadow:0 15px 70px #1238';
 const title=document.createElement('h2');title.id='school-auto-update-title';title.style.cssText='font-size:clamp(22px,5vw,30px);margin:0 0 10px';
 const desc=document.createElement('p');desc.setAttribute('role','status');
 const retry=document.createElement('button');retry.type='button';retry.textContent='もう一度確認';retry.style.cssText='margin-top:12px;min-height:48px;width:100%;border:0;border-radius:10px;background:#23598c;color:white;font:inherit;font-weight:bold;padding:10px;cursor:pointer';
 panel.append(title,desc,retry);document.body.append(panel);
 const backdrop=document.createElement('style');backdrop.textContent='#school-auto-update-dialog::backdrop{background:#142e46e6}#school-auto-update-dialog:not([open]){display:none!important}';document.head.append(backdrop);
 function active(){return ready&&!reloading&&required<=revision&&!document.hidden&&navigator.onLine!==false&&performance.now()-lastGood<LEASE}
 function show(why){
  ready=false;reason=why;
  const content={checking:['最新版を確認中','少し待ってね。学習記録はこの端末に残ります。'],network:['最新版を確認できません','インターネット接続を確認してね。確認できるまで学習はお休みです。'],update:['新しいバージョンに更新中','学習記録を保存して、最新の画面を開きます。'],waiting:['最新版の配信を待っています','少し時間がかかっています。自動で確認を続けます。'],save:['学習記録を守るため停止しました','記録を保存できませんでした。記録を消さず、先生に相談してください。'],busy:['最新版への切り替えを待っています','処理が完了してから自動で確認します。']}[why];
  title.textContent=content[0];desc.textContent=content[1];retry.hidden=why==='update'||why==='checking';
  if(!panel.open){try{panel.showModal()}catch{panel.setAttribute('open','');panel.style.boxShadow='0 0 0 100vmax #142e46e6'}}
 }
 function hide(){if(panel.open){try{panel.close()}catch{panel.removeAttribute('open')}}}
 function cancel(e){e.preventDefault()};panel.addEventListener('cancel',cancel);
 // Capture before document-level game handlers, including keyboard and touch shortcuts.
 for(const name of ['click','pointerdown','pointerup','touchstart','touchend','keydown','keyup','submit','input','change','wheel']){
  window.addEventListener(name,e=>{if(active())return;if(e.target===retry&&name==='click'){e.preventDefault();e.stopImmediatePropagation();check(true);return}
   if(e.target===retry&&['pointerdown','pointerup','touchstart','touchend','keydown','keyup'].includes(name)){e.stopImmediatePropagation();return}
   if(e.cancelable)e.preventDefault();e.stopImmediatePropagation();
   if(!document.hidden&&reason==='checking'&&!request)show('checking');
  },{capture:true,passive:false});
 }
 function getAttempt(){try{const x=JSON.parse(sessionStorage.getItem(key)||'null');return x&&Number.isSafeInteger(x.revision)&&Number.isFinite(x.at)?x:null}catch{return null}}
 function rememberAttempt(){try{sessionStorage.setItem(key,JSON.stringify({revision:required,at:Date.now()}));return true}catch{return false}}
 function forgetAttempt(){try{sessionStorage.removeItem(key)}catch{}}
 function reload(){
  if(reloading||document.hidden)return;
  if(document.documentElement?.dataset.schoolHolidayGate){show('waiting');return}
  if(!canReload()){show('busy');return}
  const previous=getAttempt();if((previous&&previous.revision>=required&&Date.now()-previous.at<30000)||performance.now()-attempted<1000&&attempted>0){show('waiting');return}
  show('update');
  try{if(save()!==true){show('save');return}}catch{show('save');return}
  if(!rememberAttempt()){show('save');return} // Never enter an unbounded reload loop without session storage.
  reloading=true;attempted=performance.now();
  const next=new URL(location.href);next.searchParams.set('schoolRevision',String(required));next.searchParams.set('schoolReload',String(Date.now()));
  setTimeout(()=>{if(document.documentElement?.dataset.schoolHolidayGate){reloading=false;show('waiting');return}try{location.replace(next.href)}catch{reloading=false;show('waiting')}},350);
  setTimeout(()=>{if(reloading){reloading=false;show('waiting')}},10000);
 }
 async function check(block=false){
  if(document.hidden||reloading)return;
  if(block){ready=false;show('checking');if(request){serial++;request.abort();request=null}}
  if(request)return;
  if(navigator.onLine===false){show('network');return}
  const ctrl=new AbortController(),token=++serial;request=ctrl;const timeout=setTimeout(()=>ctrl.abort(),6500);
  try{
   const url=new URL(manifest);url.searchParams.set('t',String(Date.now()));
   const r=await fetch(url.href,{cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer',signal:ctrl.signal});
   if(!r.ok)throw Error('release HTTP '+r.status);
   const info=await r.json(),v=info?.entries?.[entry];
   if(info?.schema!==1||info.school!==id||!Number.isSafeInteger(v)||v<1||v<revision)throw Error('invalid release');
   if(token!==serial||document.hidden)return;
   required=Math.max(required,v);
   if(required>revision){ready=false;reload();return}
   lastGood=performance.now();ready=true;reason='ready';forgetAttempt();hide();
  }catch{if(token===serial&&!document.hidden&&(required>revision||!active()))show(required>revision?'waiting':'network')}
  finally{clearTimeout(timeout);if(token===serial)request=null}
 }
 required=Math.max(required,getAttempt()?.revision||revision);
 window.SchoolUpdateAllowed=active;
 window.SchoolUpdateCheck=()=>check(true);
 window.addEventListener('offline',()=>{serial++;request?.abort();request=null;show('network')});
 window.addEventListener('online',()=>check(true));
 document.addEventListener('visibilitychange',()=>{if(document.hidden){ready=false;serial++;request?.abort();request=null}else check(true)});
 window.addEventListener('pageshow',e=>{if(e.persisted)check(true)});
 window.addEventListener('focus',()=>{if(!document.hidden&&!active())check(true)});
 setInterval(()=>{if(!document.hidden){if(!active()&&required<=revision&&reason==='ready')show('network');check()}},POLL);
 show('checking');check();
}

installSchoolAutoUpdate({id:"shakai-tanken-lab",entry:"index.html",revision:1,save:()=>!storageError&&!foreignWrite&&(!saveHook||saveHook()!==false),canReload:()=>true});
})();

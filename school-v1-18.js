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
const BUILD=19, OLD='shakai-tanken-lab-v1', REG=OLD+':players-v1', SELECT=OLD+':selected-v1';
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
function canPlay(){return !storageError&&!foreignWrite&&!!player&&phase==='open'&&!!lesson&&Date.now()<lesson.expiresAt&&performance.now()-checkedAt<LEASE_MS&&!document.hidden}
function isOpen(){return !storageError&&!foreignWrite&&phase==='open'&&!!lesson&&Date.now()<lesson.expiresAt&&performance.now()-checkedAt<LEASE_MS&&!document.hidden}
function shell(title,copy,body){
 return '<section class="school-panel" aria-labelledby="school-title"><div class="school-logo"><span>🧭</span><div>社会科たんけんラボ<small>Ver.1.18</small></div></div><h1 id="school-title">'+title+'</h1><p class="school-copy">'+copy+'</p>'+body+'<div class="school-footer"><button type="button" class="school-secondary" data-school="update">↻ アップデート</button><span id="school-update-note" role="status"></span></div></section>';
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
  if(!loading){loading=true;const src=document.createElement('script');src.src='app-v1-18.js';src.onload=()=>{loading=false;if(!saveHook){storageError='学習画面を開けません。もう一度読み込んでください。';refreshUI();return}started=true;refreshUI()};src.onerror=()=>{loading=false;storageError='学習データを読み込めません。もう一度読み込んでください。';refreshUI()};document.head.append(src)}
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
  if(ver.build===BUILD){note('最新版（Ver.1.18）です。');await check();return;}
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
})();

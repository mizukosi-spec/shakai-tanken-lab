(()=>{
'use strict';
const $=id=>document.getElementById(id), app=$('app');
const school=window.ShakaiSchool; if(!school?.storageKey)return;
const STORAGE=school.storageKey;
const unitMap=Object.fromEntries(UNITS.map(u=>[u.id,u])), questionMap=Object.fromEntries([...QUESTIONS,...ADVENTURE.newQuestions,...RANK_QUESTIONS,...QUEST_DATA.questions,...RAIL_DATA.questions,...LAB_DATA.questions,...STORY_DATA.questions,...INDUSTRY_DATA.questions,...DISASTER_TOWN.questions,...REGION_DATA.questions,...CURATOR_DATA.questions].map(q=>[q.id,q]));
const fresh=()=>({points:0,answered:0,correct:0,sessions:0,perfect:0,days:{},q:{},history:[],badges:[]});
let state=fresh(),storageOK=true,growthReady=false;
try{const x=localStorage.getItem(STORAGE);if(x){let y=JSON.parse(x);state={...fresh(),...y};}}catch(e){storageOK=false}
let view='home',grade='all',count=10,difficulty='all',config=null,session=null,result=null,monthOffset=0,modal=false,cardOverlay=null,cardReturnFocus=null;
const dayKey=(date=new Date())=>[date.getFullYear(),String(date.getMonth()+1).padStart(2,'0'),String(date.getDate()).padStart(2,'0')].join('-');
const save=()=>{try{if(growthReady){planSync();growthSync();baseSync();}localStorage.setItem(STORAGE,JSON.stringify(state));storageOK=true;return true}catch(e){storageOK=false;school.storageFailed?.();return false}};
const levels={1:'初級',2:'中級',3:'上級'};
const levelLabels={all:'全難易度',auto:'おまかせ',...levels};
const fmt=n=>(n||0).toLocaleString('ja-JP');
const shuffle=xs=>{const a=[...xs];for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
const esc=s=>String(s).replace(/[&<>"']/g,v=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[v]));
const totalFor=u=>QUESTIONS.filter(q=>q.unit===u).length;
const mastered=u=>QUESTIONS.filter(q=>(!u||q.unit===u)&&state.q[q.id]?.last===true).length;
const missed=()=>[...QUESTIONS,...ADVENTURE.newQuestions,...RANK_QUESTIONS.filter(q=>rankFor(q.cardId)>=3),...QUEST_DATA.questions.filter(q=>advStatus(q.pref)>0),...RAIL_DATA.questions,...LAB_DATA.questions,...STORY_DATA.questions,...INDUSTRY_DATA.questions,...DISASTER_TOWN.questions,...REGION_DATA.questions,...CURATOR_DATA.questions].filter(q=>state.q[q.id]?.last===false);
const percent=(n,d)=>d?Math.round(100*n/d):0;
const bar=(n,d,color)=>'<div class="bar"><div style="width:'+Math.min(100,percent(n,d))+'%;'+(color?'background:'+color:'')+'"></div></div>';
const navs=[['home','🏠','ホーム'],['units','🧭','単元をえらぶ'],['adventure','🗾','全国たんけん'],['review','🔁','苦手を復習'],['records','📈','学習きろく'],['badges','🏅','探検バッジ'],['quests','📬','依頼所'],['museum','🏛️','マイ博物館'],['rail','🚆','鉄道の旅'],['lab','🔎','資料読み取り'],['spaced','🌱','きょうの復習'],['story','📖','全国ストーリー'],['industry','🏭','産業シミュレーション'],['disasterTown','🛡️','防災まちづくり'],['growth','🌟','冒険者育成'],['base','🏘️','基地発展'],['region','🤝','地域課題'],['curator','🏛️','博物館経営'],['planner','📒','マイ学習計画'],['mastery','🌳','知識の樹']];
const RANK_NAMES=['未発見','ブロンズ','シルバー','ゴールド','レインボー'];
const badgeDefs=[
 ['first','🐣','はじめの一歩','1回クイズを完了',()=>state.sessions,1],
 ['ten','🌟','知識のたね','10問正解',()=>state.correct,10],
 ['fifty','🧭','探検隊のなかま','50問正解',()=>state.correct,50],
 ['hundred','🚩','社会科たんけん隊長','100問正解',()=>state.correct,100],
 ['perfect','🏆','パーフェクト！','1回満点',()=>state.perfect,1],
 ['days','📅','こつこつ探検家','3日間学習（通算）',()=>Object.keys(state.days).length,3],
 ['days10','☀️','学びの旅人','10日間学習（通算）',()=>Object.keys(state.days).length,10],
 ['all','🎓','社会科マスター','全問題で直近正解',()=>mastered(),QUESTIONS.length],
 ...UNITS.map(u=>['unit-'+u.id,u.icon,u.title+'マスター','この単元の全問題で直近正解',()=>mastered(u.id),totalFor(u.id)]),...advBadgeDefs(),...rankBadgeDefs(),...questBadgeDefs(),...railBadgeDefs(),...storyBadgeDefs(),...simBadgeDefs(),...defBadgeDefs(),['lab-first','🔎','資料探検はじめの一歩','1資料 全問正解',()=>labCount(),1],['lab-ten','📚','資料読み取り名人','10資料 全問正解',()=>labCount(),10],['lab-all','🏛️','資料読み取りマスター','120資料 全問正解',()=>labCount(),120],['spaced-ten','🌱','苦手を力に','10問の苦手から回復',()=>LAB_REVIEW.init(state).recovered,10],['curator-first','🏛️','はじめての学芸員','1企画展を開催',()=>cmCount(),1],['curator-10','🏛️','地域学芸員','10企画展を開催',()=>cmCount(),10],['curator-all','🏛️','全国学芸員マスター','59企画展を開催',()=>cmCount(),59],['plan-first','📒','はじめての学習計画','1日計画達成',()=>planCount(),1],['plan-five','📒','自分のペースで','5日計画達成（通算）',()=>planCount(),5],['plan-twenty','📒','学びの計画名人','20日計画達成（通算）',()=>planCount(),20],...mtBadgeDefs()
];
function updateBadges(){const newOnes=[];badgeDefs.forEach(([id,icon,title,desc,fn,goal])=>{if(fn()>=goal&&!state.badges.includes(id)){state.badges.push(id);newOnes.push(title)}});return newOnes}
function toast(s){const box=$('toast');box.textContent=s;box.classList.add('show');clearTimeout(toast.timer);toast.timer=setTimeout(()=>box.classList.remove('show'),2300)}
function navButton([id,icon,title]){return '<button class="'+(view===id||(id==='adventure'&&['advPref','advCollection','grow'].includes(view))||(id==='quests'&&['questDetail','questRecord'].includes(view))||(id==='museum'&&['museumHall','museumSpecial'].includes(view))||(id==='curator'&&view==='curatorCase')||(id==='rail'&&['railStation','railPassport'].includes(view))||(id==='lab'&&view==='labDetail')||(id==='story'&&['storyChapter','storyPref','storyRoute'].includes(view))||(id==='industry'&&view==='industryCase')||(id==='disasterTown'&&view==='disasterCase')?'active':'')+'" data-act="nav" data-val="'+id+'"><i>'+icon+'</i><span>'+title+'</span></button>'}
function render(){
 const quiz=view==='quiz';document.body.classList.toggle('world-calm',worldProfile().calm);document.body.classList.toggle('quiz-mode',quiz);document.body.classList.toggle('card-modal-open',!!cardOverlay);
 app.innerHTML='<div class="layout"'+(cardOverlay?' inert aria-hidden="true"':'')+'><aside class="side"><button class="brand" data-act="nav" data-val="home"><span class="brand-mark">🧭</span><span><strong>社会科<br>たんけんラボ</strong><small>小学3〜5年生・Ver.1.23</small></span></button><nav class="nav" aria-label="メニュー">'+navs.map(navButton).join('')+'</nav><div class="sidefoot"><div class="world-side-person">'+worldSprite(worldHero())+'<span>'+(worldProfile().character?worldName(worldHero())+' Lv.'+growthLevel():'主人公を選ぼう')+'</span></div><div class="pointbox"><div class="coin">⭐</div><div><span>たんけんポイント</span><strong>'+fmt(state.points)+'</strong><span>PT</span></div></div><p>自分のペースで、<br>楽しく学ぼう！</p></div></aside><main class="main"><div class="mobile-brand"><span class="brand-mark">🧭</span> 社会科たんけんラボ <small class="app-version">Ver.1.23</small></div>'+(quiz?'':'<div class="school-toolbar"><span class="world-profile-icon">'+worldSprite(worldHero())+'<strong>'+esc(school.name)+'</strong></span><div><button data-act="schoolSwitch">名前を切り替える</button><button data-act="schoolUpdate">↻ アップデート</button></div><small id="school-app-note" role="status"></small></div>')+page()+'</main><nav class="bottom" aria-label="メニュー">'+[navs[0],navs[1],navs[2],navs[6],navs[4],navs[5]].map(navButton).join('')+'</nav></div>';
 if(modal)renderModal();
 if(cardOverlay)renderCardOverlay();
 drawLines();drawAdventure();drawRail();labDrawGeo();
}
function pageHeader(title,sub){return '<header class="top"><div><h1>'+title+'</h1><p>'+sub+'</p></div><div class="counter" aria-label="たんけんポイント">⭐ '+fmt(state.points)+' PT</div></header>'+worldGuide()+planReturn()}
function unitList(){let us=UNITS.filter(u=>grade==='all'||u.grade===Number(grade));return '<section><div class="section-head"><h2>単元をえらぼう</h2><div class="grade-tabs" role="group" aria-label="学年">'+[['all','すべて'],['3','3年生'],['4','4年生'],['5','5年生']].map(([v,t])=>'<button data-act="grade" data-val="'+v+'" class="'+(grade===v?'active':'')+'" aria-pressed="'+(grade===v)+'">'+t+'</button>').join('')+'</div></div><div class="unit-grid">'+us.map(u=>{const n=mastered(u.id),d=totalFor(u.id);return '<button class="unit" data-act="unit" data-val="'+u.id+'"><div class="unit-top"><div class="unit-icon" style="background:'+u.color+'20">'+u.icon+'</div><div><h3>'+u.title+'</h3><small>'+u.desc+'</small></div></div><div class="unit-meta"><span class="tag">'+u.grade+'年</span><strong>できた '+n+' / '+d+'問</strong></div>'+bar(n,d,u.color)+'</button>'}).join('')+'</div></section>'}
function home(){return '<a class="nanzan-portal-return" href="'+("https://mizukosi-spec.github.io/nanzan-learning-"+(location.hostname==="mizukosi-spec.github.io"?(location.pathname.split("/")[1]||"").endsWith("-home")?"home":"school":"school")+"/")+'" style="display:inline-flex;align-items:center;justify-content:center;gap:6px;min-height:44px;box-sizing:border-box;padding:9px 14px;margin:4px 0 10px;border:2px solid #315b67;border-radius:12px;background:#fff;color:#214b58;font-size:14px;font-weight:700;line-height:1.3;text-decoration:none;white-space:nowrap;vertical-align:middle;max-width:100%">← ポータルへ戻る</a>'+worldHome()}
function filteredPool(c=config){return ['all','auto'].includes(difficulty)?c.pool:c.pool.filter(q=>q.level===Number(difficulty))}
function countChoices(length){if(!length)return [];const raw=[5,10,20,50,100].filter(n=>n<=length);if(length<=100&&!raw.includes(length))raw.push(length);return raw.sort((a,b)=>a-b)}
function fitCount(){const choices=countChoices(filteredPool().length);if(!choices.includes(count))count=choices.filter(n=>n<=count).at(-1)||choices[0]||0}
function choose(){
 const c=config,pool=filteredPool(),choices=countChoices(pool.length);
 const ds=['all','auto','1','2','3'];
 return pageHeader('チャレンジの準備','難易度と問題数をえらぼう')+'<section class="choose panel"><h2>'+c.icon+' '+c.title+'</h2><p class="muted">'+c.desc+'</p><p class="choose-label">難易度をえらぶ</p><div class="segments difficulty-options">'+ds.map(l=>{const n=l==='all'||l==='auto'?c.pool.length:c.pool.filter(q=>q.level===Number(l)).length;return '<button class="'+(difficulty===l?'active':'')+'" aria-pressed="'+(difficulty===l)+'" data-act="difficulty" data-val="'+l+'" '+(!n?'disabled':'')+'>'+levelLabels[l]+'<small>'+fmt(n)+'問</small></button>'}).join('')+'</div>'+(difficulty==='auto'?'<p class="notice">きろくに合わせて難易度を調節し、苦手な問題と新しい問題を出すよ。</p>':'')+'<p class="choose-label">何問チャレンジする？</p><div class="segments count-options">'+choices.map(n=>'<button class="'+(count===n?'active':'')+'" aria-pressed="'+(count===n)+'" data-act="count" data-val="'+n+'">'+n+'問'+(n===pool.length?' <small>ぜんぶ</small>':'')+'</button>').join('')+'</div><p class="muted">正解すると10ポイント。最後まで終えると20ポイント！<br>時間制限はないよ。じっくり考えてね。</p><div class="actions"><button class="secondary" data-act="nav" data-val="'+c.back+'">もどる</button><button class="primary" data-act="start" '+(!pool.length?'disabled':'')+'>クイズをはじめる</button></div></section>'
}
function material(m){
 if(!m)return '';
 if(m.type==='lab')return labRenderMaterial(m.id);
 if(typeof m==='string'){
  const parts=m.split(';'),rows=parts.slice(1,-1).map(r=>{let [label,val]=r.split(',');return [label,Number(val)]});
  return material({type:'bar',title:parts.at(-1),unit:'',rows,note:'練習用の架空資料'});
 }
 const rows=m.rows, note='<p class="material-note">'+esc(m.note||'練習用資料')+'</p>', title='<h3 class="material-title">'+esc(m.title)+(m.unit?'（単位：'+esc(m.unit)+'）':'')+'</h3>';
 if(m.type==='picture'){return '<div class="material">'+title+'<img class="quest-material-picture" src="'+esc(cardAsset(m.cardId))+'" alt="'+esc(m.alt)+'" width="304" height="304">'+note+'</div>';}
 if(m.type==='map'){
  return '<div class="material">'+title+'<div class="map-orient">↑ 北</div><div class="mini-map" style="grid-template-columns:repeat('+rows[0].length+',1fr)">'+rows.flat().map(x=>'<div>'+esc(x)+'</div>').join('')+'</div>'+note+'</div>';
 }
 if(m.type==='flow'){
  return '<div class="material">'+title+'<div class="flow-diagram">'+rows.map((x,i)=>'<div class="flow-step"><span>'+String(i+1)+'</span><strong>'+esc(x)+'</strong></div>').join('')+'</div>'+note+'</div>';
 }
 const max=Math.max(...rows.map(r=>r[1]),1),total=rows.reduce((n,r)=>n+r[1],0), colors=['#238278','#d28d36','#497db1','#9b70b0'];
 let body='';
 if(m.type==='table'){
  body='<table class="data-table"><thead><tr><th scope="col">項目</th><th scope="col">数値'+(m.unit?'（'+esc(m.unit)+'）':'')+'</th></tr></thead><tbody>'+rows.map(([l,v])=>'<tr><th scope="row">'+esc(l)+'</th><td>'+fmt(v)+'</td></tr>').join('')+'</tbody></table>';
 }else if(m.type==='band'){
  body='<div class="band-chart" aria-hidden="true">'+rows.map(([l,v],i)=>'<div style="width:'+(v/total*100)+'%;background:'+colors[i]+'">'+Math.round(v/total*100)+'%</div>').join('')+'</div><div class="chart-legend">'+rows.map(([l,v],i)=>'<div><span style="background:'+colors[i]+'"></span>'+esc(l)+'：'+fmt(v)+esc(m.unit||'')+'</div>').join('')+'</div>';
 }else if(m.type==='line'){
  const top=Math.ceil(max/10)*10||max, pos=rows.map(([l,v],i)=>[i/(rows.length-1)*100,100-v/top*100]);
  body='<div class="line-chart" role="img" aria-label="'+esc(rows.map(([l,v])=>l+' '+v+m.unit).join('、'))+'"><div class="line-y"><span>'+fmt(top)+'</span><span>'+fmt(top/2)+'</span><span>0</span></div><div class="line-plot"><div class="line-mid"></div>'+pos.slice(0,-1).map(([x,y],i)=>{const [nx,ny]=pos[i+1];return '<div class="line-segment" data-x="'+x+'" data-y="'+y+'" data-nx="'+nx+'" data-ny="'+ny+'"></div>'}).join('')+pos.map(([x,y],i)=>'<div class="line-dot" style="left:'+x+'%;top:'+y+'%"><span>'+fmt(rows[i][1])+'</span></div>').join('')+'</div><div></div><div class="line-labels">'+rows.map(([l])=>'<span>'+esc(l)+'</span>').join('')+'</div></div>';
 }else{
  body=rows.map(([l,v])=>'<div class="mat-row"><strong>'+esc(l)+'</strong><div class="mat-track"><div style="width:'+(100*v/max)+'%"></div></div><strong>'+fmt(v)+'</strong></div>').join('');
 }
 return '<div class="material">'+title+body+note+'</div>';
}
function drawLines(){
 document.querySelectorAll('.line-plot').forEach(plot=>{
  const w=plot.clientWidth,h=plot.clientHeight;
  if(!w||!h)return;
  plot.querySelectorAll('.line-segment').forEach(el=>{const {x,y,nx,ny}=el.dataset,dx=(Number(nx)-Number(x))*w/100,dy=(Number(ny)-Number(y))*h/100;
  el.style.left=x+'%';el.style.top=y+'%';el.style.width=Math.hypot(dx,dy)+'px';el.style.transform='rotate('+Math.atan2(dy,dx)+'rad)';});
 });
}
function quiz(){let s=session,q=s.items[s.index],u=unitMap[q.unit],a=s.answers[s.index];return '<div class="quiz-wrap"><header class="quiz-head"><button class="secondary" data-act="quit">✕ やめる</button><div class="quiz-progress"><p><span>'+esc(s.title)+'</span><span>'+ (s.index+1)+' / '+s.items.length+'問</span></p>'+bar(s.index+(a?1:0),s.items.length)+'</div><span class="counter">⭐ '+s.points+' PT</span></header>'+worldQuizGuide(a)+railRideProgress(s)+'<section class="panel quiz-card"><div class="qcategor"><span>'+u.icon+'</span>'+u.grade+'年・'+u.title+' <span class="diff-label level-'+q.level+'">'+(q.questId?'依頼の中心問題':q.cardId?'カード専用応用':q.id.startsWith('rail-')?'交通・路線図':q.id.startsWith('story-')?'物語の考える問題':q.id.startsWith('sim-')?'産業の振り返り':q.id.startsWith('def-')?'防災の振り返り':levels[q.level])+'</span></div><h2 class="question">'+esc(q.q)+'</h2>'+material(q.material)+'<div class="answers" role="group" aria-label="答えをえらぶ">'+q.order.map((opt,i)=>{let cl=a?(opt===q.correct?'right':(opt===a.choice?'wrong':'faded')):'';let icon=a?(opt===q.correct?'✓':(opt===a.choice?'！':i+1)):i+1;return '<button class="answer '+cl+'" data-act="answer" data-val="'+i+'" '+(a?'disabled':'')+'><span class="answer-key">'+icon+'</span><span>'+esc(opt)+'</span></button>'}).join('')+'</div>'+(a?'<div class="feedback '+(a.ok?'':'try')+'" role="status"><h3>'+(a.ok?'✨ 正解！ +10 PT':'💡 おしい！ 答えは「'+esc(q.correct)+'」')+'</h3><p>'+esc(q.ex)+'</p>'+(a.rankUps?.length?'<p class="rank-feedback">'+a.rankUps.map(e=>RANK_NAMES[e.rank]+'にランクアップ！ +'+e.reward+' PT').join('、')+'</p>':'')+(a.baseGain>0?'<p class="rank-feedback">基地が '+a.baseGain+' 段階発展！'+(a.baseRankUp?'　基地ランク '+baseRank()+' にアップ！':'')+'</p>':'')+(q.source?'<p class="source-note"><a target="_blank" rel="noopener noreferrer" href="'+esc(q.source[1])+'">参照：'+esc(q.source[0])+'</a></p>':'')+'</div><button class="primary next" data-act="next">'+(s.index===s.items.length-1?'結果を見る':'次の問題へ')+'</button>':'<p class="quiz-help">正しいと思う答えをタッチしてね。</p>')+'</section></div>'}
function resultPage(){const r=result,n=r.answers.filter(a=>a.ok).length,w=r.answers.filter(a=>!a.ok),total=r.items.length;return '<section class="result panel">' +worldResultArt()+planReturn()+(r.mastery?mtButton('nav','mastery','知識の樹に戻る',true):'')+'<div class="medal">'+(n===total?'🏆':n/total>=.7?'🌟':'🧭')+'</div><h2>'+(r.disaster?(r.disaster.certified?'防災ミッション認定！':'振り返りの結果'):r.industry?(r.industry.certified?'産業ミッション認定！':'振り返りの結果'):r.story?(r.story.passed?'物語クリア！':'物語チャレンジの結果'):r.rail?(r.rail.passed?'駅スタンプをゲット！':'鉄道チャレンジおつかれさま！'):r.quest?(r.quest.passed?'依頼クリア！':'依頼おつかれさま！'):n===total?'ぜんぶ正解！ すばらしい！':r.adv?'たんけんおつかれさま！':'チャレンジクリア！')+'</h2><p class="muted">'+esc(r.title)+'・最後までよくがんばったね。</p><div class="score">'+n+' <small>/ '+total+'問 正解</small></div><div class="result-stats"><div class="statcard"><strong>'+percent(n,total)+'%</strong><small>正答率</small></div><div class="statcard"><strong>+'+r.points+' PT</strong><small>ポイント</small></div><div class="statcard"><strong>'+w.length+'問</strong><small>もう一度復習</small></div></div>'+(r.adv?advResult(r,n):'')+questResult(r)+railResult(r)+storyResult(r)+simResult(r)+defResult(r)+rankResult(r)+(r.newBadges.length?'<div class="feedback"><h3>🏅 新しいバッジをゲット！</h3><p>'+r.newBadges.map(esc).join('、')+'</p></div>':'')+'<div class="actions"><button class="secondary" data-act="'+(r.disaster?'defResultBack':r.industry?'simResultBack':r.story?'storyResultBack':'nav')+'" data-val="'+(r.rail?'railStation':r.quest?'questDetail':r.grow?r.grow.back:r.adv?'advPref':r.study?(r.study.type==='lab'?'labDetail':'spaced'):'home')+'">'+(r.disaster?'防災計画に戻る':r.industry?'計画レポートに戻る':r.story?'物語へ戻る':r.rail?'駅のページへ':r.quest?'依頼の詳細へ':r.grow?(r.grow.back==='grow'?'カード育成にもどる':r.grow.back.startsWith('museum')?'展示にもどる':'図鑑にもどる'):r.adv?'県のページへ':r.study?(r.study.type==='lab'?'資料のページへ':'復習予定へ'):'ホーム')+'</button><button class="primary" data-act="'+(r.rail||r.quest||r.story||r.industry||r.disaster?'retry':w.length?'retryWrong':'retry')+'">'+(r.disaster||r.industry?'振り返り2問に再挑戦':r.story?'3問にもう一度挑戦':r.rail?'もう一度チャレンジ':r.quest?'依頼にもう一度挑戦':w.length?'まちがいに再チャレンジ':'もう一度チャレンジ')+'</button></div>'+ (r.rail?'<button class="secondary adv-retry" data-act="nav" data-val="rail">路線図へ戻る</button>':'')+(r.quest?'<button class="secondary adv-retry" data-act="nav" data-val="quests">依頼掲示板へ</button>':'')+(r.adv&&r.adv.kind==='challenge'&&w.length?'<button class="secondary adv-retry" data-act="advStart" data-val="challenge">5問チャレンジをもう一度</button>':'')+((r.baseMission||r.baseDaily)?'<button class="secondary base-result-back" data-act="nav" data-val="base">たんけん基地に戻る</button>':'')+(w.length?'<div class="review-list"><h3>まちがえた問題</h3>'+w.map(a=>'<div class="review-item">'+esc(a.q.q)+'<strong>正解：'+esc(a.q.correct)+'</strong><p>'+esc(a.q.ex)+'</p></div>').join('')+'</div>':'')+'</section>'}
function review(){let m=missed();return pageHeader('まちがい復習','まちがえた問題を、できるようにしよう！')+'<button class="primary lab-start" data-act="nav" data-val="spaced">🌱 きょうの復習・復習予定を見る</button>'+(m.length?'<section class="panel"><h2>🔁 '+m.length+'問が復習まち</h2><p class="muted">直近の答えがまちがいだった問題を出題するよ。正解すると復習リストから消えるよ。</p><button class="primary" style="margin-top:17px;width:100%" data-act="reviewStart">復習をはじめる</button><div class="review-list">'+m.slice(0,40).map(q=>'<div class="review-item"><small class="muted">'+unitMap[q.unit].title+'</small><div>'+esc(q.q)+'</div></div>').join('')+(m.length>40?'<p class="muted">ほか '+(m.length-40)+'問</p>':'')+'</div></section>':'<div class="empty"><div>🌱</div><h2>いまは復習する問題がないよ</h2><p class="muted" style="margin:12px 0">クイズに挑戦すると、ここに復習する問題がたまります。</p><button class="primary" data-act="nav" data-val="home">チャレンジしよう</button></div>')}
function calendar(){let now=new Date();let d=new Date(now.getFullYear(),now.getMonth()+monthOffset,1),year=d.getFullYear(),month=d.getMonth();let len=new Date(year,month+1,0).getDate();let cells=['日','月','火','水','木','金','土'].map(x=>'<div class="dow">'+x+'</div>');for(let i=0;i<d.getDay();i++)cells.push('<div class="blank"></div>');for(let i=1;i<=len;i++){let k=dayKey(new Date(year,month,i));cells.push('<div class="'+(state.days[k]?'done ':'')+(k===dayKey()?'today':'')+'" title="'+(state.days[k]||0)+'問取り組んだ">'+i+'</div>')}return '<div class="section-head"><button class="secondary" data-act="month" data-val="-1" aria-label="前の月">‹</button><strong>'+year+'年 '+(month+1)+'月</strong><button class="secondary" data-act="month" data-val="1" aria-label="次の月" '+(monthOffset===0?'disabled':'')+'>›</button></div><div class="calendar">'+cells.join('')+'</div><p class="notice">緑色：学習した日　　金色のわく：今日</p>'}
function records(){return pageHeader('学習のきろく','昨日の自分より、すこしずつ成長しよう。')+'<div class="stats-grid">'+[['答えた問題',fmt(state.answered)+'問'],['正答率',percent(state.correct,state.answered)+'%'],['学習日数（通算）',Object.keys(state.days).length+'日'],['通常モードでできた問題',mastered()+' / '+QUESTIONS.length],['全国たんけん 直近正解',ADVENTURE.rows.flatMap(p=>p.questions).filter(q=>state.q[q.id]?.last===true).length+' / 470'],['カード専用応用 直近正解',RANK_QUESTIONS.filter(q=>state.q[q.id]?.last===true).length+' / 188'],['全国たんけん依頼',questCount()+' / 235'],['鉄道の旅 駅スタンプ',railCount()+' / 47'],['資料読み取り 全問正解',labCount()+' / 120資料'],['資料読み取り 直近正解',LAB_DATA.questions.filter(q=>state.q[q.id]?.last===true).length+' / 360問'],['物語の知恵のしおり',storyCount()+' / 47'],['ストーリー章クリア',storyChaptersDone()+' / 8'],['鉄道ルート任務',storyRouteCount()+' / 8'],['産業ミッション認定',simCount()+' / 25'],['産業連携した都道府県',simCovered().size+' / 47'],['防災ミッション認定',defCount()+' / 24'],['防災学習チーム',defCovered().size+' / 47']].map(([label,val])=>'<div class="panel"><div class="stat-label">'+label+'</div><div class="big">'+val+'</div></div>').join('')+'</div><div class="records"><section class="panel"><h2>単元別の進みぐあい</h2><p class="notice" style="margin-top:8px">直近の答えが正解の問題数</p>'+UNITS.map(u=>'<div class="record-row"><strong>'+u.icon+' '+u.title+'</strong><small>'+mastered(u.id)+' / '+totalFor(u.id)+'</small>'+bar(mastered(u.id),totalFor(u.id),u.color)+'<div class="level-progress">'+[1,2,3].map(l=>{const p=QUESTIONS.filter(q=>q.unit===u.id&&q.level===l);const n=p.filter(q=>state.q[q.id]?.last===true).length;return '<div><span>'+levels[l]+' '+n+'/'+p.length+'</span>'+bar(n,p.length,u.color)+'</div>'}).join('')+'</div></div>').join('')+'</section><div><section class="panel"><h2 style="margin-bottom:13px">学習カレンダー</h2>'+calendar()+'</section><section class="panel" style="margin-top:15px"><h2>最近のチャレンジ</h2>'+(state.history.length?state.history.slice(0,10).map(h=>'<div class="record-row"><div><strong>'+esc(h.title)+'</strong><p class="muted" style="font-size:.78rem">'+h.date+'</p></div><small>'+h.correct+' / '+h.total+'問</small></div>').join(''):'<p class="muted" style="margin-top:16px">まだ記録はありません。</p>')+'</section></div></div><p class="notice">通常モード：1,500問。全国たんけん：470問（共通94問、新規376問）。カード育成専用応用問題188問。依頼専用応用問題235問。鉄道の旅・交通学習47問。資料読み取りラボ360問（120資料）。物語の新規問題71問。産業の振り返り50問。防災の振り返り48問。合計2,875問。練習用の架空データは明記しています。実際の資料には出典と年代を表示します。<br>学習内容の構成：<a href="https://www.mext.go.jp/content/20230308-mxt_kyoiku02-100002607_003.pdf" target="_blank" rel="noopener noreferrer">文部科学省 小学校学習指導要領解説 社会編</a>。<br>記録はプレイヤーごとにこのブラウザに保存されます。別の端末には自動では引き継がれません。'+(!storageOK?' 現在、このブラウザでは保存できません。':'')+'</p>'}
function badges(){return pageHeader('探検バッジ','学んだ分だけ、バッジがふえるよ！')+'<section class="panel"><h2>🏅 '+state.badges.length+' / '+badgeDefs.length+'個 獲得</h2>'+bar(state.badges.length,badgeDefs.length)+'<div class="badge-grid">'+badgeDefs.map(([id,icon,title,desc,fn,goal])=>{let yes=state.badges.includes(id);return '<div class="badge-card '+(yes?'':'locked')+'"><span class="badge-icon">'+icon+'</span><h3>'+title+'</h3><p>'+desc+'</p>'+(yes?'<div class="unlocked">✓ ゲット！</div>':bar(fn(),goal)+'<p>'+Math.min(fn(),goal)+' / '+goal+'</p>')+'</div>'}).join('')+'</div></section>'}
function page(){switch(view){case'mastery':return mtPage();case'planner':return planPage();case'curator':return cmTabPage();case'curatorCase':return cmCasePage();case'region':return rgPage();case'regionCase':return rgCasePage();case'base':return basePage();case'growth':return growthPage();case'disasterTown':return defHomePage();case'disasterCase':return defCasePage();case'industry':return simHomePage();case'industryCase':return simCasePage();case'story':return storyHomePage();case'storyChapter':return storyChapterPage();case'storyPref':return storyPrefPage();case'storyRoute':return storyRoutePage();case'lab':return labList();case'labDetail':return labDetail();case'spaced':return spacedPage();case'home':return home();case'units':return pageHeader('単元をえらぼう','学年と気になる単元を選んで復習しよう。')+unitList();case'choose':return choose();case'quiz':return quiz();case'result':return resultPage();case'review':return review();case'records':return records();case'badges':return badges();case'adventure':return advHome();case'advPref':return advPref();case'advCollection':return advCollectionPage();case'grow':return growPage();case'quests':return questBoard();case'questDetail':return questDetailPage();case'questRecord':return questRecordPage();case'museum':return museumPage();case'museumHall':return museumHallPage();case'museumSpecial':return museumSpecialPage();case'rail':return railHomePage();case'railStation':return railStationPage();case'railPassport':return railPassportPage();default:return home()}}
function go(v){if(v==='home')planJourney=false;museumPending=null;view=v;modal=false;cardOverlay=null;cardReturnFocus=null;render();window.scrollTo({top:0,behavior:'auto'})}
function prep(c){config=c;difficulty='all';count=10;fitCount();go('choose')}
const DAY=86400000;
function due(q,now=Date.now()){return LAB_REVIEW.due(state,q.id,now);}
function adaptiveTarget(pool){
 const recs=pool.map(q=>state.q[q.id]).filter(Boolean).sort((a,b)=>(b.lastAt||0)-(a.lastAt||0)).slice(0,25);
 if(recs.length<8)return 1;
 const accuracy=recs.filter(r=>r.last).length/recs.length;
 return accuracy>=.82?3:accuracy>=.6?2:1;
}
function selectQuestions(pool,n,balanced=false,mode='all'){
 n=Math.min(pool.length,n);if(!n)return [];
 const target=mode==='auto'?adaptiveTarget(pool):null;
 const now=Date.now();
 function rank(q){let r=state.q[q.id];return r?.last===false?0:!r?1:due(q,now)?2:3}
 function preference(q){return target?Math.abs(q.level-target):0}
 const order=shuffle(pool).sort((a,b)=>rank(a)-rank(b)||preference(a)-preference(b)||((state.q[a.id]?.lastAt||0)-(state.q[b.id]?.lastAt||0))||((state.q[a.id]?.seen||0)-(state.q[b.id]?.seen||0)));
 const out=[],used=new Set(),unitCounts={};
 const add=q=>{if(!used.has(q.id)&&out.length<n){out.push(q);used.add(q.id);unitCounts[q.unit]=(unitCounts[q.unit]||0)+1}};
 function pick(xs,amount){
  // In total challenges, prefer an under-represented unit to mix subjects.
  let available=xs.filter(q=>!used.has(q.id)),added=0;
  while(available.length&&added<amount&&out.length<n){
   let i=0;if(balanced){let min=Math.min(...available.map(q=>unitCounts[q.unit]||0));i=available.findIndex(q=>(unitCounts[q.unit]||0)===min)}
   add(available.splice(i,1)[0]);added++;
  }
 }
 // Separate mistake and spaced-review quotas prevent either from crowding out new material.
 pick(order.filter(q=>rank(q)===0),Math.min(n,Math.ceil(n*.3)));
 pick(order.filter(q=>rank(q)===2),Math.min(n,Math.floor(n*.2)));
 pick(order.filter(q=>rank(q)===1),n);
 pick(order,n);
 return shuffle(out);
}
function begin(pool,title,n,balanced=false,mode='all'){if(!pool.length||!n)return;const items=selectQuestions(pool,n,balanced,mode).map(q=>({...q,order:shuffle(q.opts)}));session={items,title,index:0,answers:[],points:0,pool,balanced,mode,newBadges:[]};go('quiz')}
function answer(i){if(!school.canPlay())return;if(view!=='quiz'||cardOverlay||session.answers[session.index])return;const q=session.items[session.index],choice=q.order[i];if(choice===undefined)return;const ok=choice===q.correct;const priorXP=growthState().xp,priorLv=growthLevel(),priorBase=baseTotal(),priorBaseRank=baseRank();session.answers[session.index]={q,choice,ok};const oldRec=state.q[q.id]?{...state.q[q.id]}:null;growthRecordAnswer(q,ok,oldRec);LAB_REVIEW.record(state,q.id,ok,oldRec);const rec=state.q[q.id]||{seen:0,correct:0,wrong:0};rec.seen++;rec.correct+=ok?1:0;rec.wrong+=ok?0:1;rec.last=ok;rec.streak=ok?(rec.streak||0)+1:0;rec.lastAt=Date.now();state.q[q.id]=rec;baseOnAnswer(q,ok);state.answered++;state.correct+=ok?1:0;state.days[dayKey()]=(state.days[dayKey()]||0)+1;if(ok){state.points+=10;session.points+=10}const got=advOnAnswer(q,ok);const upgrades=rankOnAnswer(q,ok,got);(session.rankUps||(session.rankUps=[])).push(...upgrades);session.answers[session.index].rankUps=upgrades;session.newBadges.push(...updateBadges());persistQuestAttempt(session);persistRailAttempt(session);persistStudyAttempt(session);storyPersist(session);simPersist(session);defPersist(session);save();session.answers[session.index].growthGain=growthState().xp-priorXP;session.answers[session.index].growthLevelUp=growthLevel()>priorLv;session.answers[session.index].baseGain=baseTotal()-priorBase;session.answers[session.index].baseRankUp=baseRank()>priorBaseRank;if(got.length||upgrades.length)cardOverlay={kind:'reward',ids:[...new Set([...got,...upgrades.map(x=>x.id)])],events:Object.fromEntries(upgrades.map(x=>[x.id,x])),index:0};render()}
function next(){if(!school.canPlay())return;if(view!=='quiz'||cardOverlay||!session.answers[session.index])return;if(session.index+1<session.items.length){session.index++;if(session.quest||session.rail||session.study||session.story||session.industry||session.disaster){persistQuestAttempt(session);persistRailAttempt(session);persistStudyAttempt(session);storyPersist(session);simPersist(session);defPersist(session);save()}render();window.scrollTo({top:0,behavior:'auto'});return}state.sessions++;state.points+=20;session.points+=20;const n=session.answers.filter(a=>a.ok).length;if(n===session.items.length)state.perfect++;state.history.unshift({title:session.title,correct:n,total:session.items.length,date:dayKey()});state.history=state.history.slice(0,100);advOnComplete(session,n);questOnComplete(session,n);railOnComplete(session,n);finishStudy(session);storyOnComplete(session,n);simQuizOnComplete(session,n);defQuizOnComplete(session,n);mtFinish(session);session.newBadges.push(...updateBadges());save();result=session;session=null;go('result')}
function renderModal(){let host=document.createElement('div');host.className='modal-back';host.innerHTML='<section class="modal" role="dialog" aria-modal="true" aria-label="学習をやめる"><h2>チャレンジを終わる？</h2><p>ここまでの答えとポイントは保存されるよ。いつでもまたチャレンジできるよ。</p><div class="actions"><button class="secondary" data-act="cancelQuit">つづける</button><button class="primary" data-act="confirmQuit">終わる</button></div></section>';app.append(host)}
app.addEventListener('click',e=>{if(!school.canPlay())return;const b=e.target.closest('[data-act]');if(!b)return;const a=b.dataset.act,v=b.dataset.val;
if(cardOverlay&&!['cardClose','cardNext'].includes(a)&&!(cardOverlay.kind==='detail'&&['growCard','growApp'].includes(a)))return;
switch(a){
case'mtOpen':mtOpen();break;
case'mtTab':mtChangeTab(v);break;
case'mtGrade':if(view==='mastery'&&['all','3','4','5'].includes(v)){mtGrade=v;mtUnit='';mtTopic='all';mtPageIndex=0;render()}break;
case'mtUnit':mtChooseUnit(v);break;
case'mtTopic':if(view==='mastery'&&mtUnit&&(v==='all'||Object.hasOwn(MT_INDEX[mtUnit],v))){mtTopic=v;mtPageIndex=0;render()}break;
case'mtBack':if(view==='mastery'){mtUnit='';mtTopic='all';render()}break;
case'mtListPage':if(view==='mastery'&&mtUnit&&['-1','1'].includes(v)){mtPageIndex=Math.max(0,Math.min(Math.max(0,Math.ceil(mtScope().length/12)-1),mtPageIndex+Number(v)));render()}break;
case'mtStart':mtStart(v);break;
case'mtResume':mtResume();break;
case'mtDiscard':mtDiscard();break;
case'planHome':planOpen();break;
case'planTab':if(view==='planner'&&PLAN_TABS.some(t=>t[0]===v)){planTab=v;render();window.scrollTo({top:0,behavior:'auto'})}break;
case'planStart':planStart(v);break;
case'planSet':if(typeof v==='string'){const [key,value]=v.split(':');planSet(key,value)}break;
case'planRefresh':planRefresh();break;
case'planReflect':planReflect(v);break;
case'planWeek':if(view==='planner'&&planTab==='week'&&['-1','1'].includes(v)){planWeekOffset=Math.min(0,Math.max(-52,planWeekOffset+Number(v)));render()}break;
case'planGoal':planSetGoal(v);break;
case'planEndGoal':planEndGoal();break;
case'cmHome' :if(view!=='quiz')cmHome();break;
case'cmOpen':cmOpen(v);break;
case'cmBack':if(view==='curatorCase')go('curator');break;
case'cmTab':if(view==='curator'&&cmTabs.some(t=>t[0]===v)){cmTab=v;render();window.scrollTo({top:0,behavior:'auto'})}break;
case'cmKind':if(view==='curator'&&['pref','region','theme'].includes(v)){cmKind=v;cmRegion='全国';cmPage=0;render()}break;
case'cmPage':if(view==='curator'&&cmTab==='projects'&&['-1','1'].includes(v)){cmPage+=Number(v);render()}break;
case'cmEdit':case'cmCardPage':case'cmPick':case'cmAnswer':case'cmRetry':case'cmPlan':case'cmReason':case'cmPublish':cmAction(a,v);break;
case'cmDecor':if(view==='curator'&&cmTab==='rank'&&Number.isInteger(Number(v))&&Number(v)>=0&&Number(v)<=cmLevel()){cmState().decor=Number(v);save();render()}break;
case'cmGoAlbum':if(view==='curatorCase'){cmTab='album';go('curator')}break;
case'cmReviewOne':if(view==='curatorCase'&&cmDone(CM.byId[cmSelected])){const e=CM.byId[cmSelected],r=cmRec(e.id);cmReview([e.question,...(r.finalCards||r.cards).filter(ownedCard).map(id=>questionMap[CM.byCard[id].c.questionId]).filter(Boolean)])}break;
case'cmReviewDue':if(view==='curator'&&cmTab==='tour')cmReview(cmDue().map(e=>e.question));break;
case'cmReviewAll':if(view==='curator'&&cmTab==='tour')cmReview(CM.exhibits.filter(cmDone).map(e=>e.question));break;
case'rgHome' :rgHome();break;
case'rgPref':if(view==='region'||view==='advPref'||view==='storyPref')rgHome(Number(v));break;
case'rgListPage':if(view==='region'&&rgTab==='quests'&&['-1','1'].includes(v)){rgListPage=Math.max(0,rgListPage+Number(v));render();}break;
case'rgOpen':if(view==='region')rgOpen(v);break;
case'rgBack':if(view==='regionCase')rgHome(RG.byId[rgSelected].pref);break;
case'rgTab':if(view==='region'&&rgTabs.some(t=>t[0]===v)){rgTab=v;render();window.scrollTo({top:0,behavior:'auto'})}break;
case'rgTabLink':if(view==='regionCase'&&rgTabs.some(t=>t[0]===v)){rgTab=v;go('region')}break;
case'rgAnswer':rgAnswer(Number(v));break;
case'rgTryRead':rgTryRead();break;
case'rgPlan':rgChoose('plan',Number(v));break;
case'rgReason':rgChoose('reason',Number(v));break;
case'rgSubmit':rgSubmit();break;
case'rgEdit':rgEdit();break;
case'rgOneReview':if(view==='regionCase'&&rgRec(rgSelected).readingOK){const q=RG.byId[rgSelected].question;begin([q],'地域探究・資料の復習',1)}break;
case'rgReview':if(view==='region'&&rgTab==='review')rgReviewStart();break;
case'baseTab' :if(view==='base'&&baseTabs.some(t=>t[0]===v)){baseTab=v;baseChoice=null;baseSlot=null;save();render();window.scrollTo({top:0,behavior:'auto'})}break;
case'baseFacility':if(view==='base'&&Object.hasOwn(baseFacilities,v)){baseSelected=v;baseTab='map';render()}break;
case'baseResident':if(view==='base'&&Object.hasOwn(baseFacilities,v)){baseSelected=v;baseTab='residents';render()}break;
case'baseMission':if(view==='base'&&baseTab==='residents')baseStartMission(v);break;
case'baseDaily':if(view==='base'&&baseTab==='daily')baseStartDaily(v);break;
case'baseChoose':if(view==='base'&&baseTab==='garden'&&baseOwned(v)){baseChoice=v;baseSlot=null;render()}break;
case'basePlace':if(view==='base'&&baseTab==='garden'&&/^\d+$/.test(v))basePlace(Number(v));break;
case'baseMove':if(view==='base'&&baseTab==='garden')baseMove();break;
case'baseRemove':if(view==='base'&&baseTab==='garden')baseRemove();break;
case'baseCancel':if(view==='base'&&baseTab==='garden'){baseChoice=null;baseSlot=null;render()}break;
case'baseFilter':if(view==='base'&&['all','gift','decor'].includes(v)){baseFilter=v;render()}break;
case'baseScene':if(view==='base'&&baseTab==='talk'&&/^\d+$/.test(v)&&BD.scenes[Number(v)]){baseScene=Number(v);render()}break;
case'growthTab':if(view==='growth'&&growthTabs.some(t=>t[0]===v)){growthTab=v;growthMemory=null;render();window.scrollTo({top:0,behavior:'auto'})}break;
case'growthWear':if(view==='growth'&&Object.hasOwn(WORLD_CAST,v)){growthWear=v;render()}break;
case'growthEquip':if(view==='growth'&&growthTab==='gear'){const e=GD.equipment.find(x=>x.id===v);if(v==='none'||(e&&growthUnlocked(e))){if(v==='none')delete growthState().equipped[growthWear];else growthState().equipped[growthWear]=v;save();render()}}break;
case'growthSkill':if(view==='growth'&&growthTab==='skills'){const s=GD.skills.find(x=>x.id===v);if(s&&growthSkillUnlocked(s)){if(s.route==='daily')prep({pool:QUESTIONS,title:'総合チャレンジ',icon:'🚀',desc:'小学3〜5年生・15単元からまんべんなく出題するよ。',back:'growth',balanced:true});else go(s.route)}}break;
case'growthMemory':if(view==='growth'&&growthTab==='album'){const m=GD.memories.find(x=>x.id===v);if(v==='none'||(m&&growthMemoryDone(m))){growthMemory=v==='none'?null:v;render();window.scrollTo({top:0,behavior:'auto'})}}break;
case'worldSelect':worldSelect(v);break;
case'worldMotion':worldMotion();break;
case'defHome':if(view!=='quiz'){defCategory='all';defPref=0;go('disasterTown')}break;
case'defOpen':defOpen(v);break;
case'defPref':defOpenPref(Number(v));break;
case'defClearPref':if(view==='disasterTown'){defCategory='all';defPref=0;render()}break;
case'defFilter':if(view==='disasterTown'&&(v==='all'||DISASTER_TOWN.byCategory[v])){defCategory=v;render()}break;
case'defStart':defStart(v);break;
case'defAgain':defStart(v,true);break;
case'defInspect':defInspect(v);break;
case'defRead':defRead(v);break;
case'defPlace':defPlace(v);break;
case'defClear':defPlace(v,true);break;
case'defSubmit':defSubmit(v);break;
case'defQuiz':defStartQuiz(v);break;
case'defResultBack':if(result?.disaster)defBack(result.disaster.id);break;
case'simHome':if(view!=='quiz'){simCategory='all';simPref=0;go('industry')}break;
case'simOpen':simOpen(v);break;
case'simPref':simOpenPref(Number(v));break;
case'simClearPref':if(view==='industry'){simPref=0;simCategory='all';render()}break;
case'simFilter':if(view==='industry'&&(v==='all'||INDUSTRY_DATA.byCategory[v])){simCategory=v;render()}break;
case'simStart':simStart(v);break;
case'simAgain':simStart(v,true);break;
case'simChoose':simChoose(v);break;
case'simAdvance':simAdvance(v);break;
case'simQuiz':simStartQuiz(v);break;
case'simResultBack':if(result?.industry)simBack(result.industry.id);break;
case'storyChapter':storyOpenChapter(v);break;
case'storyPref':storyOpenPref(Number(v));break;
case'storyRoute':storyOpenRoute(v);break;
case'storyStartPref':storyStart('pref',Number(v));break;
case'storyStartChapter':storyStart('chapter',v);break;
case'storyResume':storyResume();break;
case'storyResultBack':if(result?.story)storyBack(result.story);break;
case'labGrade':labGrade=v;labPageIndex=0;render();break;
case'labKind':labKind=v;labPageIndex=0;render();break;
case'labPage':labPageIndex+=Number(v);render();break;
case'labOpen':if(labById[v]){labSelected=v;labLarge=false;go('labDetail')}break;
case'labStart':if(labById[v]){if(state.labActive.lab&&state.labActive.lab.material!==v){toast('前回の資料を先に終えてね。');go('lab');break}labSelected=v;startStudy('lab',labPool(v),labById[v].title,v)}break;
case'labZoom':labLarge=!labLarge;render();break;
case'studyResume':if(['lab','spaced'].includes(v))restoreStudy(v);break;
case'spacedStart':startSpaced();break;
case'schoolSwitch':school.switchPlayer();break;
case'schoolUpdate':school.update();break;
case'cardOpen':openCard(v);break;
case'museumHall':museumOpenHall(Number(v));break;
case'railStation':openRailStation(Number(v));break;
case'railStart':startRail(Number(v));break;
case'railRegion':railRegion=RAIL_DATA.stations.some(s=>s.region===v)?v:'全国';if(railRegion!=='全国'&&RAIL_DATA.byId[railSelected].region!==railRegion)railSelected=(RAIL_DATA.stations.find(s=>s.region===railRegion&&railAvailable(s.id))||RAIL_DATA.stations.find(s=>s.region===railRegion)).id;render();break;
case'railFilter':railFilter=v;render();break;
case'railSelect':railSelected=Number(v);render();break;
case'museumSpecial':museumOpenSpecial(v);break;
case'museumUpgrade':museumAskUpgrade(Number(v));break;
case'museumConfirm':museumConfirmUpgrade();break;
case'museumCancel':museumPending=null;render();break;
case'museumFeature':museumToggleFeature(v);break;
case'museumFilter':museumFilter=v;museumPageIndex=0;render();break;
case'museumPage':museumPageIndex=Math.max(0,museumPageIndex+Number(v));render();break;
case'museumGrow':museumReview();break;
case'questOpen':openQuest(v);break;
case'questStart':startQuest(v);break;
case'questTab':questTab=v;questPageIndex=0;render();break;
case'questPage':questPageIndex=Math.max(0,questPageIndex+Number(v));render();break;
case'questPrefBoard':questPrefBoard(Number(v));break;
case'cardClose':closeCard();break;
case'cardNext':nextCard();break;
case'growMode':growMode=v;render();break;
case'growCount':growCount=Number(v);render();break;
case'growStart':startGrow();break;
case'growCard':startGrowCard(v);break;
case'growApp':startGrowCard(v,true);break;
case'rankFilter':rankFilter=v;render();break;
case'nav':if(v==='advPref'&&result?.adv&&view==='result')advSelected=result.adv.id;if(view==='quiz'&&v!=='quiz'){modal=true;render()}else go(v);break;
case'grade':grade=v;render();break;
case'unit':{let u=unitMap[v];prep({pool:QUESTIONS.filter(q=>q.unit===v),title:u.title,icon:u.icon,desc:u.grade+'年生・'+u.desc,back:view});break}
case'daily':prep({pool:QUESTIONS,title:'総合チャレンジ',icon:'🚀',desc:'小学3〜5年生・15単元からまんべんなく出題するよ。',back:'home',balanced:true});break;
case'difficulty':difficulty=v;fitCount();render();break;
case'count':count=Number(v);fitCount();render();break;
case'start':begin(filteredPool(),config.title+(difficulty==='all'?'':'・'+levelLabels[difficulty]),count,!!config.balanced,difficulty);break;
case'answer':answer(Number(v));break;
case'next':next();break;
case'reviewStart':prep({pool:missed(),title:'まちがい復習',icon:'🔁',desc:'直近でまちがえた問題にもう一度取り組もう。',back:'review'});break;
case'retryWrong':{const old=result;if(old.baseMission){baseStartMission(old.baseMission);break}if(old.baseDaily){baseStartDaily(old.baseDaily);break}const pool=old.answers.filter(a=>!a.ok).map(a=>questionMap[a.q.id]);if(old.disaster){defStartQuiz(old.disaster.id);break}if(old.industry){simStartQuiz(old.industry.id);break}if(old.story){storyStart(old.story.kind,old.story.id);break}if(old.study){startStudy(old.study.type,pool,'まちがい再チャレンジ',old.study.material);break}begin(pool,'まちがい再チャレンジ',pool.length);if(old.grow&&session)session.grow=old.grow;if(old.adv&&session){session.adv={id:old.adv.id,kind:'review',wasMaster:!!advRec(old.adv.id).master};render()}break}
case'retry':{const old=result;if(old.baseMission){baseStartMission(old.baseMission);break}if(old.baseDaily){baseStartDaily(old.baseDaily);break}if(old.disaster){defStartQuiz(old.disaster.id)}else if(old.industry){simStartQuiz(old.industry.id)}else if(old.story){storyStart(old.story.kind,old.story.id)}else if(old.study){startStudy(old.study.type,old.pool,old.title,old.study.material)}else if(old.rail)startRail(old.rail.id);else if(old.quest)startQuest(old.quest.id);else if(old.grow)startGrow(old.pool,old.items.length,old.grow.back,old.title);else if(old.adv)advStart(old.adv.id,old.adv.kind);else begin(old.pool,old.title,old.items.length,old.balanced,old.mode);break}
case'month':monthOffset=Math.min(0,monthOffset+Number(v));render();break;
case'quit':modal=true;render();break;
case'cancelQuit':modal=false;render();break;
case'confirmQuit':{const id=session?.adv?.id,back=session?.mastery?'mastery':session?.planTask?'planner':(session?.baseMission||session?.baseDaily)?'base':session?.grow?.back,quest=session?.quest?.id,rail=session?.rail?.id,study=session?.study,story=session?.story,industry=session?.industry,disaster=session?.disaster;if(quest||rail||study||story||industry||disaster){persistQuestAttempt(session);persistRailAttempt(session);persistStudyAttempt(session);storyPersist(session);simPersist(session);defPersist(session);save()}session=null;if(disaster){defBack(disaster.id)}else if(industry){simBack(industry.id)}else if(story){storyBack(story)}else if(study){if(study.material)labSelected=study.material;go(study.type==='lab'?'labDetail':'spaced')}else if(rail)openRailStation(rail);else if(quest)openQuest(quest);else if(id)advVisit(id);else go(back||'home');break}
case'advVisit':advVisit(Number(v));break;
case'advRegion':advRegion=v;advZoom=1;advOffset=[0,0];if(v!=='全国'&&ADVENTURE.byId[advSelected].region!==v){advSelected=(ADVENTURE.rows.find(p=>p.region===v&&advStatus(p.id)>0)||ADVENTURE.rows.find(p=>p.region===v)).id}render();break;
case'advZoom':advZoom=Math.max(1,Math.min(5,advZoom*Number(v)));if(advZoom===1)advOffset=[0,0];render();break;
case'advReset':advZoom=1;advOffset=[0,0];render();break;
case'advStart':advStart(view==='result'&&result?.adv?result.adv.id:advSelected,v);break;
case'advCollection':advCollection=v;render();break;
}});
app.addEventListener('input',e=>{if(e.target.dataset.rgNote)rgNote(e.target.value);if(e.target.dataset.cmNote)cmNote(e.target.value);if(e.target.dataset.planNote)planNote(e.target.dataset.planNote,e.target.value)});
app.addEventListener('change',e=>{if(!school.canPlay())return;if(e.target.dataset.planSetting&&view==='planner'){planSet(e.target.dataset.planSetting,e.target.value);return}if(e.target.dataset.cmFilter&&view==='curator'){const v=e.target.value;if(['全国',...ADVENTURE.regions].includes(v)){cmRegion=v;cmPage=0;render()}return}if(e.target.dataset.rgFilter&&view==='region'){const k=e.target.dataset.rgFilter,v=e.target.value;if(k==='region'&&['全国',...ADVENTURE.regions].includes(v)){rgRegion=v;rgPref=0}else if(k==='pref'&&(v==='0'||ADVENTURE.byId[Number(v)])){rgPref=Number(v);if(rgPref)rgRegion=ADVENTURE.byId[rgPref].region}else if(k==='category'&&(v==='all'||RG.byCategory[v]))rgCategory=v;rgListPage=0;render();return}if(e.target.dataset.spacedUnit){spacedUnit=e.target.value;render();return}const f=e.target.dataset.questFilter;if(f){if(f==='region'){questRegion=e.target.value;questPref='all'}else if(f==='pref')questPref=e.target.value;else if(f==='kind')questKind=e.target.value;questPageIndex=0;render();return}const k=e.target.dataset.grow;if(k==='pref')growPref=e.target.value;else if(k==='region')growRegion=e.target.value;else if(k==='category')growCategory=e.target.value;else return;render()});
document.addEventListener('keydown',e=>{
 if(!school.canPlay())return;
 if(cardOverlay){
  if(e.key==='Escape'){e.preventDefault();closeCard();return}
  if(e.key==='Tab'){const buttons=Array.from(document.querySelectorAll('#card-overlay button:not([disabled]),#card-overlay a[href]'));if(buttons.length){const first=buttons[0],last=buttons[buttons.length-1];if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus()}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus()}}}
  return;
 }
 if(view!=='quiz'||modal||e.repeat||e.ctrlKey||e.metaKey||e.altKey||e.target.matches('input,textarea'))return;if(!session.answers[session.index]&&['1','2','3','4'].includes(e.key)){e.preventDefault();answer(Number(e.key)-1)}else if(session.answers[session.index]&&e.key==='Enter'){e.preventDefault();next()}});
window.addEventListener('resize',()=>{drawLines();drawAdventure();drawRail();labDrawGeo()});
// Adventure progress is independent of the existing bank. Answers remain shared by question ID.
const advColors=['#becac9','#9bd3e9','#f6d27a','#70bf95','#cc9fed'];
const advLabels=['未解放','訪問できる','発見！','クリア','マスター'];
let advRegion='全国',advSelected=23,advZoom=1,advOffset=[0,0],advCollection='すべて';
function ensureAdv(){
 if(!state.adventure||typeof state.adventure!=='object')state.adventure={};
 const a=state.adventure;
 if(!Array.isArray(a.unlocked))a.unlocked=[23];
 if(!a.unlocked.includes(23))a.unlocked.push(23);
 if(!a.prefs||typeof a.prefs!=='object')a.prefs={};
 return a;
}
const advRec=id=>ensureAdv().prefs[id]||{};
const advStatus=id=>{const a=advRec(id);return a.master?4:a.clear?3:a.discovered?2:ensureAdv().unlocked.includes(id)?1:0};
const advCount=(min,region)=>ADVENTURE.rows.filter(p=>(!region||p.region===region)&&advStatus(p.id)>=min).length;
const advLearned=p=>p.questions.filter(q=>state.q[q.id]?.last===true).length;
const advCards=p=>advRec(p.id).cards||[];
function advBadgeDefs(){
 return [...ADVENTURE.regions.flatMap(region=>{
  const n=ADVENTURE.rows.filter(p=>p.region===region).length;
  return [['adv-clear-'+region,'🚩',region+'地方制覇','地方の全都道府県をクリア',()=>advCount(3,region),n],['adv-master-'+region,'💎',region+'地方マスター','地方の全都道府県をマスター',()=>advCount(4,region),n]];
 }),['adv-all-clear','🗾','日本全国制覇','47都道府県をクリア',()=>advCount(3),47],['adv-all-master','🏆','日本全国マスター','47都道府県をマスター',()=>advCount(4),47]];
}
function advRefresh(p){
 const a=advRec(p.id),got=[];
 if(!a.discovered)return got;
 if(!Array.isArray(a.cards))a.cards=[];
 p.cards.forEach(c=>{if(state.q[c.questionId]?.last===true&&!a.cards.includes(c.id)){a.cards.push(c.id);got.push(c.id)}});
 if(a.clear&&advLearned(p)===10)a.master=true;
 return got;
}
function advOnAnswer(q,ok){
 const got=[];
 if(session.adv||session.quest||session.rail||session.story?.kind==='pref'){
  const p=ADVENTURE.byId[session.adv?session.adv.id:session.rail?session.rail.id:session.story?.kind==='pref'?session.story.id:QUEST_DATA.byId[session.quest.id].pref];const a=ensureAdv();
  if((session.rail||session.story?.kind==='pref')&&!a.unlocked.includes(p.id))a.unlocked.push(p.id);
  const r=a.prefs[p.id]||(a.prefs[p.id]={});
  r.discovered=true;got.push(...advRefresh(p));
 }
 if(ok)ADVENTURE.rows.forEach(p=>{if(advStatus(p.id)>=2&&p.questions.some(x=>x.id===q.id))got.push(...advRefresh(p))});
 return [...new Set(got)];
}
function advOnComplete(s,n){
 if(!s.adv)return;
 const a=ensureAdv(),p=ADVENTURE.byId[s.adv.id],r=advRec(p.id);
 s.adv.newly=[];s.adv.clearedNow=false;
 if(s.adv.kind==='challenge'&&s.items.length===5&&n>=4){
  s.adv.clearedNow=!r.clear;r.clear=true;
  for(const edge of ADVENTURE.adjacency[p.id]){
   if(!a.unlocked.includes(edge.id)){a.unlocked.push(edge.id);s.adv.newly.push(edge)}
  }
 }
 advRefresh(p);s.adv.masteredNow=!s.adv.wasMaster&&!!r.master;
}
function advChip(id){const status=advStatus(id);return '<span class="adv-chip" style="--state:'+advColors[status]+'">'+advLabels[status]+'</span>'}
function advVisit(id){
 if(!ADVENTURE.byId[id])return;
 advSelected=id;
 go('advPref');
}
function advStart(id,kind){
 const p=ADVENTURE.byId[id];if(!p||!advStatus(id))return;
 advSelected=id;
 if(kind==='master'&&advStatus(id)<3)return;
 let pool=p.questions;
 if(kind==='review'){pool=pool.filter(q=>state.q[q.id]?.last!==true);if(!pool.length){toast('10問すべて正解しているよ！');return}}
 const rank=q=>state.q[q.id]?.last===false?0:!state.q[q.id]?1:due(q)?2:3;
 const ordered=shuffle(pool).sort((a,b)=>rank(a)-rank(b)||((state.q[a.id]?.lastAt||0)-(state.q[b.id]?.lastAt||0)));
 const items=shuffle(ordered.slice(0,kind==='challenge'?5:pool.length)).map(q=>({...q,order:shuffle(q.opts)}));
 session={items,title:p.name+(kind==='challenge'?'・5問チャレンジ':kind==='master'?'・10問マスター':'・復習'),index:0,answers:[],points:0,pool,balanced:false,mode:'all',newBadges:[],adv:{id,kind,wasMaster:!!advRec(id).master}};go('quiz');
}
function advHome(){
 const clear=advCount(3),master=advCount(4),cards=ADVENTURE.rows.reduce((n,p)=>n+advCards(p).length,0);
 const p=ADVENTURE.byId[advSelected];
 return pageHeader('日本全国たんけん','愛知県から出発。47都道府県をめぐろう！')+
 '<section class="adv-summary"><div><strong>'+clear+'<small> / 47</small></strong><span>🚩 クリア</span></div><div><strong>'+master+'<small> / 47</small></strong><span>💎 マスター</span></div><button data-act="nav" data-val="advCollection"><strong>'+cards+'<small> / 188</small></strong><span>📚 特色図鑑を見る ›</span></button></section>'+
 questHome()+rankHome()+museumHome()+railHomeCard()+'<section class="panel adv-map-panel"><div class="section-head"><h2>日本地図</h2><span class="muted">都道府県をタッチ</span></div><div class="adv-region-tabs" role="group" aria-label="表示する地方">'+['全国',...ADVENTURE.regions].map(r=>'<button class="'+(advRegion===r?'active':'')+'" aria-pressed="'+(advRegion===r)+'" data-act="advRegion" data-val="'+r+'">'+r+'</button>').join('')+'</div><div class="adv-map-body"><div class="adv-canvas-wrap"><canvas id="adv-map" aria-label="都道府県の地図。タッチで選択。下の県一覧からも選べます。" role="img"></canvas><div class="adv-map-tools"><button data-act="advZoom" data-val="1.4" aria-label="拡大">＋</button><button data-act="advZoom" data-val="0.7142857" aria-label="縮小">−</button><button data-act="advReset" aria-label="地図を初期表示">↺</button></div><span class="adv-north">↑ 北</span></div><div class="adv-selected"><div><h3>'+p.name+'</h3>'+advChip(p.id)+'</div><p>'+p.region+'地方・'+p.capital+'</p><p>'+esc(p.geo)+'</p><p class="quest-map-count">依頼 '+questPrefCount(p.id)+' / 5件達成</p><button class="primary" data-act="advVisit" data-val="'+p.id+'">'+(advStatus(p.id)?'ここをたんけんする':'解放ルートを見る')+' ›</button><p class="muted">地図を指で動かしたり、2本指で拡大したりできるよ。</p></div></div><div class="adv-legend">'+advLabels.map((x,i)=>'<span style="--state:'+advColors[i]+'"><i></i>'+x+'</span>').join('')+'</div><p class="notice">学習用に簡略化した境界：<a href="https://github.com/hfu/gmjpn21pref" target="_blank" rel="noopener noreferrer">GM Japan 都道府県データ</a>（国土地理院の地球地図日本を加工）</p></section>'+
 '<section class="panel"><div class="section-head"><h2>'+(advRegion==='全国'?'都道府県一覧':advRegion+'地方')+'</h2><span class="muted">地図の代わりに選べるよ</span></div><div class="adv-pref-list">'+ADVENTURE.rows.filter(p=>advRegion==='全国'||p.region===advRegion).map(p=>'<button class="adv-pref-button" style="--state:'+advColors[advStatus(p.id)]+'" data-act="advVisit" data-val="'+p.id+'"><strong>'+p.name+'</strong><small>'+advLabels[advStatus(p.id)]+' ・依頼 '+questPrefCount(p.id)+'/5</small></button>').join('')+'</div></section>';
}
function advPref(){
 const p=ADVENTURE.byId[advSelected],status=advStatus(p.id),routes=ADVENTURE.adjacency[p.id],learned=advLearned(p),owned=advCards(p);
 return pageHeader(p.name+'をたんけん',''+p.region+'地方・庁所在地：'+p.capital)+'<button class="secondary adv-back" data-act="storyPref" data-val="'+p.id+'">📖 '+p.name+'の物語へ</button><button class="secondary adv-back" data-act="simPref" data-val="'+p.id+'">🏭 関連する産業ミッション</button><button class="secondary adv-back" data-act="defPref" data-val="'+p.id+'">🛡️ 関連する防災ミッション</button><button class="secondary adv-back" data-act="rgPref" data-val="'+p.id+'">🤝 この地域の課題解決</button>'+
 '<button class="secondary adv-back" data-act="nav" data-val="adventure">‹ 全国地図へ</button>'+
 '<section class="panel adv-detail"><div class="adv-pref-art"><canvas id="adv-mini" role="img" aria-label="'+p.name+'の形"></canvas><span>'+p.name+'</span></div><div><div class="section-head"><h2>'+p.name+'</h2>'+advChip(p.id)+'</div><p>'+esc(p.geo)+'</p>'+bar(learned,10)+'<p class="muted">'+learned+' / 10問　直近正解　｜　図鑑 '+owned.length+' / 4</p>'+
 (status?'<button class="primary adv-start" data-act="advStart" data-val="challenge">🚩 5問チャレンジ</button><p class="notice">5問中4問正解でクリア！ となりの地域へ進めるよ。</p>'+
 (status>=3?'<div class="adv-action-row"><button class="secondary" data-act="advStart" data-val="master">💎 10問マスター</button><button class="secondary" data-act="advStart" data-val="review" '+(learned===10?'disabled':'')+'>🔁 未正解を復習</button></div><p class="notice">10問の直近の答えをすべて正解にしよう。</p>':''):
 '<div class="adv-lock"><strong>🔒 まだ解放されていないよ</strong><p>下にあるつながりのある地域をクリアすると、ここへ来られるよ。</p></div>')+'</div></section>'+
 questPrefSection(p)+'<section class="panel"><h2>地域の特色を集めよう</h2><p class="muted">クイズに正解するとカードを発見！ 発見したカードをタッチして復習しよう。</p><div class="adv-cards">'+p.cards.map(c=>advCardHTML(p,c,owned.includes(c.id))).join('')+'</div></section>'+
 '<section class="panel"><h2>次のたんけんルート</h2><div class="adv-routes">'+routes.map(r=>'<button class="adv-route" data-act="advVisit" data-val="'+r.id+'"><span class="adv-route-icon">'+(r.via==='となりの都道府県'?'🛣️':'🌉')+'</span><div><strong>'+ADVENTURE.byId[r.id].name+'</strong><small>'+r.via+'</small></div>'+advChip(r.id)+'</button>').join('')+'</div></section>';
}
const cardColors=['#4f8856','#526eaa','#287e9a','#b46c35'];
const cardLookup=Object.fromEntries(ADVENTURE.rows.flatMap(p=>p.cards.map(c=>[c.id,{p,c}])));
const cardAssetUrls=new Map();
const cardAsset=id=>{
 const encoded=window.CARD_ART_PACK?.[id];
 if(!encoded)return 'cards/'+id+'.webp';
 if(cardAssetUrls.has(id))return cardAssetUrls.get(id);
 const bytes=Uint8Array.from(atob(encoded),c=>c.charCodeAt(0));
 const url=URL.createObjectURL(new Blob([bytes],{type:'image/webp'}));cardAssetUrls.set(id,url);return url;
};
const cardImage=c=>cardAsset(c.id);
// Card ranks never fall. Only distinct Japan calendar dates count.
const RANK_REWARDS=[0,0,30,60,100];
const cardByQuestion=Object.fromEntries(Object.values(cardLookup).map(({c})=>[c.questionId,c]));
const appByCard=Object.fromEntries(RANK_QUESTIONS.map(q=>[q.cardId,q]));
let rankFilter='all',growMode='auto',growCount=10,growPref='23',growRegion='中部',growCategory='0';
const japanDay=(ms=Date.now())=>new Date(ms+9*3600000).toISOString().slice(0,10);
const validTime=t=>Number.isFinite(t)&&t>0&&t<=Date.now()&&t<8640000000000000-9*3600000;
const ownedCard=id=>!!cardLookup[id]&&advCards(cardLookup[id].p).includes(id);
const rankFor=id=>ownedCard(id)?(state.cardRanks?.[id]?.rank||1):0;
const ownedEntries=()=>Object.values(cardLookup).filter(({c})=>ownedCard(c.id));
const rankNumber=(n,entries=ownedEntries(),exact=false)=>entries.filter(({c})=>exact?rankFor(c.id)===n:rankFor(c.id)>=n).length;
function initRanks(){
 if(!state.cardRanks||typeof state.cardRanks!=='object'||Array.isArray(state.cardRanks))state.cardRanks={};
 for(const {c} of ownedEntries())ensureCardRank(c);
}
function ensureCardRank(c){
 if(!ownedCard(c.id))return null;
 let r=state.cardRanks[c.id];if(r)return r;
 const q=state.q[c.questionId];
 r={rank:1,dates:q?.last===true&&validTime(q.lastAt)?[japanDay(q.lastAt)]:[],rewarded:[],applicationAt:null};
 state.cardRanks[c.id]=r;return r;
}
function rankOnAnswer(q,ok,got){
 for(const id of got)ensureCardRank(cardLookup[id].c);
 if(!ok)return [];
 const c=q.cardId?cardLookup[q.cardId]?.c:cardByQuestion[q.id];if(!c||!ownedCard(c.id))return [];
 const r=ensureCardRank(c);let target=r.rank;
 if(q.cardId){
  if(r.rank===3){r.applicationAt=Date.now();target=4}
 }else{
  const day=japanDay();if(!r.dates.includes(day))r.dates.push(day);r.dates.sort();
  if(r.dates.length>=3)target=Math.max(target,3);
  else if(r.dates.length>=2)target=Math.max(target,2);
 }
 const events=[];
 for(let n=r.rank+1;n<=target;n++){
  r.rank=n;let reward=0;
  if(!r.rewarded.includes(n)){r.rewarded.push(n);reward=RANK_REWARDS[n];state.points+=reward;session.points+=reward}
  events.push({id:c.id,rank:n,reward});
 }
 return events;
}
function rankBadgeDefs(){
 const defs=[['rank-first','⭐','はじめてのランクアップ','1枚をシルバー以上に育てる',()=>rankNumber(2),1]];
 for(const n of [2,3,4])for(const threshold of (n===4?[1,10,50,100,188]:[10,50,100,188])){
  defs.push(['rank-'+n+'-'+threshold,['','','🥈','🥇','🌈'][n],RANK_NAMES[n]+' '+threshold+'枚',RANK_NAMES[n]+'以上のカードを'+threshold+'枚集める',()=>rankNumber(n),threshold]);
 }
 for(const p of ADVENTURE.rows)defs.push(['rank-pref-'+p.id,'🌈',p.name+'レインボーマスター','県の4枚をレインボーにする',()=>rankNumber(4,p.cards.map(c=>({c}))),4]);
 for(const region of ADVENTURE.regions){
  const entries=ADVENTURE.rows.filter(p=>p.region===region).flatMap(p=>p.cards.map(c=>({c})));
  defs.push(['rank-region-'+region,'🌈',region+'地方レインボーマスター','地方の全カードをレインボーにする',()=>rankNumber(4,entries),entries.length]);
 }
 defs.push(['rank-national','🏆','全国レインボーマスター','188枚すべてをレインボーにする',()=>rankNumber(4),188]);
 return defs;
}
function rankMark(id){
 const n=rankFor(id);
 return n?'<span class="rank-label rank-'+n+'"><span class="rank-stars" aria-hidden="true">'+'★'.repeat(n)+'</span> '+RANK_NAMES[n]+'</span>':'';
}
function rankReady(id){
 const n=rankFor(id),r=state.cardRanks?.[id];return n===3||(n>0&&n<3&&!(r?.dates||[]).includes(japanDay())&&((r?.dates||[]).length>=n));
}
function rankProgress(id){
 const n=rankFor(id),r=state.cardRanks?.[id],d=r?.dates?.length||0;
 if(n===4)return '最高ランク達成！ これからも復習しよう。';
 if(n===3)return '専用の応用問題に正解するとレインボー！';
 if(n===0)return '地域クイズでカードを発見しよう。';
 const goal=n===1?2:3;
 return '次は'+RANK_NAMES[n+1]+'：'+Math.min(d,goal)+' / '+goal+'日'+(r?.dates?.includes(japanDay())?'（今日は正解済み）':rankReady(id)?'（今日ランクアップできるよ！）':'')+(n===1&&d===0?'・これまでの正解日が不明のため、今日から記録するよ。':'');
}
function rankStats(entries=ownedEntries(),total=188){
 return '<div class="rank-summary">'+[1,2,3,4].map(n=>'<div class="rank-stat rank-'+n+'"><span>'+RANK_NAMES[n]+'</span><strong>'+rankNumber(n,entries,true)+'<small> 枚</small></strong></div>').join('')+'</div><div class="rank-progress"><strong>レインボー '+rankNumber(4,entries)+' / '+total+'枚（'+percent(rankNumber(4,entries),total)+'%）</strong>'+bar(rankNumber(4,entries),total,'#8950bd')+'</div>';
}
function rankHome(){
 const n=ownedEntries().length,ready=ownedEntries().filter(({c})=>rankReady(c.id)).length;
 return '<button class="grow-home" data-act="nav" data-val="grow"><span class="grow-home-pic" aria-hidden="true"><span>★</span><span>★★</span><span>★★★</span><span>★★★★</span></span><span class="grow-home-copy"><strong>カードを育てよう！</strong><small>復習でブロンズからレインボーへ</small><span>'+n+' / 188枚 発見　'+ready+'枚 ランクアップ可能</span></span><span class="adv-home-arrow">›</span></button>';
}
const growModes=[['auto','おまかせ','復習にぴったりな問題'],['weak','苦手を復習','まちがえたカード'],['ready','ランクアップ可能','今日、昇格できるカード'],['pref','都道府県別','好きな県'],['region','地方別','好きな地方'],['category','ジャンル別','好きな特色']];
function growPool(){
 const entries=ownedEntries().filter(({p,c})=>growMode==='pref'?p.id===Number(growPref):growMode==='region'?p.region===growRegion:growMode==='category'?c.category===Number(growCategory):growMode==='ready'?rankReady(c.id):true);
 return entries.flatMap(({c})=>{
  const n=rankFor(c.id),base=questionMap[c.questionId],ap=appByCard[c.id];
  if(growMode==='weak')return [base,...(n>=3?[ap]:[])].filter(q=>state.q[q.id]?.last===false).slice(0,1);
  if(n===3)return [ap];
  if(n===4&&state.q[ap.id]?.last===false)return [ap];
  if(n===4&&state.q[base.id]?.last!==false&&due(ap)&&(!due(base)|| (state.q[ap.id]?.lastAt||0)<(state.q[base.id]?.lastAt||0)))return [ap];
  return [base];
 });
}
function growOptions(){
 const sel=(action,label,options,value)=>'<label class="grow-select">'+label+'<select aria-label="'+label+'" data-grow="'+action+'">'+options.map(([v,t])=>'<option value="'+esc(v)+'" '+(String(v)===String(value)?'selected':'')+'>'+esc(t)+'</option>').join('')+'</select></label>';
 if(growMode==='pref')return sel('pref','都道府県',ADVENTURE.rows.map(p=>[p.id,p.name+'（'+advCards(p).length+'枚）']),growPref);
 if(growMode==='region')return sel('region','地方',ADVENTURE.regions.map(r=>[r,r+'地方']),growRegion);
 if(growMode==='category')return sel('category','ジャンル',ADVENTURE.topics.map((t,i)=>[i,t]),growCategory);
 return '';
}
function growPage(){
 const pool=growPool(),n=ownedEntries().length,actual=Math.min(growCount,pool.length);
 return pageHeader('カードを育てよう！','何日かに分けて復習し、カードのランクを上げよう。')+
 '<section class="panel grow-status"><div class="section-head"><h2>カードの成長</h2><button class="secondary" data-act="nav" data-val="advCollection">図鑑を見る ›</button></div>'+rankStats()+
 '<div class="rank-stages">'+[1,2,3,4].map((r,i)=>'<div class="rank-stage rank-'+r+'"><strong>'+'★'.repeat(r)+' '+RANK_NAMES[r]+'</strong><small>'+['発見クイズ正解','別の日に合計2日正解','別の日に合計3日正解','ゴールド後に応用正解'][i]+'</small></div>').join('')+'</div><p class="notice">日付は日本時間。同じ日に何度正解しても日数は1日分。まちがえてもランクは下がらないよ。</p></section>'+
 (!n?'<section class="panel empty"><h2>まずはカードを発見しよう！</h2><p>全国たんけんで地域のクイズに正解すると、育てられるカードが増えるよ。</p><button class="primary" data-act="nav" data-val="adventure">全国たんけんへ</button></section>':
 '<section class="panel"><h2>どんな復習をする？</h2><div class="grow-modes">'+growModes.map(([id,label,desc])=>'<button class="'+(id===growMode?'active':'')+'" aria-pressed="'+(id===growMode)+'" data-act="growMode" data-val="'+id+'"><strong>'+label+'</strong><small>'+desc+'</small></button>').join('')+'</div>'+growOptions()+
 '<p class="choose-label">何問チャレンジする？</p><div class="segments count-options">'+[5,10,20].map(v=>'<button class="'+(v===growCount?'active':'')+'" aria-pressed="'+(v===growCount)+'" data-act="growCount" data-val="'+v+'">'+v+'問</button>').join('')+'</div><p class="notice">'+(pool.length?pool.length+'枚から '+actual+'問 出題するよ。':'今はこの条件に合うカードがないよ。条件を変えてみよう。')+'</p><button class="primary grow-start" data-act="growStart" '+(!actual?'disabled':'')+'>カード育成スタート（'+actual+'問）</button></section>'+
 '<section class="panel"><h2>ランクアップできるカード</h2><div class="grow-ready-list">'+(ownedEntries().filter(({c})=>rankReady(c.id)).slice(0,12).map(({c,p})=>'<button data-act="growCard" data-val="'+c.id+'"><img src="'+cardImage(c)+'" alt="" loading="lazy"><span><strong>'+esc(c.name)+'</strong><small>'+p.name+'・次は'+RANK_NAMES[rankFor(c.id)+1]+'</small></span><span>›</span></button>').join('')||'<p class="muted">今日はまだ対象カードがないよ。少しずつ復習しよう。</p>')+'</div></section>');
}
function startGrow(pool=growPool(),n=Math.min(growCount,pool.length),back='grow',title='カード育成'){
 if(!pool.length||!n)return;
 const weight=q=>state.q[q.id]?.last===false?0:rankReady(q.cardId||cardByQuestion[q.id]?.id)?1:due(q)?2:3;
 const ordered=shuffle(pool).sort((a,b)=>weight(a)-weight(b)||(state.q[a.id]?.lastAt||0)-(state.q[b.id]?.lastAt||0));
 const items=ordered.slice(0,n).map(q=>({...q,order:shuffle(q.opts)}));
 session={items,title,index:0,answers:[],points:0,pool,balanced:false,mode:'all',newBadges:[],rankUps:[],grow:{back}};
 go('quiz');
}
function startGrowCard(id,application=false){
 if(!ownedCard(id)||cardOverlay?.kind==='reward')return;
 const {c,p}=cardLookup[id];const n=rankFor(id);
 if(application&&n<3)return;
 const q=(application||n===3)?appByCard[id]:questionMap[c.questionId];
 startGrow([q],1,['advCollection','advPref','museum','museumHall','museumSpecial'].includes(view)?view:'grow',c.name+'・カード育成');
}
function rankResult(r){
 if(!r.rankUps?.length)return '';
 return '<div class="rank-result feedback"><h3>ランクアップ！</h3>'+r.rankUps.map(e=>'<p>'+esc(cardLookup[e.id].c.name)+' → '+RANK_NAMES[e.rank]+'　+'+e.reward+' PT</p>').join('')+'</div>';
}

function cardFigure(c,owned,large=false){
 const cat=ADVENTURE.topics[c.category];
 return '<span class="card-figure '+(owned?'card-figure-owned':'card-figure-hidden')+'" style="--cardaccent:'+cardColors[c.category]+'">'+
  (owned?'<img src="'+cardImage(c)+'" width="304" height="304" alt="'+esc(c.name)+'のイラスト" '+(large?'loading="eager"':'loading="lazy"')+' decoding="async">':'<span class="card-mystery" aria-hidden="true"><span>?</span></span>')+
  '<span class="card-category">'+cat+'</span>'+(owned?'<span class="card-owned-check" aria-hidden="true">✓</span>':'<span class="card-hidden-text">未発見</span>')+'</span>';
}
function advCardHTML(p,c,owned){
 const label=owned?'詳しく見る：'+c.name+'・'+RANK_NAMES[rankFor(c.id)]:'未発見の'+ADVENTURE.topics[c.category]+'カード';
 return '<article class="adv-card '+(owned?'card-rank rank-'+rankFor(c.id):'adv-card-locked')+'" style="--cardaccent:'+cardColors[c.category]+'">'+
  (owned?'<button type="button" class="adv-card-open" data-act="cardOpen" data-val="'+esc(c.id)+'" aria-label="'+esc(label)+'">':'<div class="adv-card-open" aria-label="'+esc(label)+'">')+
  cardFigure(c,owned)+'<span class="adv-card-text"><span class="adv-card-pref">'+p.name+'</span><span class="adv-card-name">'+esc(owned?c.name:'まだ見つけていない')+'</span><span class="adv-card-desc">'+esc(owned?c.desc:'対応する地域クイズに正解しよう。')+'</span>'+(owned?rankMark(c.id)+'<span class="rank-card-progress">'+esc(rankProgress(c.id))+'</span><span class="adv-card-more">詳細・育成 ›</span>':'')+'</span>'+
  (owned?'</button>':'</div>')+'</article>';
}
function openCard(id){
 const entry=cardLookup[id];
 if(!entry||!advCards(entry.p).includes(id))return;
 cardReturnFocus=id;cardOverlay={kind:'detail',ids:[id],index:0};render();
}
function closeCard(){
 const id=cardReturnFocus;cardOverlay=null;cardReturnFocus=null;render();
 if(id){document.querySelector('[data-act="cardOpen"][data-val="'+id+'"]')?.focus({preventScroll:true})}
 else if(view==='quiz'){document.querySelector('[data-act="next"]')?.focus({preventScroll:true})}
}
function nextCard(){
 if(!cardOverlay)return;
 if(cardOverlay.index+1<cardOverlay.ids.length){cardOverlay.index++;render()}
 else closeCard();
}
function renderCardOverlay(){
 const overlay=cardOverlay;
 const entry=cardLookup[overlay.ids[overlay.index]];
 if(!entry||!advCards(entry.p).includes(entry.c.id)){cardOverlay=null;return}
 const {p,c}=entry, reward=overlay.kind==='reward',event=overlay.events?.[c.id],source=questionMap[c.questionId]?.source;
 const host=document.createElement('div');host.className='card-overlay';host.id='card-overlay';
 const count=overlay.ids.length;
 host.innerHTML='<section class="card-dialog '+(reward?'card-dialog-reward':'')+' rank-dialog rank-'+rankFor(c.id)+'" style="--cardaccent:'+cardColors[c.category]+'" role="dialog" aria-modal="true" aria-labelledby="card-dialog-title">'+
  '<header class="card-dialog-head"><div><p>'+(event?'ランクアップ！ +'+event.reward+' PT':reward?'新しい特色を発見！':p.name+'の特色図鑑')+'</p><h2 id="card-dialog-title">'+esc(c.name)+'</h2></div><button type="button" class="card-x" data-act="cardClose" aria-label="閉じる">×</button></header>'+
  '<div class="card-dialog-art '+(reward?'card-flip':'')+'">'+(reward?'<div class="card-sparkles" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i></div><div class="card-reveal-back" aria-hidden="true"><span>?</span></div>':'')+
  cardFigure(c,true,true)+'</div>'+
  '<div class="card-dialog-copy"><span class="card-detail-region">'+p.name+'・'+p.region+'地方</span><p>'+esc(c.desc)+'</p>'+rankMark(c.id)+'<p class="rank-next">'+esc(rankProgress(c.id))+'</p>'+(!reward&&source?'<a class="card-source" href="'+esc(source[1])+'" target="_blank" rel="noopener noreferrer">'+esc(source[0])+'でさらに学ぶ</a>':'')+'</div>'+
  '<div class="card-dialog-actions">'+(reward?'<button type="button" class="primary card-close-primary" data-act="cardNext">'+(overlay.index+1<count?'次のカードへ ('+(overlay.index+1)+' / '+count+')':'つづける')+'</button>'+(count>1?'<button type="button" class="secondary" data-act="cardClose">すべて閉じる</button>':''):'<button class="primary card-close-primary" data-act="growCard" data-val="'+c.id+'">'+(rankFor(c.id)===3?'応用問題に挑戦！':'このカードを復習')+'</button>'+(rankFor(c.id)===4?'<button class="secondary" data-act="growApp" data-val="'+c.id+'">応用問題を復習</button>':'')+'<button type="button" class="secondary" data-act="cardClose">'+(view.startsWith('museum')?'展示にもどる':'図鑑にもどる')+'</button>')+'</div>'+
  '</section>';
 app.append(host);
 host.querySelector('.card-close-primary')?.focus({preventScroll:true});
}
function advCollectionPage(){
 const ps=ADVENTURE.rows.filter(p=>advCollection==='すべて'||p.region===advCollection);
 const entries=ps.flatMap(p=>p.cards.map(c=>({p,c}))),owned=entries.filter(({c})=>ownedCard(c.id));
 const matches=c=>rankFilter==='all'||(rankFilter==='ready'?rankReady(c.id):rankFor(c.id)===Number(rankFilter));
 const filtered=entries.filter(({c})=>matches(c));
 return pageHeader('たんけん特色図鑑','日本の産業・自然・文化を見つけて育てよう。')+
 '<div class="adv-action-row"><button class="secondary" data-act="nav" data-val="adventure">‹ 全国地図へ</button><button class="primary" data-act="nav" data-val="grow">カードを育てよう！</button><button class="secondary" data-act="nav" data-val="museum">マイ博物館 ›</button></div><section class="panel"><div class="section-head"><h2>📚 '+owned.length+' / '+entries.length+'枚</h2></div>'+bar(owned.length,entries.length)+rankStats(owned,entries.length)+'<p class="notice">カードのイラストは学習用の表現です。</p><div class="adv-region-tabs" role="group" aria-label="地方">'+['すべて',...ADVENTURE.regions].map(r=>'<button data-act="advCollection" data-val="'+r+'" class="'+(r===advCollection?'active':'')+'" aria-pressed="'+(r===advCollection)+'">'+r+'</button>').join('')+'</div><div class="adv-region-tabs rank-filters" role="group" aria-label="ランク">'+[['all','すべて'],['ready','昇格できる'],...RANK_NAMES.map((n,i)=>[String(i),n])].map(([id,label])=>'<button data-act="rankFilter" data-val="'+id+'" class="'+(id===rankFilter?'active':'')+'" aria-pressed="'+(id===rankFilter)+'">'+label+'</button>').join('')+'</div><p class="notice">'+filtered.length+'枚 表示中</p></section>'+
 (filtered.length?ps.filter(p=>p.cards.some(matches)).map(p=>'<section class="panel"><div class="section-head"><h2>'+p.name+' <small>'+advCards(p).length+'/4</small></h2><button class="secondary" data-act="advVisit" data-val="'+p.id+'">たんけん ›</button></div><p class="rank-pref-progress">レインボー '+rankNumber(4,p.cards.map(c=>({c})))+' / 4枚</p><div class="adv-cards">'+p.cards.filter(matches).map(c=>advCardHTML(p,c,ownedCard(c.id))).join('')+'</div></section>').join(''):'<section class="panel empty"><h2>該当するカードがないよ</h2><p>地方やランクの条件を変えてみよう。</p></section>');
}
function advResult(s,n){
 const p=ADVENTURE.byId[s.adv.id],r=advRec(p.id),newly=s.adv.newly||[];
 return '<section class="adv-result-note"><h3>'+ (s.adv.masteredNow?'💎 '+p.name+'マスター！':s.adv.kind==='challenge'&&n>=4?'🚩 '+p.name+' クリア！':s.adv.kind==='challenge'?'あと少し！ 4問正解をめざそう。':'📚 '+p.name+'の復習を完了！')+'</h3><p>10問中 '+advLearned(p)+'問 正解・図鑑 '+advCards(p).length+'枚</p>'+
 (newly.length?'<p><strong>新しい地域に行けるようになったよ！</strong></p><div class="adv-action-row">'+newly.map(e=>'<button class="secondary" data-act="advVisit" data-val="'+e.id+'">'+ADVENTURE.byId[e.id].name+' ›</button>').join('')+'</div>':'')+
 (r.clear?'<p class="muted">解放済みの地域は、次にまちがえても閉じないよ。</p>':'')+'</section>';
}
// Canvas map: simplified real geographic polygons, local projection, region zoom and multi-touch.
function advBounds(features){
 let x0=Infinity,y0=Infinity,x1=-Infinity,y1=-Infinity;
 for(const f of features)for(const poly of f.p)for(const ring of poly)for(const [lon,lat] of ring){const x=lon*.81,y=-lat;x0=Math.min(x0,x);y0=Math.min(y0,y);x1=Math.max(x1,x);y1=Math.max(y1,y)}
 return [x0,y0,x1,y1];
}
function paintAdvMap(canvas,features,mini=false){
 if(!canvas||!features.length)return null;
 const w=canvas.clientWidth||380,h=canvas.clientHeight||340,dpr=Math.min(window.devicePixelRatio||1,2);
 canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);
 const ctx=canvas.getContext('2d');if(!ctx)return null;
 ctx.setTransform(dpr,0,0,dpr,0,0);
 ctx.clearRect(0,0,w,h);
 ctx.fillStyle=mini?'#e9f2e4':'#d9eef4';ctx.fillRect(0,0,w,h);
 const [x0,y0,x1,y1]=advBounds(features),scale=Math.min((w-24)/Math.max(.01,x1-x0),(h-26)/Math.max(.01,y1-y0))*(mini?1:advZoom);
 const ox=w/2-(x0+x1)/2*scale+(mini?0:advOffset[0]),oy=h/2-(y0+y1)/2*scale+(mini?0:advOffset[1]);
 const pos=([lon,lat])=>[lon*.81*scale+ox,-lat*scale+oy];
 const paths=[];
 for(const f of features){
  const path=new Path2D();
  for(const poly of f.p)for(const ring of poly){
   ring.forEach((pt,i)=>{const [x,y]=pos(pt);if(i===0)path.moveTo(x,y);else path.lineTo(x,y)});path.closePath();
  }
  ctx.fillStyle=mini?'#6aa782':advColors[advStatus(f.id)];ctx.fill(path,'evenodd');ctx.strokeStyle=mini?'#407b60':'#557477';ctx.lineWidth=mini?1.3:.8;ctx.stroke(path);
  paths.push({id:f.id,path});
 }
 if(!mini){
  const selected=paths.find(p=>p.id===advSelected);if(selected){ctx.lineWidth=2.8;ctx.strokeStyle='#173e43';ctx.stroke(selected.path)}
  // Label the selected prefecture with a pointer placed at its largest polygon.
  const visit=features.find(f=>f.id===advSelected);
  if(visit){
   const ring=visit.p.slice().sort((a,b)=>b[0].length-a[0].length)[0][0];
   const points=ring.map(pos),x=points.reduce((a,b)=>a+b[0],0)/points.length,y=points.reduce((a,b)=>a+b[1],0)/points.length;
   if(x>=0&&x<w&&y>=0&&y<h){ctx.beginPath();ctx.arc(x,y,5,0,2*Math.PI);ctx.fillStyle='#173e43';ctx.fill();ctx.font='bold 12px sans-serif';const name=ADVENTURE.byId[visit.id].name;ctx.lineWidth=4;ctx.strokeStyle='#ffffff';ctx.strokeText(name,Math.max(6,Math.min(w-66,x+8)),Math.max(15,y-7));ctx.fillStyle='#173e43';ctx.fillText(name,Math.max(6,Math.min(w-66,x+8)),Math.max(15,y-7))}
  }
 }
 return {ctx,paths,dpr};
}
function drawAdventure(){
 const mini=$('adv-mini');if(mini)paintAdvMap(mini,JAPAN_GEO.filter(x=>x.id===advSelected),true);
 const canvas=$('adv-map');if(!canvas)return;
 const features=JAPAN_GEO.filter(f=>advRegion==='全国'||ADVENTURE.byId[f.id].region===advRegion);
 let rendered=paintAdvMap(canvas,features),pointers=new Map(),moved=false,initial=null;
 const coords=e=>{const r=canvas.getBoundingClientRect();return [e.clientX-r.left,e.clientY-r.top]};
 const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
 const snapshot=()=>{const pts=[...pointers.values()];initial={pts,offset:[...advOffset],zoom:advZoom}};
 const draw=()=>{rendered=paintAdvMap(canvas,features)};
 canvas.onpointerdown=e=>{canvas.setPointerCapture?.(e.pointerId);if(!pointers.size)moved=false;pointers.set(e.pointerId,coords(e));if(pointers.size>1)moved=true;snapshot()};
 canvas.onpointermove=e=>{
  if(!pointers.has(e.pointerId)||!initial)return;pointers.set(e.pointerId,coords(e));
  const pts=[...pointers.values()];
  if(pts.length!==initial.pts.length){snapshot();return}
  if(pts.length===1){
   const dx=pts[0][0]-initial.pts[0][0],dy=pts[0][1]-initial.pts[0][1];
   if(Math.hypot(dx,dy)>7||moved){moved=true;advOffset=[initial.offset[0]+dx,initial.offset[1]+dy];draw()}
  }else if(pts.length>=2){
   const d0=distance(initial.pts[0],initial.pts[1]),d=distance(pts[0],pts[1]);if(d0>0){advZoom=Math.max(1,Math.min(5,initial.zoom*d/d0));const dx=(pts[0][0]+pts[1][0]-initial.pts[0][0]-initial.pts[1][0])/2,dy=(pts[0][1]+pts[1][1]-initial.pts[0][1]-initial.pts[1][1])/2;advOffset=[initial.offset[0]+dx,initial.offset[1]+dy];draw()}
  }
 };
 canvas.onpointerup=e=>{
  if(!pointers.has(e.pointerId))return;const point=coords(e);pointers.delete(e.pointerId);
  if(!moved&&rendered){
   const {ctx,paths,dpr}=rendered;
   const hit=[...paths].reverse().find(x=>ctx.isPointInPath(x.path,point[0]*dpr,point[1]*dpr,'evenodd'));
   if(hit){advSelected=hit.id;render();return}
  }
  snapshot();
 };
 canvas.onpointercancel=e=>{pointers.delete(e.pointerId);moved=true;snapshot()};
}

// Quests share existing question IDs, but keep their own durable attempt/results.
const ALL_QUESTS=QUEST_DATA.quests;
const QUEST_ICONS=['⛰️','🏭','🏯','📊','🤝'];
const QUEST_COLORS=['#307b71','#526986','#b46b33','#a57523','#6853a0'];
let questSelected='quest-23-0',questTab='available',questRegion='all',questPref='all',questKind='all',questPageIndex=0;
function ensureQuests(){
 if(!state.quests||typeof state.quests!=='object'||Array.isArray(state.quests))state.quests={records:{},history:[],daily:null};
 const s=state.quests;
 if(!s.records||typeof s.records!=='object'||Array.isArray(s.records))s.records={};
 if(!Array.isArray(s.history))s.history=[];
 return s;
}
function questRec(id,create=false){
 const recs=ensureQuests().records;
 if(create&&!recs[id])recs[id]={attempts:0,clears:0,perfect:0,best:0,cleared:false};
 return recs[id]||{};
}
function questAvailable(q){return !!q&&advStatus(q.pref)>0}
function questCount(qs=QUEST_DATA.quests){return qs.reduce((n,q)=>n+(questRec(q.id).cleared===true?1:0),0)}
function questPrefCount(id){return questCount(QUEST_DATA.quests.filter(q=>q.pref===id))}
function questPerfectCount(){return Object.values(ensureQuests().records).reduce((n,r)=>n+(r.perfect||0),0)}
function questBadgeDefs(){
 const Q=QUEST_DATA.quests;
 const defs=[['quest-first','📬','はじめての依頼達成','依頼を1件クリア',()=>questCount(),1]];
 for(const n of [5,10,20,30,50,75,100,125,150,175,200,225,235])defs.push(['quest-count-'+n,'🏅','依頼達成 '+n+'件','異なる依頼を'+n+'件クリア',()=>questCount(),n]);
 for(const p of ADVENTURE.rows)defs.push(['quest-pref-'+p.id,'📍',p.name+'の頼れる探検家','県内の5つの依頼をクリア',()=>questPrefCount(p.id),5]);
 for(const region of ADVENTURE.regions){
  const list=Q.filter(q=>ADVENTURE.byId[q.pref].region===region);
  defs.push(['quest-region-'+region,'🗾',region+(region==='北海道'?'':'地方')+'の依頼制覇','地域内の全依頼をクリア',()=>questCount(list),list.length]);
 }
 for(let k=0;k<5;k++){
  const list=Q.filter(q=>q.category===k);
  defs.push(['quest-kind-'+k,['⛰️','🏭','🏯','📊','🤝'][k],QUEST_DATA.categories[k]+'マスター','分類内の47依頼をクリア',()=>questCount(list),47]);
 }
 defs.push(['quest-all','🏆','全国たんけん依頼マスター','全235件の依頼をクリア',()=>questCount(),235]);
 for(const n of [1,5,10,25,50])defs.push(['quest-perfect-'+n,'🌟','依頼パーフェクト '+n+'回','依頼を満点でクリアした回数（再挑戦も含む）',()=>questPerfectCount(),n]);
 return defs;
}
function questHash(s){let h=2166136261;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619)}return h>>>0}
function dailyQuests(){
 const data=ensureQuests(),day=japanDay(),available=ALL_QUESTS.filter(questAvailable);
 if(data.daily?.day===day&&Array.isArray(data.daily.ids)&&data.daily.ids.length===Math.min(3,available.length)&&data.daily.ids.every(id=>questAvailable(QUEST_DATA.byId[id])))return data.daily.ids.map(id=>QUEST_DATA.byId[id]);
 const prev=new Set([...(data.daily?.ids||[]),...(data.daily?.previous||[])]),chosen=[];
 const score=q=>{
  const r=questRec(q.id),related=ADVENTURE.byId[q.pref].questions.filter(x=>x.unit===q.unit||x.id===ADVENTURE.byId[q.pref].cards.find(c=>c.id===q.cardId)?.questionId);
  const wrong=[q.question,...related].filter(x=>state.q[x.id]?.last===false).length;
  const elapsed=r.lastAt?Math.min(30,Math.max(0,(Date.now()-r.lastAt)/86400000)):30;
  return (r.cleared?0:20)+(r.active?6:0)+wrong*5+elapsed*.4+(prev.has(q.id)?-25:0)+questHash(day+'|'+q.id)%1000/1000;
 };
 const remaining=available.map(q=>({q,score:score(q)}));
 while(chosen.length<3&&remaining.length){
  remaining.sort((a,b)=>(b.score-(chosen.some(q=>q.category===b.q.category)?8:0)-(chosen.some(q=>q.pref===b.q.pref)?4:0))-(a.score-(chosen.some(q=>q.category===a.q.category)?8:0)-(chosen.some(q=>q.pref===a.q.pref)?4:0)));
  chosen.push(remaining.shift().q);
 }
 data.daily={day,ids:chosen.map(q=>q.id),previous:(data.daily?.ids||[]).slice(0,3)};
 save();return chosen;
}
function questHome(){
 const daily=dailyQuests(),n=questCount();
 return '<button class="quest-home" data-act="nav" data-val="quests"><span class="quest-home-art" aria-hidden="true"><span>✉</span><span>📋</span></span><span><strong>全国たんけん依頼所</strong><small>全国から届いた依頼を解決しよう！</small><span class="quest-home-progress">'+n+' / 235件 クリア　今日のおすすめ '+daily.length+'件</span></span><span class="adv-home-arrow">›</span></button>';
}
function questState(q){
 const r=questRec(q.id);
 return r.active?'active':r.cleared?'clear':!questAvailable(q)?'locked':'new';
}
function questStatus(q){
 const k=questState(q);return '<span class="quest-status quest-'+k+'">'+({active:'挑戦中',clear:'クリア済み',locked:'未解放',new:'未クリア'})[k]+'</span>';
}
function questCard(q){
 const p=ADVENTURE.byId[q.pref],r=questRec(q.id),c=cardLookup[q.cardId]?.c,available=questAvailable(q);
 return '<article class="quest-card" style="--qc:'+QUEST_COLORS[q.category]+'"><button class="quest-card-open" data-act="questOpen" data-val="'+q.id+'" aria-label="'+esc(q.title+'・'+p.name)+'">'+
 '<span class="quest-thumb">'+(available&&c?'<img width="92" height="92" src="'+cardImage(c)+'" alt="" loading="lazy">':'<span aria-hidden="true">'+QUEST_ICONS[q.category]+'</span>')+'</span><span class="quest-card-copy"><span class="quest-card-meta">'+esc(p.name)+' · '+QUEST_DATA.categories[q.category]+'</span><strong>'+esc(q.title)+'</strong><small>'+levels[q.level]+'・'+q.count+'問　初回 '+q.reward+' PT</small>'+questStatus(q)+(r.best?' <small>最高 '+r.best+' / '+q.count+'問</small>':'')+'</span></button></article>';
}
function questTabs(){
 const tabs=[['available','挑戦できる'],['new','未クリア'],['active','挑戦中'],['clear','クリア済み'],['all','全国すべて']];
 return '<div class="adv-region-tabs quest-tabs" role="group" aria-label="依頼の状態">'+tabs.map(([k,t])=>'<button data-act="questTab" data-val="'+k+'" aria-pressed="'+(questTab===k)+'" class="'+(questTab===k?'active':'')+'">'+t+'</button>').join('')+'</div>';
}
function questSelect(label,key,options,value){
 return '<label class="quest-field">'+label+'<select data-quest-filter="'+key+'" aria-label="'+label+'">'+options.map(([id,t])=>'<option value="'+esc(id)+'" '+(String(id)===String(value)?'selected':'')+'>'+esc(t)+'</option>').join('')+'</select></label>';
}
function questFiltered(){
 return ALL_QUESTS.filter(q=>{
  const state=questState(q),p=ADVENTURE.byId[q.pref];
  return (questRegion==='all'||p.region===questRegion)&&(questPref==='all'||String(p.id)===questPref)&&(questKind==='all'||String(q.category)===questKind)&&
  (questTab==='all'||questTab==='available'&&questAvailable(q)||questTab==='new'&&!questRec(q.id).cleared&&!questRec(q.id).active||questTab==='active'&&state==='active'||questTab==='clear'&&questRec(q.id).cleared);
 });
}
function questBoard(){
 const daily=dailyQuests(),n=questCount(),all=questFiltered(),pageSize=15,pages=Math.max(1,Math.ceil(all.length/pageSize));
 questPageIndex=Math.min(questPageIndex,pages-1);
 const selectable=ADVENTURE.rows.filter(p=>questRegion==='all'||p.region===questRegion);
 return pageHeader('全国たんけん依頼所','全国から届いた手紙。気になる依頼から挑戦しよう！')+storyHomeCard()+
 '<section class="panel quest-top"><div class="section-head"><h2>全国の依頼達成</h2><button class="secondary" data-act="nav" data-val="questRecord">記録帳を見る</button></div><div class="quest-top-count"><strong>'+n+' <small>/ 235件</small></strong><span>'+percent(n,235)+'%</span></div>'+bar(n,235,'#247c68')+'</section>'+
 '<section class="panel quest-daily"><div class="section-head"><h2>今日のおすすめ依頼</h2><span class="muted">'+japanDay().slice(5).replace('-','月')+'日</span></div><div class="quest-grid">'+daily.map(questCard).join('')+'</div><p class="notice">毎日3件をおすすめするよ。おすすめ以外もいつでも挑戦できるよ。</p></section>'+
 '<section class="panel"><div class="section-head"><h2>依頼掲示板</h2><span class="muted">'+all.length+'件</span></div>'+questTabs()+
 '<div class="quest-filters">'+questSelect('地方','region',[['all','すべて'],...ADVENTURE.regions.map(r=>[r,r+(r==='北海道'?'':'地方')])],questRegion)+questSelect('都道府県','pref',[['all','すべて'],...selectable.map(p=>[p.id,p.name])],questPref)+questSelect('分類','kind',[['all','すべて'],...QUEST_DATA.categories.map((s,i)=>[i,s])],questKind)+'</div>'+
 '<div class="quest-grid">'+(all.length?all.slice(questPageIndex*pageSize,(questPageIndex+1)*pageSize).map(questCard).join(''):'<p class="muted quest-empty">この条件に合う依頼はないよ。条件を変えてみよう。</p>')+'</div>'+
 (pages>1?'<div class="quest-pagination"><button class="secondary" data-act="questPage" data-val="-1" '+(questPageIndex===0?'disabled':'')+'>前の15件</button><strong>'+(questPageIndex+1)+' / '+pages+'</strong><button class="secondary" data-act="questPage" data-val="1" '+(questPageIndex+1===pages?'disabled':'')+'>次の15件</button></div>':'')+'</section>';
}
function openQuest(id){
 if(!QUEST_DATA.byId[id])return;questSelected=id;go('questDetail');
}
function questDetailPage(){
 const q=QUEST_DATA.byId[questSelected],p=ADVENTURE.byId[q.pref],r=questRec(q.id),c=cardLookup[q.cardId].c,available=questAvailable(q),isOwned=ownedCard(c.id);
 return pageHeader(p.name+'からの依頼',QUEST_DATA.categories[q.category])+
 '<div class="adv-action-row"><button class="secondary" data-act="nav" data-val="quests">依頼掲示板へ</button><button class="secondary" data-act="advVisit" data-val="'+p.id+'">'+p.name+'のページ</button></div>'+
 '<section class="panel quest-letter" style="--qc:'+QUEST_COLORS[q.category]+'"><div class="quest-letter-hero">'+(available?'<img src="'+cardImage(c)+'" alt="'+esc(c.name)+'の学習用イラスト" width="304" height="304">':'<div class="quest-letter-lock" aria-hidden="true">'+QUEST_ICONS[q.category]+'</div>')+'<div><span class="quest-letter-from">架空の依頼者：'+esc(p.name+'の'+q.actor)+'</span><h2>'+esc(q.title)+'</h2>'+questStatus(q)+'<div class="quest-level">'+levels[q.level]+'／'+q.count+'問　初回達成報酬 '+q.reward+' PT</div></div></div>'+
 '<div class="quest-brief"><h3>依頼の内容</h3><p>'+esc(q.request)+'</p><strong>調べたいこと</strong><p>'+esc(q.question.q.replace(p.name+'：',''))+'</p></div>'+
 '<div class="quest-detail-notes"><div><strong>関連する単元</strong><p>'+unitMap[q.unit].icon+' '+unitMap[q.unit].title+'</p></div><div><strong>クリア条件</strong><p>'+q.count+'問中'+Math.ceil(q.count*.8)+'問以上正解 ＋ 中心問題に正解</p></div></div>'+
 (isOwned?'<div class="quest-related"><img src="'+cardImage(c)+'" width="54" height="54" alt=""><span>この地域のカード：'+esc(c.name)+'　'+rankMark(c.id)+'<br><small>対応する地域クイズの正解はカード育成にも反映されるよ。</small></span></div>':'')+
 (r.attempts?'<p class="notice">これまで '+r.attempts+'回挑戦・最高 '+r.best+' / '+q.count+'問'+(r.cleared?'・初回達成報酬 獲得済み':'')+'</p>':'')+
 (r.active?'<p class="notice">前回は '+r.active.answers.length+' / '+q.count+'問まで回答済み。続きからできるよ。</p>':'')+
 '<p class="source-note">参考資料：<a href="'+esc(q.source[1])+'" target="_blank" rel="noopener noreferrer">'+esc(q.source[0])+'</a>'+(q.category===3?'（クエストの数値は架空の練習用資料）':'')+'</p>'+
 '<p class="notice">時間制限なし。間違えてもポイントは減らないよ。</p>'+
 (available?'<button class="primary quest-start" data-act="questStart" data-val="'+q.id+'">'+(r.active?'つづきから挑戦する':r.cleared?'もう一度挑戦する':'依頼を受ける')+'</button>':'<div class="adv-lock"><strong>この地域はまだ未解放だよ</strong><p>全国たんけんモードでつながる都道府県をクリアしよう。</p><button class="secondary" data-act="advVisit" data-val="'+p.id+'">解放ルートを見る</button></div>')+'</section>';
}
function questPool(q){
 const p=ADVENTURE.byId[q.pref],relatedCard=cardLookup[q.cardId]?.c;
 const priority=[[6,4,1,8],[2,3,7,8],[5,3,4,0],[9,8,6,2],[7,6,2,3,4,5]][q.category];
 const used=new Set(),local=[];
 const add=x=>{if(x&&!used.has(x.id)&&x.id!==q.question.id){used.add(x.id);local.push(x)}};
 // Always include the associated card's regular discovery question, never a locked rank application.
 add(questionMap[relatedCard.questionId]);priority.forEach(i=>add(p.questions[i]));
 const localCount=q.count===10?6:3;
 if(local.length<localCount)p.questions.forEach(add);
 const picked=local.slice(0,localCount);
 const ids=new Set(picked.map(x=>x.id));
 const candidates=QUESTIONS.filter(x=>x.unit===q.unit&&!ids.has(x.id)&&x.level<=q.level+1);
 const extras=selectQuestions(candidates,q.count-1-picked.length);
 const all=[...picked,...extras];
 if(all.length!==q.count-1)for(const x of p.questions)if(all.length<q.count-1&&!all.some(y=>y.id===x.id))all.push(x);
 if(all.length!==q.count-1||new Set(all.map(x=>x.id)).size!==all.length)throw Error('依頼出題構成 '+q.id);
 return [...shuffle(all),q.question];
}
function persistQuestAttempt(s){
 if(!s?.quest)return;
 const rec=questRec(s.quest.id,true);
 rec.active={items:s.items.map(q=>({id:q.id,order:q.order})),answers:s.answers.map(a=>({choice:a.choice,rankUps:a.rankUps||[]})),index:s.index,points:s.points,newBadges:s.newBadges,rankUps:s.rankUps||[],startedAt:s.quest.startedAt};
}
function restoreQuestAttempt(q,a){
 if(!a||!Array.isArray(a.items)||a.items.length!==q.count||!Array.isArray(a.answers)||a.answers.length>q.count||!Number.isInteger(a.index)||a.index<0||a.index>=q.count||a.answers.length<a.index||a.answers.length>a.index+1)return null;
 const items=a.items.map(o=>{const x=questionMap[o.id];return x&&Array.isArray(o.order)&&o.order.length===4&&new Set(o.order).size===4&&x.opts.every(v=>o.order.includes(v))?{...x,order:[...o.order]}:null});
 if(items.some(x=>!x)||new Set(items.map(x=>x.id)).size!==q.count||items.at(-1).id!==q.question.id||items.some(x=>x.cardId))return null;
 const answers=a.answers.map((o,i)=>items[i].order.includes(o.choice)?{q:items[i],choice:o.choice,ok:o.choice===items[i].correct,rankUps:Array.isArray(o.rankUps)?o.rankUps:[]}:null);
 if(answers.some(x=>!x))return null;
 return {items,answers,index:a.index,title:ADVENTURE.byId[q.pref].name+'・'+q.title,points:Number(a.points)||0,pool:items.map(x=>questionMap[x.id]),balanced:false,mode:'all',newBadges:Array.isArray(a.newBadges)?a.newBadges:[],rankUps:Array.isArray(a.rankUps)?a.rankUps:[],quest:{id:q.id,startedAt:a.startedAt||Date.now()}};
}
function startQuest(id){
 const q=QUEST_DATA.byId[id];if(!questAvailable(q)||view==='quiz'||cardOverlay)return;
 questSelected=id;const r=questRec(id,true);
 session=restoreQuestAttempt(q,r.active);
 if(!session){
  const pool=questPool(q),items=pool.map(x=>({...x,order:shuffle(x.opts)}));
  session={items,title:ADVENTURE.byId[q.pref].name+'・'+q.title,index:0,answers:[],points:0,pool,balanced:false,mode:'all',newBadges:[],rankUps:[],quest:{id,startedAt:Date.now()}};
 }
 persistQuestAttempt(session);save();go('quiz');
}
function questOnComplete(s,n){
 if(!s.quest)return;
 const q=QUEST_DATA.byId[s.quest.id],r=questRec(q.id,true);
 const core=s.answers.some(a=>a.q.id===q.question.id&&a.ok),passed=n>=Math.ceil(q.count*.8)&&s.items.length===q.count&&core;
 const first=passed&&!r.cleared,bonus=first?q.reward:0;
 r.attempts=(r.attempts||0)+1;r.best=Math.max(r.best||0,n);r.lastAt=Date.now();r.lastScore=n;r.lastCore=core;r.lastPassed=passed;
 if(passed){r.cleared=true;r.clears=(r.clears||0)+1;if(n===q.count)r.perfect=(r.perfect||0)+1;if(first){r.firstClearedAt=Date.now();state.points+=bonus;s.points+=bonus}}
 delete r.active;
 s.quest.passed=passed;s.quest.core=core;s.quest.first=first;s.quest.bonus=bonus;
 const d=ensureQuests();d.history.unshift({id:q.id,day:japanDay(),score:n,total:q.count,passed,first});d.history=d.history.slice(0,100);
}
function questResult(r){
 if(!r.quest)return '';
 const q=QUEST_DATA.byId[r.quest.id],p=ADVENTURE.byId[q.pref],c=cardLookup[q.cardId].c;
 const status=r.quest.passed?'依頼達成！':'あと一歩！';
 return '<section class="quest-result '+(r.quest.passed?'quest-win':'quest-try')+'"><div class="quest-result-head"><img src="'+cardImage(c)+'" width="74" height="74" alt=""><div><h3>'+status+'</h3><p>'+p.name+'の'+esc(q.actor)+'</p></div></div><p>'+esc(r.quest.passed?q.thanks:'調査してくれてありがとう。解説を読んで、もう一度挑戦してみよう！')+'</p><p class="quest-result-check">中心問題：'+(r.quest.core?'✓ 正解':'もう一度考えよう')+'　'+(r.quest.bonus?'初回報酬 +'+r.quest.bonus+' PT':r.quest.passed?'初回報酬は受け取り済み':'初回報酬はクリア時に獲得')+'</p><div class="quest-result-progress"><strong>'+p.name+' '+questPrefCount(p.id)+' / 5件</strong><strong>全国 '+questCount()+' / 235件</strong></div>'+bar(questCount(),235,'#247c68')+'</section>';
}
function questPrefBoard(id){
 const p=ADVENTURE.byId[id];if(!p)return;
 questRegion=p.region;questPref=String(id);questKind='all';questTab='all';questPageIndex=0;go('quests');
}
function questPrefSection(p){
 const list=ALL_QUESTS.filter(q=>q.pref===p.id);
 return '<section class="panel quest-pref-section"><div class="section-head"><h2>全国たんけん依頼 '+questPrefCount(p.id)+' / 5件</h2><button class="secondary" data-act="questPrefBoard" data-val="'+p.id+'">依頼一覧</button></div><p class="notice">'+(advStatus(p.id)?'この地域の依頼に挑戦できるよ。':'地域を解放すると依頼に挑戦できるよ。')+'</p><div class="quest-pref-stamps">'+list.map(q=>'<button data-act="questOpen" data-val="'+q.id+'" class="'+(questRec(q.id).cleared?'done':'')+'" aria-label="'+esc(q.title+'・'+(questRec(q.id).cleared?'達成':'未達成'))+'"><span>'+QUEST_ICONS[q.category]+'</span><small>'+['自然','産業','文化','資料','課題'][q.category]+'</small><strong>'+(questRec(q.id).cleared?'✓':questRec(q.id).active?'途中':'未')+'</strong></button>').join('')+'</div></section>';
}
function questRecordPage(){
 const n=questCount(),qs=ensureQuests();
 return pageHeader('全国たんけん記録帳','地域やテーマごとの学びの足あと')+
 '<div class="adv-action-row"><button class="secondary" data-act="nav" data-val="quests">依頼掲示板へ</button></div><section class="panel"><h2>全国の達成状況</h2><div class="quest-top-count"><strong>'+n+' <small>/ 235件</small></strong><span>'+percent(n,235)+'%</span></div>'+bar(n,235,'#247c68')+
 '<div class="quest-record-stats"><div><strong>'+questPerfectCount()+'</strong><span>満点クリア回数</span></div><div><strong>'+Object.values(qs.records).filter(r=>r.active).length+'</strong><span>挑戦中の依頼</span></div><div><strong>'+qs.history.filter(h=>h.day===japanDay()).length+'</strong><span>今日の完了回数</span></div></div></section>'+
 '<section class="panel"><h2>分類別の達成</h2><div class="quest-progress-list">'+QUEST_DATA.categories.map((t,i)=>{const c=questCount(ALL_QUESTS.filter(q=>q.category===i));return '<div><strong>'+QUEST_ICONS[i]+' '+t+'</strong><span>'+c+' / 47件</span>'+bar(c,47,QUEST_COLORS[i])+'</div>'}).join('')+'</div></section>'+
 '<section class="panel"><h2>地方・都道府県別の達成</h2>'+ADVENTURE.regions.map(region=>{const ps=ADVENTURE.rows.filter(p=>p.region===region),list=ALL_QUESTS.filter(q=>ps.some(p=>p.id===q.pref)),c=questCount(list);return '<div class="quest-region-record"><div class="section-head"><h3>'+region+(region==='北海道'?'':'地方')+'</h3><span>'+c+' / '+list.length+'件</span></div>'+bar(c,list.length,'#247c68')+'<div class="quest-record-grid">'+ps.map(p=>'<button data-act="questPrefBoard" data-val="'+p.id+'" aria-label="'+p.name+' '+questPrefCount(p.id)+'件達成"><strong>'+p.name+'</strong><span aria-hidden="true">'+ALL_QUESTS.filter(q=>q.pref===p.id).map(q=>questRec(q.id).cleared?'★':'☆').join(' ')+'</span><small>'+questPrefCount(p.id)+' / 5件</small></button>').join('')+'</div></div>'}).join('')+'</section>'+
 '<section class="panel"><h2>今日の挑戦</h2><div class="quest-history">'+(ALL_QUESTS.filter(q=>questRec(q.id).active&&japanDay(questRec(q.id).active.startedAt)===japanDay()).map(q=>'<button class="quest-history-row" data-act="questOpen" data-val="'+q.id+'"><span>'+esc(q.title)+'</span><strong>挑戦中 '+questRec(q.id).active.answers.length+'/'+q.count+'</strong></button>').join('')||'<p class="muted">今日始めた挑戦中の依頼はないよ。</p>')+'</div><h2>最近の依頼履歴</h2><div class="quest-history">'+(qs.history.length?qs.history.slice(0,20).map(h=>{const q=QUEST_DATA.byId[h.id];return q?'<button class="quest-history-row" data-act="questOpen" data-val="'+q.id+'"><span><small>'+esc(h.day)+' · '+ADVENTURE.byId[q.pref].name+'</small><br>'+esc(q.title)+'</span><strong>'+h.score+' / '+h.total+'問<br><small>'+(h.passed?'クリア':'再挑戦できるよ')+'</small></strong></button>':''}).join(''):'<p class="muted">まだ依頼の記録はありません。</p>')+'</div></section>';
}

// Museum: cards remain owned in the existing adventure data. Rooms and favorites
// store IDs only; card rank and theme completion are derived from current learning.
const MUSEUM_HALLS=[
 {id:0,title:'農林水産物の展示室',icon:'🌾',color:'#467a54',intro:'日本各地の農業・林業・水産業の特色',unlock:0,cost:0},
 {id:1,title:'ものづくりの展示室',icon:'🏭',color:'#526eaa',intro:'伝統工芸や工業の技と地域の工夫',unlock:4,cost:80},
 {id:2,title:'自然・名所の展示室',icon:'⛰️',color:'#287e9a',intro:'地形、自然環境や各地の名所',unlock:12,cost:180},
 {id:3,title:'食・文化の展示室',icon:'🏯',color:'#a16a3e',intro:'特色ある食文化、祭り、歴史と暮らし',unlock:24,cost:300}
];
const MUSEUM_LEVELS=['未開室','基本展示','充実展示','特別展示室'];
const MUSEUM_EXHIBITS=[
 ...ADVENTURE.regions.map((region,i)=>({id:'region-'+i,title:region+(region==='北海道'?'':'地方')+'の特色展',group:'地方別',region,icon:'🗾',entries:ADVENTURE.rows.filter(p=>p.region===region).flatMap(p=>p.cards.map(c=>({p,c})))})),
 ...MUSEUM_HALLS.map(h=>({id:'theme-'+h.id,title:ADVENTURE.topics[h.id]+'全国展',group:'テーマ別',icon:h.icon,entries:Object.values(cardLookup).filter(({c})=>c.category===h.id)}))
];
let museumHall=0,museumSpecial='region-0',museumFilter='all',museumPageIndex=0,museumPending=null;
const museumEntries=id=>Object.values(cardLookup).filter(({c})=>c.category===id);
function ensureMuseum(){
 if(!state.museum||typeof state.museum!=='object'||Array.isArray(state.museum))state.museum={};
 const m=state.museum;
 if(!m.rooms||typeof m.rooms!=='object'||Array.isArray(m.rooms))m.rooms={};
 for(const h of MUSEUM_HALLS){const n=m.rooms[h.id];m.rooms[h.id]=Number.isInteger(n)&&n>=0&&n<=3?Math.max(h.id===0?1:0,n):h.id===0?1:0}
 m.featured=Array.isArray(m.featured)?[...new Set(m.featured.filter(id=>typeof id==='string'&&ownedCard(id)))].slice(0,4):[];
 return m;
}
const museumOwned=entries=>entries.filter(({c})=>ownedCard(c.id));
const museumRoomLevel=id=>ensureMuseum().rooms[id]||0;
const museumComplete=e=>e.entries.length>0&&museumOwned(e.entries).length===e.entries.length;
const museumCompleted=()=>MUSEUM_EXHIBITS.filter(museumComplete).length;
const museumOpenCount=()=>MUSEUM_HALLS.filter(h=>museumRoomLevel(h.id)>0).length;
function museumRequirements(id){
 const h=MUSEUM_HALLS[id],level=museumRoomLevel(id);
 if(!h||level>=3)return null;
 const entries=museumEntries(id),owned=museumOwned(entries),silver=rankNumber(2,owned),gold=rankNumber(3,owned);
 if(level===0)return {target:1,cost:h.cost,label:'展示室をひらく',checks:[{label:'図鑑カードを '+h.unlock+' 枚発見',n:ownedEntries().length,goal:h.unlock}]};
 if(level===1)return {target:2,cost:100,label:'充実展示に拡張',checks:[{label:'このテーマのカードを 4 枚発見',n:owned.length,goal:4},{label:'シルバー以上 1 枚',n:silver,goal:1}]};
 return {target:3,cost:250,label:'特別展示室に拡張',checks:[{label:'このテーマのカードを 10 枚発見',n:owned.length,goal:10},{label:'ゴールド以上 3 枚',n:gold,goal:3}]};
}
const museumEligible=r=>!!r&&r.checks.every(c=>c.n>=c.goal)&&Number.isFinite(state.points)&&state.points>=r.cost;
function museumAskUpgrade(id){
 const r=museumRequirements(id);
 if(!museumEligible(r))return;
 museumPending={id,target:r.target,cost:r.cost};render();
 document.querySelector('[data-act="museumConfirm"]')?.focus({preventScroll:true});
}
function museumConfirmUpgrade(){
 const pending=museumPending;
 museumPending=null;
 if(!pending)return;
 const r=museumRequirements(pending.id);
 if(!museumEligible(r)||r.target!==pending.target||r.cost!==pending.cost){render();return}
 state.points-=r.cost;ensureMuseum().rooms[pending.id]=r.target;save();
 toast(MUSEUM_HALLS[pending.id].title+'：'+MUSEUM_LEVELS[r.target]+'になったよ！');
 render();
}
function museumOpenHall(id){
 if(!MUSEUM_HALLS[id])return;
 museumHall=id;museumFilter='all';museumPageIndex=0;go('museumHall');
}
function museumOpenSpecial(id){
 if(!MUSEUM_EXHIBITS.some(e=>e.id===id))return;
 museumSpecial=id;museumFilter='all';museumPageIndex=0;go('museumSpecial');
}
function museumToggleFeature(id){
 if(!ownedCard(id))return;
 const m=ensureMuseum(),i=m.featured.indexOf(id);
 if(i>=0)m.featured.splice(i,1);
 else if(m.featured.length<4)m.featured.push(id);
 else {toast('お気に入り展示は4枚まで。先に1枚はずそう。');return}
 save();render();
}
function museumHome(){
 return '<button class="museum-home" data-act="nav" data-val="museum"><span class="museum-home-icon" aria-hidden="true">🏛️</span><span><strong>マイたんけん博物館</strong><small>集めたカードを展示して、博物館を発展させよう！</small><span>'+museumOpenCount()+' / 4 室　｜　特別展 '+museumCompleted()+' / '+MUSEUM_EXHIBITS.length+' 完成</span></span><span class="adv-home-arrow">›</span></button>';
}
function museumUpgradePanel(id){
 const r=museumRequirements(id),h=MUSEUM_HALLS[id];
 if(!r)return '<p class="museum-done">最高レベルの展示室です！</p>';
 const ready=museumEligible(r),pending=museumPending?.id===id;
 return '<div class="museum-requirements"><h3>'+r.label+'</h3><ul>'+r.checks.map(c=>'<li><span>'+ (c.n>=c.goal?'✓':'○')+' '+c.label+'</span><strong>'+Math.min(c.n,c.goal)+' / '+c.goal+'</strong></li>').join('')+'<li><span>'+(state.points>=r.cost?'✓':'○')+' 必要ポイント</span><strong>'+fmt(r.cost)+' PT</strong></li></ul>'+
 (pending?'<div class="museum-confirm" role="group" aria-label="拡張の確認"><p>'+fmt(r.cost)+' PTを使って'+MUSEUM_LEVELS[r.target]+'にする？</p><div class="adv-action-row"><button class="secondary" data-act="museumCancel">やめる</button><button class="primary" data-act="museumConfirm">決定する</button></div></div>':
 '<button class="primary museum-upgrade-button" data-act="museumUpgrade" data-val="'+id+'" '+(ready?'':'disabled')+'>'+r.label+'（'+fmt(r.cost)+' PT）</button>')+'</div>';
}
function museumHallTile(h){
 const entries=museumEntries(h.id),owned=museumOwned(entries),lv=museumRoomLevel(h.id);
 const pics=owned.slice().sort((a,b)=>rankFor(b.c.id)-rankFor(a.c.id)).slice(0,3);
 return '<article class="museum-room museum-level-'+lv+'" style="--museum-accent:'+h.color+'"><button class="museum-room-open" data-act="museumHall" data-val="'+h.id+'"><div class="museum-room-preview">'+(lv&&pics.length?pics.map(({c})=>'<img src="'+cardImage(c)+'" loading="lazy" decoding="async" alt="">').join(''):'<span class="museum-room-icon" aria-hidden="true">'+h.icon+'</span>')+'<span class="museum-room-level">'+(lv?'Lv.'+lv+' '+MUSEUM_LEVELS[lv]:'🔒 未開室')+'</span></div><div class="museum-room-copy"><strong>'+h.title+'</strong><small>'+h.intro+'</small><div class="museum-room-count"><span>発見 '+owned.length+' / '+entries.length+' 枚</span><span>›</span></div>'+bar(owned.length,entries.length,h.color)+'</div></button></article>';
}
function museumFeatured(){
 const m=ensureMuseum();
 return '<section class="panel museum-favorites"><div class="section-head"><h2>わたしのお気に入り展示</h2><span class="muted">'+m.featured.length+' / 4枚</span></div><p class="muted">展示室でカードを選ぶと、ここにかざれるよ。いつでも変更できるよ。</p><div class="museum-feature-grid">'+Array.from({length:4},(_,i)=>{
 const entry=cardLookup[m.featured[i]];if(!entry)return '<div class="museum-empty-slot"><span aria-hidden="true">＋</span><span>展示スペース</span></div>';
 const {c,p}=entry;return '<div class="museum-feature-card rank-'+rankFor(c.id)+'"><button data-act="cardOpen" data-val="'+c.id+'" aria-label="'+esc(c.name)+'の詳細"><img src="'+cardImage(c)+'" alt="" loading="lazy"><strong>'+esc(c.name)+'</strong><small>'+p.name+'・'+RANK_NAMES[rankFor(c.id)]+'</small></button><button class="museum-feature-action" data-act="museumFeature" data-val="'+c.id+'">展示からはずす</button></div>';
 }).join('')+'</div></section>';
}
function museumPage(){
 const owned=ownedEntries(),total=Object.keys(cardLookup).length;
 return pageHeader('マイたんけん博物館','たんけんで見つけた日本の特色を展示しよう！')+
 '<section class="museum-banner"><div><h2>わたしだけの日本博物館</h2><p>カードを集め、復習で育て、ポイントで展示室を広げよう。</p><div class="museum-banner-stats"><div><strong>'+owned.length+'<small> / '+total+'</small></strong><span>発見した展示品</span></div><div><strong>'+museumOpenCount()+'<small> / 4</small></strong><span>開室</span></div><div><strong>'+museumCompleted()+'<small> / '+MUSEUM_EXHIBITS.length+'</small></strong><span>完成した特別展</span></div></div></div><div class="museum-building" aria-hidden="true"><span>🏛️</span><strong>'+('★'.repeat(Math.max(1,museumOpenCount())))+'</strong></div></section>'+
 cmHomeCard()+'<section class="museum-section"><div class="section-head"><h2>4つの展示室</h2><span class="muted">展示室をタッチ</span></div><div class="museum-rooms">'+MUSEUM_HALLS.map(museumHallTile).join('')+'</div></section>'+
 museumFeatured()+
 '<section class="panel"><div class="section-head"><h2>特別展</h2><strong>'+museumCompleted()+' / '+MUSEUM_EXHIBITS.length+' 完成</strong></div><p class="muted">同じ地方やテーマのカードを全部集めると、特別展が完成！ 展示室の拡張とは別に、いつでも見られるよ。</p>'+['地方別','テーマ別'].map(group=>'<h3 class="museum-group-title">'+group+'</h3><div class="museum-exhibits">'+MUSEUM_EXHIBITS.filter(e=>e.group===group).map(e=>{const n=museumOwned(e.entries).length,done=museumComplete(e);return '<button class="museum-exhibit '+(done?'museum-exhibit-done':'')+'" data-act="museumSpecial" data-val="'+e.id+'"><span aria-hidden="true">'+e.icon+'</span><span><strong>'+e.title+'</strong><small>'+n+' / '+e.entries.length+'枚'+(done?'・完成！':'')+'</small>'+bar(n,e.entries.length,'#2a826f')+'</span><span>›</span></button>'}).join('')+'</div>').join('')+'</section>'+
 '<div class="adv-action-row"><button class="primary" data-act="nav" data-val="adventure">全国たんけんへ ›</button><button class="secondary" data-act="nav" data-val="grow">カードを育てる ›</button></div>';
}
function museumDisplayEntries(entries){
 const filtered=entries.filter(({c})=>museumFilter==='all'||(museumFilter==='owned'?ownedCard(c.id):museumFilter==='missing'?!ownedCard(c.id):rankFor(c.id)===Number(museumFilter)));
 const pages=Math.max(1,Math.ceil(filtered.length/12));museumPageIndex=Math.min(museumPageIndex,pages-1);
 const feature=ensureMuseum().featured;
 return '<div class="adv-region-tabs museum-filter" role="group" aria-label="展示品の絞り込み">'+[['all','すべて'],['owned','発見済み'],['missing','未発見'],...RANK_NAMES.slice(1).map((n,i)=>[String(i+1),n])].map(([id,label])=>'<button data-act="museumFilter" data-val="'+id+'" class="'+(museumFilter===id?'active':'')+'" aria-pressed="'+(museumFilter===id)+'">'+label+'</button>').join('')+'</div><p class="notice">'+filtered.length+'枚・'+(museumPageIndex+1)+' / '+pages+'ページ</p>'+
 (filtered.length?'<div class="museum-card-grid">'+filtered.slice(museumPageIndex*12,(museumPageIndex+1)*12).map(({p,c})=>'<div class="museum-card-item">'+advCardHTML(p,c,ownedCard(c.id))+(ownedCard(c.id)?'<button class="museum-feature-action '+(feature.includes(c.id)?'is-featured':'')+'" data-act="museumFeature" data-val="'+c.id+'" aria-pressed="'+feature.includes(c.id)+'">'+(feature.includes(c.id)?'★ お気に入り展示中':'☆ お気に入りにかざる')+'</button>':'<button class="museum-feature-action" data-act="advVisit" data-val="'+p.id+'">'+p.name+'をたんけん ›</button>')+'</div>').join('')+'</div>':'<p class="museum-empty">この条件に合うカードはまだないよ。</p>')+
 (pages>1?'<div class="museum-pagination"><button class="secondary" data-act="museumPage" data-val="-1" '+(museumPageIndex===0?'disabled':'')+'>‹ 前へ</button><span>'+(museumPageIndex+1)+' / '+pages+'</span><button class="secondary" data-act="museumPage" data-val="1" '+(museumPageIndex===pages-1?'disabled':'')+'>次へ ›</button></div>':'');
}
function museumHallPage(){
 const h=MUSEUM_HALLS[museumHall],lv=museumRoomLevel(h.id),entries=museumEntries(h.id),owned=museumOwned(entries);
 return pageHeader(h.title,h.intro)+'<button class="secondary adv-back" data-act="nav" data-val="museum">‹ 博物館へ</button>'+
 '<section class="panel museum-hall-detail museum-level-'+lv+'" style="--museum-accent:'+h.color+'"><div class="museum-hall-heading"><span aria-hidden="true">'+h.icon+'</span><div><h2>'+(lv?'Lv.'+lv+' '+MUSEUM_LEVELS[lv]:'まだ開室していないよ')+'</h2><p>発見 '+owned.length+' / '+entries.length+' 枚　｜　ゴールド以上 '+rankNumber(3,owned)+' 枚</p>'+bar(owned.length,entries.length,h.color)+'</div></div>'+museumUpgradePanel(h.id)+'</section>'+
 (lv?'<section class="panel museum-gallery museum-level-'+lv+'" style="--museum-accent:'+h.color+'"><div class="section-head"><h2>展示品</h2><button class="secondary" data-act="museumGrow" '+(!owned.length?'disabled':'')+'>この展示を復習</button></div>'+museumDisplayEntries(entries)+'</section>':'<section class="panel empty"><h2>カードを集めて開室しよう！</h2><p>発見済みのカードは、開室すると自動で展示されるよ。図鑑からはいつでも確認できるよ。</p><div class="adv-action-row"><button class="primary" data-act="nav" data-val="adventure">全国たんけんへ</button><button class="secondary" data-act="nav" data-val="advCollection">図鑑を見る</button></div></section>');
}
function museumSpecialPage(){
 const e=MUSEUM_EXHIBITS.find(x=>x.id===museumSpecial),owned=museumOwned(e.entries),done=museumComplete(e);
 return pageHeader(e.title,'カードを集めて日本各地の特色をくらべよう。')+'<button class="secondary adv-back" data-act="nav" data-val="museum">‹ 博物館へ</button>'+
 '<section class="panel museum-special-head '+(done?'museum-exhibit-done':'')+'"><h2>'+ (done?'🎉 特別展 完成！':'特別展の準備中')+'</h2><p>'+owned.length+' / '+e.entries.length+' 枚発見　｜　レインボー '+rankNumber(4,owned)+'枚</p>'+bar(owned.length,e.entries.length,'#2a826f')+'<p class="muted">'+(done?'日本の特色をたくさん見つけたね。これからも展示品を復習しよう。':'未発見の展示品をタッチして、次のたんけん先を見つけよう。')+'</p></section>'+
 '<section class="panel"><div class="section-head"><h2>特別展の展示品</h2><button class="secondary" data-act="museumGrow" '+(!owned.length?'disabled':'')+'>この展示を復習</button></div>'+museumDisplayEntries(e.entries)+'</section>';
}
function museumReview(){
 let entries=view==='museumHall'&&museumRoomLevel(museumHall)>0?museumEntries(museumHall):view==='museumSpecial'?MUSEUM_EXHIBITS.find(e=>e.id===museumSpecial)?.entries:undefined;
 if(!entries)return;
 const pool=museumOwned(entries).map(({c})=>rankFor(c.id)===3?appByCard[c.id]:questionMap[c.questionId]).filter(Boolean);
 if(pool.length)startGrow(pool,Math.min(5,pool.length),view,'博物館の展示を復習');
}
// Railway journey: an additive save model using the shared quiz engine.
const RAIL_PASS_SCORE=4,RAIL_FIRST_BONUS=60,RAIL_KIND={shinkansen:'新幹線',rail:'在来線・私鉄',mixed:'鉄道乗換',air:'空・陸の連絡'};
const RAIL_COLORS={shinkansen:'#347ca7',rail:'#6b8d6b',mixed:'#a97930',air:'#ae74aa'};
let railRegion='全国',railFilter='all',railSelected=RAIL_DATA.start;
function ensureRail(){
 if(!state.rail||typeof state.rail!=='object'||Array.isArray(state.rail))state.rail={};
 const r=state.rail;
 if(!r.records||typeof r.records!=='object'||Array.isArray(r.records))r.records={};
 if(!Array.isArray(r.history))r.history=[];
 if(!RAIL_DATA.byId[r.current]||(r.current!==RAIL_DATA.start&&!r.records[r.current]?.stamped))r.current=RAIL_DATA.start;
 return r;
}
function railRec(id,create=false){
 const r=ensureRail().records;
 if(create&&(!r[id]||typeof r[id]!=='object'||Array.isArray(r[id])))r[id]={};
 return r[id]||{};
}
const railStamped=id=>railRec(id).stamped===true;
const railCount=(region=null)=>RAIL_DATA.stations.filter(s=>(!region||s.region===region)&&railStamped(s.id)).length;
const railPerfectCount=()=>RAIL_DATA.stations.filter(s=>railRec(s.id).best===5&&railStamped(s.id)).length;
const railRegionTotal=region=>RAIL_DATA.stations.filter(s=>s.region===region).length;
const railRegionCount=()=>ADVENTURE.regions.filter(r=>railCount(r)===railRegionTotal(r)).length;
function railBadgeDefs(){
 return [
  ['rail-first','🚉','はじめての駅スタンプ','鉄道の旅で1駅クリア',()=>railCount(),1],
  ['rail-ten','🚆','鉄道たんけん隊','鉄道の旅で10駅クリア',()=>railCount(),10],
  ['rail-all','🏆','日本全国鉄道マスター','47駅すべてのスタンプを集める',()=>railCount(),47],
  ...ADVENTURE.regions.map((r,i)=>['rail-region-'+i,'🚞',r+(r==='北海道'?'':'地方')+'鉄道制覇','この地方のすべての代表駅をクリア',()=>railCount(r),RAIL_DATA.stations.filter(s=>s.region===r).length])
 ];
}
function railOrigin(id){
 if(!RAIL_DATA.byId[id])return null;
 if(railStamped(id)||id===RAIL_DATA.start)return id;
 const options=RAIL_DATA.adjacency[id].filter(n=>railStamped(n.id));
 if(!options.length)return null;
 return options.find(n=>n.id===ensureRail().current)?.id??options[0].id;
}
const railAvailable=id=>railOrigin(id)!==null;
function railState(id){return railStamped(id)?3:railRec(id).active?2:railAvailable(id)?1:0}
const railStatusLabels=['未解放','挑戦できる','挑戦中','スタンプ獲得'];
const railStatusColor=['#8b9b9c','#d98b38','#ceac40','#2f9278'];
function railEdge(a,b){return RAIL_DATA.adjacency[a]?.find(n=>n.id===b)?.edge||null}
function railPath(id){
 const starts=RAIL_DATA.stations.filter(s=>railStamped(s.id)).map(s=>s.id);const queue=(starts.length?starts:[RAIL_DATA.start]).map(x=>[x]);
 const seen=new Set(queue.map(p=>p[0]));
 while(queue.length){const path=queue.shift(),end=path.at(-1);if(end===id)return path;
  for(const n of RAIL_DATA.adjacency[end])if(!seen.has(n.id)){seen.add(n.id);queue.push([...path,n.id])}
 }return [];
}
function railPool(id){
 const p=ADVENTURE.byId[id];
 if(!p)return [];
 const cards=p.cards.map(c=>questionMap[c.questionId]).filter(Boolean);
 const priority=q=>(ownedCard(cardByQuestion[q.id]?.id)?2:0)+(state.q[q.id]?.last===false?-1:0);
 const useful=shuffle(cards).sort((a,b)=>priority(a)-priority(b)).slice(0,2);
 const facts=[p.questions[0],p.questions[1],p.questions[6]].filter(Boolean);
 const evidence=[p.questions[7],p.questions[8],p.questions[9]].filter(Boolean);
 const chosen=[...useful,selectQuestions(facts,1)[0],selectQuestions(evidence,1)[0]];
 return [...shuffle(chosen),RAIL_DATA.questionById[id]];
}
function persistRailAttempt(s){
 if(!s?.rail)return;
 const r=railRec(s.rail.id,true);
 r.active={items:s.items.map(q=>({id:q.id,order:[...q.order]})),answers:s.answers.map(a=>({choice:a.choice,rankUps:a.rankUps||[]})),index:s.index,points:s.points,newBadges:s.newBadges,rankUps:s.rankUps||[],origin:s.rail.origin,startedAt:s.rail.startedAt};
}
function restoreRailAttempt(id,a){
 if(!a||!Array.isArray(a.items)||a.items.length!==5||!Array.isArray(a.answers)||!Number.isInteger(a.index)||a.index<0||a.index>=5||a.answers.length<a.index||a.answers.length>a.index+1)return null;
 const validIds=new Set([...ADVENTURE.byId[id].questions.map(q=>q.id),RAIL_DATA.questionById[id].id]);
 const items=a.items.map(o=>{const q=questionMap[o.id];return q&&validIds.has(o.id)&&Array.isArray(o.order)&&o.order.length===4&&new Set(o.order).size===4&&q.opts.every(v=>o.order.includes(v))?{...q,order:[...o.order]}:null});
 if(items.some(q=>!q)||new Set(items.map(q=>q.id)).size!==5||items.at(-1).id!==RAIL_DATA.questionById[id].id)return null;
 const origin=a.origin;
 if(origin!==id&&(!railStamped(origin)||!railEdge(origin,id)))return null;
 if(origin===id&&id!==RAIL_DATA.start&&!railStamped(id))return null;
 const answers=a.answers.map((o,i)=>o&&items[i].order.includes(o.choice)?{q:items[i],choice:o.choice,ok:o.choice===items[i].correct,rankUps:Array.isArray(o.rankUps)?o.rankUps:[]}:null);
 if(answers.some(x=>!x))return null;
 return {items,answers,index:a.index,title:RAIL_DATA.byId[id].name+'駅・鉄道チャレンジ',points:Number(a.points)||0,pool:items.map(q=>questionMap[q.id]),balanced:false,mode:'all',newBadges:Array.isArray(a.newBadges)?a.newBadges:[],rankUps:Array.isArray(a.rankUps)?a.rankUps:[],rail:{id,origin,startedAt:a.startedAt||Date.now()}};
}
function startRail(id){
 if(view==='quiz'||cardOverlay||!railAvailable(id))return;
 railSelected=id;
 const r=railRec(id,true);
 session=restoreRailAttempt(id,r.active);
 if(!session){
  const pool=railPool(id),origin=railOrigin(id);
  if(pool.length!==5||pool.some(q=>!q))return;
  session={items:pool.map(q=>({...q,order:shuffle(q.opts)})),title:RAIL_DATA.byId[id].name+'駅・鉄道チャレンジ',index:0,answers:[],points:0,pool,balanced:false,mode:'all',newBadges:[],rankUps:[],rail:{id,origin,startedAt:Date.now()}};
 }
 persistRailAttempt(session);save();go('quiz');
}
function railOnComplete(s,n){
 if(!s?.rail)return;
 const {id,origin}=s.rail,r=railRec(id,true),data=ensureRail();
 const core=s.answers.some(a=>a.q.id===RAIL_DATA.questionById[id].id&&a.ok);
 const passed=s.items.length===5&&n>=RAIL_PASS_SCORE&&core,first=passed&&!r.stamped;
 r.attempts=(r.attempts||0)+1;r.lastScore=n;r.lastAt=Date.now();
 // Only a stamp-earning attempt can set a perfect-stamp score.
 if(passed){r.best=Math.max(r.best||0,n);r.stamped=true;r.clears=(r.clears||0)+1;data.current=id;
  if(first){r.firstAt=Date.now();state.points+=RAIL_FIRST_BONUS;s.points+=RAIL_FIRST_BONUS}
 }
 delete r.active;
 data.history.unshift({id,origin,day:japanDay(),score:n,passed,first});
 data.history=data.history.slice(0,100);
 Object.assign(s.rail,{passed,first,core,bonus:first?RAIL_FIRST_BONUS:0});
}
const railName=id=>RAIL_DATA.byId[id].name+'駅';
function openRailStation(id){if(!RAIL_DATA.byId[id])return;railSelected=id;go('railStation')}
function railChip(id){const v=railState(id);return '<span class="rail-chip rail-state-'+v+'">'+(v===3?'✓ ':v===0?'🔒 ':v===2?'… ':'')+railStatusLabels[v]+'</span>'}
function railHomeCard(){
 return '<button class="rail-home-card" data-act="nav" data-val="rail"><span class="rail-home-icon" aria-hidden="true">🚆</span><span><strong>日本全国鉄道の旅</strong><small>名古屋から出発！クイズに答えて47駅のスタンプを集めよう。</small><span>駅スタンプ '+railCount()+' / 47　｜　地方制覇 '+railRegionCount()+' / 8</span></span><span class="adv-home-arrow">›</span></button>';
}
function railTicket(origin,id,edge){
 const route=origin===id?'駅からたんけんスタート':edge?.via||'学習用の鉄道ルート';
 const kind=edge?.kind==='air'?'✈':'🚆';
 return '<div class="rail-ticket"><div class="rail-ticket-label">'+(origin===id?'駅チャレンジ券':'たんけん乗車券')+'</div><div class="rail-ticket-route"><div><small>出発</small><strong>'+railName(origin)+'</strong></div><span aria-hidden="true">'+kind+' ›</span><div><small>目的地</small><strong>'+railName(id)+'</strong></div></div><p>'+esc(route)+'</p><div class="rail-ticket-foot"><span>問題：5問</span><span>運賃：0 PT</span></div></div>';
}
function railStationButton(s){
 return '<button class="rail-station-button rail-state-'+railState(s.id)+'" data-act="railStation" data-val="'+s.id+'"><span class="rail-station-dot" aria-hidden="true">'+(railStamped(s.id)?'✓':railState(s.id)===0?'·':'›')+'</span><span><strong>'+railName(s.id)+'</strong><small>'+s.pref+'</small></span><span class="rail-station-status">'+railStatusLabels[railState(s.id)]+'</span></button>';
}
function railStats(){
 return '<div class="rail-stats"><div><strong>'+railCount()+'<small> / 47</small></strong><span>駅スタンプ</span>'+bar(railCount(),47,'#dcb45c')+'</div><div><strong>'+railRegionCount()+'<small> / 8</small></strong><span>地方制覇</span>'+bar(railRegionCount(),8,'#dcb45c')+'</div><div><strong>'+railPerfectCount()+'<small> / 47</small></strong><span>満点駅</span>'+bar(railPerfectCount(),47,'#dcb45c')+'</div></div>';
}
function railHomePage(){
 const current=ensureRail().current,currentStation=RAIL_DATA.byId[current],selected=RAIL_DATA.byId[railSelected]||currentStation;
 const available=RAIL_DATA.stations.filter(s=>railAvailable(s.id)&&!railStamped(s.id));
 const regional=RAIL_DATA.stations.filter(s=>railRegion==='全国'||s.region===railRegion);
 const filtered=regional.filter(s=>railFilter==='all'||(railFilter==='available'?railAvailable(s.id)&&!railStamped(s.id):railStamped(s.id)));
 return pageHeader('日本全国鉄道の旅','代表駅をめぐり、地理・産業・交通のひみつを見つけよう。')+storyHomeCard()+
 '<section class="rail-banner"><div class="rail-banner-copy"><span class="rail-banner-kicker">全国47駅・スタンプ旅</span><h2>きっぷを持って、<br>次の駅へ出発！</h2><p>名古屋駅から旅を始めよう。5問中4問以上の正解と交通問題の正解で、次の駅へ進めるよ。</p><div class="rail-banner-actions"><button class="primary" data-act="railStation" data-val="'+(available[0]?.id||current)+'">'+(railCount()?'次の駅を探す':'名古屋駅から出発')+' ›</button><button class="rail-light-button" data-act="nav" data-val="railPassport">スタンプ帳を見る</button></div></div><div class="rail-train-art" aria-hidden="true"><div class="rail-train-window"><div class="rail-sun"></div><div class="rail-hill rail-hill-back"></div><div class="rail-hill"></div><div class="rail-sleeper"></div><div class="rail-train"><div class="rail-train-windows"><i></i><i></i><i></i></div><div class="rail-train-stripe"></div><div class="rail-train-wheel"></div></div></div><span>現在の駅　'+railName(current)+'</span></div>'+railStats()+'</section>'+
 '<section class="panel rail-next"><div class="section-head"><h2>次に挑戦できる駅</h2><span class="muted">'+available.length+'駅</span></div><p class="muted">スタンプを集めると、つながっている駅が解放されるよ。訪問済みの駅から何度でも再出発できるよ。</p><div class="rail-station-grid">'+(available.length?available.slice(0,8).map(railStationButton).join(''):'<p class="rail-empty">全47駅クリア！スタンプ帳から復習の旅を楽しもう。</p>')+'</div>'+(available.length>8?'<p class="notice">ほか '+(available.length-8)+'駅。下の一覧からも選べるよ。</p>':'')+'</section>'+
 '<section class="panel rail-map-panel"><div class="section-head"><h2>学習用ルートマップ</h2><span class="muted">駅をタッチ、または駅一覧から選ぶ</span></div><div class="adv-region-tabs rail-tabs" role="group" aria-label="表示する地方">'+['全国',...ADVENTURE.regions].map(r=>'<button data-act="railRegion" data-val="'+r+'" class="'+(railRegion===r?'active':'')+'" aria-pressed="'+(railRegion===r)+'">'+r+'</button>').join('')+'</div><div class="rail-map-layout"><div class="rail-map-wrap"><canvas id="rail-map" aria-label="学習用の全国鉄道ルートの概略図。駅は下の一覧からも選べます。" role="img"></canvas><span class="rail-north">↑ 北</span></div><div class="rail-map-selected"><span class="rail-map-station">'+selected.pref+'</span><h3>'+railName(selected.id)+'</h3>'+railChip(selected.id)+'<p>'+esc(ADVENTURE.byId[selected.id].geo)+'</p><button class="primary" data-act="railStation" data-val="'+selected.id+'">駅のページへ ›</button></div></div><div class="rail-legend">'+Object.entries(RAIL_COLORS).map(([k,c])=>'<span><i style="--rail-legend-color:'+c+'"></i>'+RAIL_KIND[k]+'</span>').join('')+'</div><p class="notice">実際の鉄道路線をもとにした学習用の概略図。線は代表駅のつながりを表し、途中の駅や経路・乗換は省略しています。実際の直通列車・運賃・時刻を示すものではありません。</p></section>'+
 '<section class="panel"><div class="section-head"><h2>駅一覧</h2><span class="muted">'+filtered.length+'駅</span></div><div class="adv-region-tabs" role="group" aria-label="駅の状態">'+[['all','すべて'],['available','挑戦できる'],['stamped','スタンプ獲得']].map(([v,t])=>'<button data-act="railFilter" data-val="'+v+'" class="'+(v===railFilter?'active':'')+'" aria-pressed="'+(v===railFilter)+'">'+t+'</button>').join('')+'</div><div class="rail-station-grid">'+(filtered.length?filtered.map(railStationButton).join(''):'<p class="rail-empty">この条件の駅はまだありません。</p>')+'</div></section>'+
 '<details class="panel rail-sources"><summary>路線・地図の参考資料</summary><div>'+Object.values(RAIL_DATA.source).map(([name,url])=>'<a href="'+esc(url)+'" target="_blank" rel="noopener noreferrer">'+esc(name)+'</a>').join('')+'<p class="notice">県の地図：国土地理院「地球地図日本」を加工したGM Japan。駅の位置は概略表示です。</p></div></details>';
}
function railStationPage(){
 const id=railSelected,s=RAIL_DATA.byId[id],p=ADVENTURE.byId[id],r=railRec(id);
 const origin=r.active?.origin??railOrigin(id),open=railAvailable(id),edge=origin===null?null:railEdge(origin,id),path=railPath(id);
 const owned=p.cards.filter(c=>ownedCard(c.id));
 return pageHeader(railName(id)+'をたんけん',s.pref+'・'+s.region+(s.region==='北海道'?'':'地方'))+'<button class="secondary adv-back" data-act="storyRoute" data-val="'+storyChapterFor(id).id+'">📖 '+s.region+'の鉄道ルート任務</button>'+'<button class="secondary adv-back" data-act="nav" data-val="rail">‹ 路線図へ</button>'+
 '<section class="panel rail-station-detail"><div class="rail-station-intro"><div class="rail-station-sign"><div>'+s.pref+'</div><strong>'+railName(id)+'</strong><small>'+s.region+(s.region==='北海道'?'':'地方')+'</small></div><div><div class="section-head"><h2>'+railName(id)+'</h2>'+railChip(id)+'</div><p>'+esc(p.geo)+'</p><p class="muted">図鑑カード '+owned.length+' / 4枚　｜　'+(r.attempts?'チャレンジ '+r.attempts+'回':'はじめての駅')+'</p>'+(railStamped(id)?'<p class="rail-stamped-info">✓ スタンプ獲得　最高 '+(r.best||4)+' / 5問</p>':'')+'</div></div>'+
 (open?railTicket(origin,id,edge)+'<div class="rail-challenge-info"><h3>駅のチャレンジ</h3><p>地域の特色4問＋交通・路線図1問。5問中4問以上正解し、交通・路線図の問題にも正解しよう。</p><p class="rail-reward-line">'+(railStamped(id)?'初回スタンプボーナス：獲得済み':'初回スタンプボーナス：+'+RAIL_FIRST_BONUS+' PT')+'　（正解ポイントは今まで通り）</p><button class="primary rail-start" data-act="railStart" data-val="'+id+'">'+(r.active?'途中からつづける':railStamped(id)?'駅の復習に挑戦':origin===id?'駅チャレンジ開始':'乗車してチャレンジ')+' ›</button></div>':
 '<div class="rail-locked-box"><h3>まだ乗車できない駅だよ</h3><p>下の学習ルートにそって、手前の駅からスタンプを集めよう。</p><div class="rail-path">'+path.map((x,i)=>'<span>'+railName(x)+(i===path.length-1?'':' ›')+'</span>').join('')+'</div>'+(path.length>1&&railStamped(path[0])?'<button class="primary" data-act="railStation" data-val="'+path[1]+'">次の駅へ ›</button>':'<button class="primary" data-act="railStation" data-val="'+RAIL_DATA.start+'">名古屋駅へ</button>')+'</div>')+'</section>'+
 '<section class="panel"><h2>つながる駅</h2><p class="muted">学習用区間。乗換・途中駅を省略しています。</p><div class="rail-connection-list">'+RAIL_DATA.adjacency[id].map(({id:to,edge:e})=>'<button class="rail-connection" data-act="railStation" data-val="'+to+'"><span class="rail-connection-icon" style="--route-color:'+RAIL_COLORS[e.kind]+'">'+(e.kind==='air'?'✈':'🚆')+'</span><span><strong>'+railName(to)+'（'+RAIL_DATA.byId[to].pref+'）</strong><small>'+esc(e.via)+'</small></span>'+railChip(to)+'</button>').join('')+'</div></section>'+
 '<section class="panel"><div class="section-head"><h2>この地域の特色カード</h2><button class="secondary" data-act="advVisit" data-val="'+id+'">都道府県ページへ ›</button></div><p class="notice">鉄道の旅でも地域のカードを発見できるよ。見つけたカードは博物館にも展示されます。</p><div class="adv-cards">'+p.cards.map(c=>advCardHTML(p,c,ownedCard(c.id))).join('')+'</div></section>'+
 '<p class="notice">参考：'+[...new Map(RAIL_DATA.adjacency[id].map(n=>[n.edge.source[1],n.edge.source])).values()].map(([name,url])=>'<a href="'+esc(url)+'" target="_blank" rel="noopener noreferrer">'+esc(name)+'</a>').join('・')+'</p>';
}
function railPassportPage(){
 const n=railCount(),r=ensureRail();
 return pageHeader('鉄道スタンプ帳','旅で学んだ証を集めて、日本全国を制覇しよう！')+'<button class="secondary adv-back" data-act="nav" data-val="rail">‹ 路線図へ</button>'+
 '<section class="rail-passport-summary">'+railStats()+'<p>'+(n===47?'全47駅達成！ 日本全国鉄道マスターだね。':'スタンプは一度獲得すると、まちがえてもなくならないよ。')+'</p></section>'+
 ADVENTURE.regions.map(region=>{const stations=RAIL_DATA.stations.filter(s=>s.region===region),count=railCount(region),complete=count===stations.length;return '<section class="panel rail-passport-region"><div class="section-head"><h2>'+region+(region==='北海道'?'':'地方')+'</h2><strong>'+count+' / '+stations.length+'駅'+(complete?'　✓ 制覇！':'')+'</strong></div>'+bar(count,stations.length,'#2a826f')+'<div class="rail-stamps">'+stations.map(s=>{const has=railStamped(s.id),p=ADVENTURE.byId[s.id],art=p.cards.find(c=>ownedCard(c.id));return '<button class="rail-stamp '+(has?'rail-stamp-earned':'')+'" data-act="railStation" data-val="'+s.id+'" aria-label="'+railName(s.id)+' '+(has?'スタンプ獲得':'未獲得')+'"><span class="rail-stamp-circle">'+(has&&art?'<img src="'+cardImage(art)+'" alt="" loading="lazy" decoding="async">':'<span aria-hidden="true">🚉</span>')+'</span><strong>'+railName(s.id)+'</strong><small>'+s.pref+'</small><span>'+(has?'✓ '+(railRec(s.id).best===5?'満点':'獲得済み'):'未獲得')+'</span></button>'}).join('')+'</div></section>'}).join('')+
 '<section class="panel"><h2>旅の記録</h2>'+(r.history.length?'<div class="rail-history">'+r.history.slice(0,20).map(h=>{if(!RAIL_DATA.byId[h.id]||!RAIL_DATA.byId[h.origin])return '';return '<button class="rail-history-row" data-act="railStation" data-val="'+h.id+'"><span><small>'+esc(h.day)+'</small><strong>'+railName(h.origin)+(h.origin===h.id?'':' → '+railName(h.id))+'</strong></span><span>'+h.score+' / 5問<br>'+ (h.first?'初スタンプ':h.passed?'クリア':'再挑戦')+'</span></button>'}).join('')+'</div>':'<p class="muted">まだ旅の記録がないよ。</p>')+'</section>';
}
function railRideProgress(s){
 if(!s.rail)return '';
 const {origin,id}=s.rail,e=railEdge(origin,id);
 return '<div class="rail-ride-progress"><span>'+railName(origin)+'</span><div class="rail-ride-track"><i style="width:'+percent(s.index+1,s.items.length)+'%"></i><span aria-hidden="true" style="left:calc('+percent(s.index+1,s.items.length)+'% - 12px)">'+(e?.kind==='air'?'✈':'🚆')+'</span></div><span>'+railName(id)+'</span></div>';
}
function railResult(s){
 if(!s.rail)return '';
 const {id,passed,first,bonus,core}=s.rail;
 const nextStations=RAIL_DATA.adjacency[id].filter(n=>railAvailable(n.id)&&!railStamped(n.id));
 return '<section class="rail-result '+(passed?'rail-result-success':'')+'"><div class="rail-result-stamp">'+(passed?'✓':'🚆')+'</div><h3>'+ (passed?(first?'初スタンプ獲得！':'駅チャレンジクリア！'):'もう一度、駅チャレンジに挑戦しよう')+'</h3><p>'+railName(id)+'・'+RAIL_DATA.byId[id].pref+'</p><p>'+ (first?'初回ボーナス +'+bonus+' PT':passed?'スタンプは保存されているよ。':'5問中4問以上'+(core?'':'と交通・路線図の問題の正解')+'をめざそう。')+'</p>'+
 (passed&&nextStations.length?'<p><strong>次に進める駅</strong></p><div class="rail-result-next">'+nextStations.map(n=>'<button class="secondary" data-act="railStation" data-val="'+n.id+'">'+railName(n.id)+' ›</button>').join('')+'</div>':'')+(passed?'<button class="secondary" data-act="nav" data-val="railPassport">スタンプ帳を見る</button>':'')+'</section>';
}
// Geographic outline + simplified educational station connections. No exact track geometry.
function drawRail(){
 const canvas=$('rail-map');if(!canvas)return;
 const features=JAPAN_GEO.filter(f=>railRegion==='全国'||ADVENTURE.byId[f.id].region===railRegion);
 const stations=RAIL_DATA.stations.filter(s=>railRegion==='全国'||s.region===railRegion);
 if(!features.length||!stations.length)return;
 const ctx=canvas.getContext('2d');if(!ctx)return;
 const w=canvas.clientWidth||380,h=canvas.clientHeight||390,dpr=Math.min(window.devicePixelRatio||1,2);
 canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);ctx.setTransform(dpr,0,0,dpr,0,0);
 ctx.fillStyle='#e0eff4';ctx.fillRect(0,0,w,h);
 const [x0,y0,x1,y1]=advBounds(features),scale=Math.min((w-40)/Math.max(.1,x1-x0),(h-34)/Math.max(.1,y1-y0));
 const ox=w/2-(x0+x1)/2*scale,oy=h/2-(y0+y1)/2*scale;
 const pos=(lon,lat)=>[lon*.81*scale+ox,-lat*scale+oy];
 for(const f of features){
  const path=new Path2D();
  for(const poly of f.p)for(const ring of poly){ring.forEach(([lon,lat],i)=>{const [x,y]=pos(lon,lat);if(i===0)path.moveTo(x,y);else path.lineTo(x,y)});path.closePath()}
  ctx.fillStyle=railStamped(f.id)?'#b7dbc7':'#f2f0db';ctx.fill(path,'evenodd');ctx.strokeStyle='#b2bfb6';ctx.lineWidth=.8;ctx.stroke(path);
 }
 const points=new Map(stations.map(s=>[s.id,pos(s.lon,s.lat)]));
 for(const e of RAIL_DATA.edges){if(!points.has(e.a)||!points.has(e.b))continue;
  ctx.beginPath();ctx.moveTo(...points.get(e.a));ctx.lineTo(...points.get(e.b));ctx.strokeStyle=RAIL_COLORS[e.kind];ctx.lineWidth=e.kind==='shinkansen'?2.6:1.8;ctx.globalAlpha=railStamped(e.a)&&railStamped(e.b)?1:.68;ctx.setLineDash?.(e.kind==='air'?[5,5]:[]);ctx.stroke();ctx.setLineDash?.([]);ctx.globalAlpha=1;
 }
 for(const s of stations){const [x,y]=points.get(s.id),v=railState(s.id);ctx.beginPath();ctx.arc(x,y,s.id===railSelected?6.7:4.1,0,2*Math.PI);ctx.fillStyle=railStatusColor[v];ctx.fill();ctx.strokeStyle='#fff';ctx.lineWidth=1.8;ctx.stroke()}
 const chosen=stations.find(s=>s.id===railSelected)||stations.find(s=>s.id===ensureRail().current);
 if(chosen){const [x,y]=points.get(chosen.id),label=railName(chosen.id);ctx.font='bold 13px sans-serif';ctx.strokeStyle='#fff';ctx.lineWidth=4;ctx.strokeText(label,Math.max(6,Math.min(w-100,x+9)),Math.max(18,y-8));ctx.fillStyle='#143e47';ctx.fillText(label,Math.max(6,Math.min(w-100,x+9)),Math.max(18,y-8))}
 canvas.onclick=e=>{const r=canvas.getBoundingClientRect(),x=e.clientX-r.left,y=e.clientY-r.top;let candidates=stations.map(s=>({id:s.id,d:Math.hypot(points.get(s.id)[0]-x,points.get(s.id)[1]-y)})).sort((a,b)=>a.d-b.d);if(candidates[0]?.d<=22){railSelected=candidates[0].id;render()}};
}
// v13 資料読み取りラボ・個別復習（既存の学習記録と同じ問題ID管理を使用）
let labGrade='all',labKind='all',labPageIndex=0,labSelected=LAB_DATA.materials[0].id,spacedUnit='all',labLarge=false;
const labKinds={map:'地図',geo:'地図',bar:'棒グラフ',line:'折れ線グラフ',band:'帯グラフ',table:'表',photo:'写真',topo:'地形図',flow:'模式図'};
const labById=Object.fromEntries(LAB_DATA.materials.map(m=>[m.id,m]));
const labPool=id=>LAB_DATA.questions.filter(q=>q.material.id===id);
const labDone=m=>labPool(m.id).every(q=>state.q[q.id]?.last===true);
const labCount=()=>LAB_DATA.materials.filter(labDone).length;
const studyPool=()=>[...QUESTIONS,...ADVENTURE.newQuestions,...RANK_QUESTIONS.filter(q=>rankFor(q.cardId)>=3),...QUEST_DATA.questions.filter(q=>advStatus(q.pref)>0),...RAIL_DATA.questions,...LAB_DATA.questions,...STORY_DATA.questions,...INDUSTRY_DATA.questions,...DISASTER_TOWN.questions,...REGION_DATA.questions,...CURATOR_DATA.questions];
const spacedDue=()=>studyPool().filter(q=>LAB_REVIEW.due(state,q.id)&&(spacedUnit==='all'||q.unit===spacedUnit)).sort((a,b)=>{
 const x=LAB_REVIEW.get(state,a.id),y=LAB_REVIEW.get(state,b.id);return x.stage-y.stage||x.due-y.due||a.id.localeCompare(b.id);
});
function labHomeCards(){return '<div class="lab-home-grid"><button class="lab-home-card" data-act="nav" data-val="lab"><span class="lab-home-icon">🔎</span><span><strong>資料読み取りラボ</strong><small>地図・写真・グラフから読み解こう</small><b>'+labCount()+' / 120資料 制覇</b></span><span>›</span></button><button class="lab-home-card spaced" data-act="nav" data-val="spaced"><span class="lab-home-icon">🌱</span><span><strong>きょうの復習</strong><small>忘れる前に、少しずつ復習</small><b>'+studyPool().filter(q=>LAB_REVIEW.due(state,q.id)).length+'問の復習予定</b></span><span>›</span></button></div>'}
function labList(){
 const all=LAB_DATA.materials.filter(m=>(labGrade==='all'||m.grade===Number(labGrade))&&(labKind==='all'||labKinds[m.kind]===labKind));const np=Math.max(1,Math.ceil(all.length/12));labPageIndex=Math.max(0,Math.min(labPageIndex,np-1));
 const a=LAB_REVIEW.init(state);return pageHeader('資料読み取りラボ','資料を見て、読み取って、考えよう。1資料につき3問！')+
 '<section class="panel lab-summary"><h2>🔎 '+labCount()+' / 120資料で全問正解</h2>'+bar(labCount(),120)+'<p>全360問 · 初級「読み取り」・中級「比較」・上級「考える」</p>'+(a&&state.labActive.lab?'<button class="primary" data-act="studyResume" data-val="lab">前回の資料をつづける</button>':'')+'</section>'+
 '<section class="panel lab-filters"><h3>学年</h3><div class="lab-buttons">'+[['all','すべて'],['3','3年生'],['4','4年生'],['5','5年生']].map(([v,t])=>'<button class="secondary '+(labGrade===v?'lab-active':'')+'" data-act="labGrade" data-val="'+v+'" aria-pressed="'+(labGrade===v)+'">'+t+'</button>').join('')+'</div><h3>資料の種類</h3><div class="lab-buttons">'+['all',...new Set(Object.values(labKinds))].map(t=>'<button class="secondary '+(labKind===t?'lab-active':'')+'" data-act="labKind" data-val="'+esc(t)+'" aria-pressed="'+(labKind===t)+'">'+(t==='all'?'すべて':esc(t))+'</button>').join('')+'</div></section>'+
 '<div class="lab-list">'+all.slice(labPageIndex*12,(labPageIndex+1)*12).map(m=>{const n=labPool(m.id).filter(q=>state.q[q.id]?.last===true).length;return '<button class="lab-item" data-act="labOpen" data-val="'+m.id+'"><span class="lab-type">'+m.grade+'年 · '+labKinds[m.kind]+'</span><strong>'+esc(m.title)+'</strong><span>'+unitMap[m.unit].icon+' '+esc(unitMap[m.unit].title)+'</span><span class="lab-status">'+(n===3?'🏅 クリア':n+' / 3問 正解')+'</span>'+bar(n,3)+'</button>'}).join('')+'</div><div class="lab-pagination"><button class="secondary" data-act="labPage" data-val="-1" '+(labPageIndex===0?'disabled':'')+'>前へ</button><span>'+(labPageIndex+1)+' / '+np+' ページ · '+all.length+'資料</span><button class="secondary" data-act="labPage" data-val="1" '+(labPageIndex===np-1?'disabled':'')+'>次へ</button></div>'+(all.length?'':'<p class="notice">条件に合う資料はまだないよ。ほかの種類を選んでね。</p>');
}
function labDetail(){const m=labById[labSelected];if(!m)return labList();const n=labPool(m.id).filter(q=>state.q[q.id]?.last===true).length;return '<button class="secondary" data-act="nav" data-val="lab">← 資料一覧</button>'+pageHeader(m.title,m.grade+'年・'+unitMap[m.unit].title+'・'+labKinds[m.kind])+'<section class="panel"><p>できた問題：'+n+' / 3問</p>'+labRenderMaterial(m.id)+'<button class="primary lab-start" data-act="labStart" data-val="'+m.id+'">'+(state.labActive?.lab?.material===m.id?'続きから挑戦':'この資料で3問チャレンジ')+'</button></section>'}
function labRenderMaterial(id){
 const m=labById[id];if(!m)return '';
 const head='<h3 class="material-title">'+esc(m.title)+'</h3>',source=m.source?'<p class="material-note"><a href="'+esc(m.source[1])+'" target="_blank" rel="noopener noreferrer">出典：'+esc(m.source[0])+'</a></p>':'';
 let b='';
 if(['bar','line','band','table'].includes(m.kind)){b=material({type:m.kind,title:m.title,unit:m.measure,rows:m.rows,note:m.note})+source;return '<div class="lab-material '+(labLarge?'lab-expanded':'')+'">'+b+'<button class="secondary lab-zoom" data-act="labZoom">'+(labLarge?'通常表示':'資料を大きく見る')+'</button></div>'}
 if(m.kind==='map'){b='<div class="lab-compass">↑ 北　→ 東</div><div class="lab-map-grid">'+Array.from({length:16},(_,i)=>{const p=m.points.find(p=>p.x===i%4&&p.y===Math.floor(i/4));return '<div class="'+(p?'lab-map-place':'')+'">'+(p?esc(p.label):'·')+'</div>'}).join('')+'</div>'}
 if(m.kind==='geo'){
  const xs=m.points.map(p=>p.lon),ys=m.points.map(p=>p.lat),x0=Math.min(...xs),x1=Math.max(...xs),y0=Math.min(...ys),y1=Math.max(...ys);
  const span= Math.max((x1-x0)*.81,y1-y0,.1);
  b='<div class="lab-compass">↑ 北　→ 東</div><div class="lab-geo" role="img" aria-label="'+esc(m.points.slice().sort((a,b)=>b.lat-a.lat).map(p=>p.label+' '+p.pref+' 北緯'+p.lat+'度 東経'+p.lon+'度').join('、'))+'"><canvas class="lab-geo-map" data-lab-map="'+m.id+'" aria-hidden="true"></canvas>'+m.points.map((p,i)=>'<span class="lab-geo-point" style="left:'+(50+(p.lon-(x0+x1)/2)*.81/span*81)+'%;top:'+(50-(p.lat-(y0+y1)/2)/span*81)+'%">'+String.fromCharCode(65+i)+'</span>').join('')+'</div><div class="lab-geo-legend">'+m.points.map((p,i)=>'<span><b>'+String.fromCharCode(65+i)+'</b> '+esc(p.label)+'（'+esc(p.pref)+'）</span>').join('')+'</div>';
 }
 if(m.kind==='topo'){
  const min=Math.min(...m.heights),max=Math.max(...m.heights),colors=['#c6e6ad','#a5cf93','#d9cf9a','#c4a27c','#aa8370'];
  b='<div class="lab-compass">↑ 北　→ 東</div><div class="lab-elevation" role="img" aria-label="'+esc(m.points.map(p=>p.label+'地点 '+p.height+'m').join('、'))+'">'+m.grid.map((v,i)=>{const p=m.points.find(p=>p.x===i%5&&p.y===Math.floor(i/5));return '<div style="background:'+colors[Math.min(4,Math.floor((v-min)/(max-min)*5))]+'">'+(p?'<strong>'+p.label+'</strong><span>'+p.height+'m</span>':'')+'</div>'}).join('')+'</div><div class="lab-elevation-legend"><span>低い '+min+'m</span>'+colors.map(c=>'<i style="background:'+c+'"></i>').join('')+'<span>高い '+max+'m</span></div>'
 }
 if(m.kind==='flow')b='<div class="lab-flow">'+m.steps.map((t,i)=>(i?'<span aria-hidden="true">↓</span>':'')+'<strong>'+esc(t)+'</strong>').join('')+'</div>';
 if(m.kind==='photo'){const p=m.photo;b='<figure class="lab-photo"><a href="'+esc(p.page)+'" target="_blank" rel="noopener noreferrer"><img loading="lazy" referrerpolicy="no-referrer" src="'+esc(p.url)+'" alt="'+esc(p.caption)+'" data-original="'+esc(p.original)+'" onerror="if(!this.dataset.fallback){this.dataset.fallback=&quot;1&quot;;this.src=this.dataset.original}else{this.onerror=null;this.hidden=true}"></a><figcaption>'+esc(p.caption)+' · '+esc(p.date)+'<br>撮影・提供：'+esc(p.author)+' / '+esc(p.license)+' <a href="'+esc(p.page)+'" target="_blank" rel="noopener noreferrer">原資料を見る</a></figcaption></figure>'}
 return '<div class="material lab-material '+(labLarge?'lab-expanded':'')+'">'+head+b+'<p class="material-note">'+esc(m.note)+'</p>'+source+'<button class="secondary lab-zoom" data-act="labZoom">'+(labLarge?'通常表示':'資料を大きく見る')+'</button></div>';
}
function spacedPage(){
 const r=LAB_REVIEW.init(state),all=studyPool(),today=LAB_REVIEW.day(),due=spacedDue(),learned=all.filter(q=>LAB_REVIEW.get(state,q.id)),stage=[0,1,2,3,4,5].map(n=>learned.filter(q=>LAB_REVIEW.get(state,q.id).stage===n).length);
 const dueAll=all.filter(q=>LAB_REVIEW.due(state,q.id));
 return pageHeader('きょうの復習','忘れる前に少しずつ。まちがいも成長のチャンス！')+'<section class="panel lab-summary"><h2>🌱 復習のおすすめ：'+dueAll.length+'問</h2><p>正解すると次は1・3・7・14・30日後。まちがいはもう一度。予定より早く解いても間隔はむりに伸ばさないよ。</p><div class="lab-stats"><div><strong>'+r.recovered+'</strong><span>苦手から回復した問題</span></div><div><strong>'+stage[5]+'</strong><span>30日間隔まで進んだ問題</span></div><div><strong>'+(r.daily[LAB_REVIEW.dates(today)]?.reviewed||0)+'</strong><span>きょう復習した回数</span></div></div>'+
 (state.labActive.spaced?'<button class="primary lab-start" data-act="studyResume" data-val="spaced">前回の復習をつづける</button>':'<label class="lab-unit-label">単元を選ぶ<select data-spaced-unit="true"><option value="all">すべての単元</option>'+UNITS.map(u=>'<option value="'+u.id+'" '+(spacedUnit===u.id?'selected':'')+'>'+esc(u.title)+'</option>').join('')+'</select></label><button class="primary lab-start" data-act="spacedStart" '+(!due.length?'disabled':'')+'>'+(due.length?'おすすめ'+Math.min(10,due.length)+'問を復習する':'この条件で復習する予定はないよ')+'</button>')+(!due.length&&!state.labActive.spaced?'<p>新しい問題や資料に挑戦すると、復習の予定ができるよ。</p>':'')+'</section>'+
 '<section class="panel lab-schedule"><h2>これからの復習予定</h2><div class="lab-calendar">'+Array.from({length:14},(_,i)=>{const day=today+i,n=learned.filter(q=>{const d=LAB_REVIEW.get(state,q.id).due;return i===0?d<=day:d===day}).length;return '<div class="'+(!i?'lab-today':'')+'"><span>'+(!i?'今日':LAB_REVIEW.dates(day).slice(5))+'</span><strong>'+n+'</strong><small>問</small></div>'}).join('')+'</div><p class="material-note">予定は答えに合わせて変わるよ。休んでも記録は消えないよ。</p></section>'+
 '<section class="panel lab-schedule"><h2>最近7日間の正答</h2>'+Array.from({length:7},(_,i)=>{const k=LAB_REVIEW.dates(today-6+i),d=r.daily[k]||{right:0,total:0};return '<div class="record-row"><strong>'+k.slice(5)+'</strong><small>'+d.right+' / '+d.total+'問</small>'+bar(d.right,d.total)+'</div>'}).join('')+'</section><button class="secondary lab-start" data-act="nav" data-val="review">まちがい復習リストを見る</button>';
}
function startStudy(type,items,title,materialId){
 LAB_REVIEW.init(state);if(state.labActive[type]){restoreStudy(type);return}if(!items.length)return;
 session={items:items.map(q=>({...q,order:shuffle(q.opts)})),title,index:0,answers:[],points:0,pool:items,balanced:false,mode:'all',newBadges:[],study:{type,material:materialId||null}};
 persistStudyAttempt(session);save();go('quiz');
}
function persistStudyAttempt(s){if(!s?.study)return;const {type,material}=s.study;LAB_REVIEW.init(state);state.labActive[type]={material,title:s.title,index:s.index,items:s.items.map(q=>({id:q.id,order:q.order})),answers:s.answers.map(a=>a?{id:a.q.id,choice:a.choice,ok:a.ok,rankUps:a.rankUps}:null),points:s.points,newBadges:s.newBadges,rankUps:s.rankUps||[]}}
function restoreStudy(type){LAB_REVIEW.init(state);const a=state.labActive[type];if(!a)return;
 const items=a.items.map(r=>{const q=questionMap[r.id];return q&&r.order.length===q.opts.length&&q.opts.every(o=>r.order.includes(o))?{...q,order:r.order}:null});
 if(items.some(x=>!x)||!items.length||!Number.isInteger(a.index)||a.index<0||a.index>=items.length){toast('保存したチャレンジを開けないよ。先生に知らせてね。');return}
 const answers=a.answers.map((x,i)=>x&&items[i]?.id===x.id&&items[i].opts.includes(x.choice)?{q:items[i],choice:x.choice,ok:x.choice===items[i].correct,rankUps:x.rankUps||[]}:null);
 session={items,title:a.title,index:a.index,answers,points:a.points||0,pool:items,balanced:false,mode:'all',newBadges:a.newBadges||[],rankUps:a.rankUps||[],study:{type,material:a.material}};if(a.material)labSelected=a.material;go('quiz');
}
function startSpaced(){if(state.labActive?.spaced){restoreStudy('spaced');return}const items=spacedDue().slice(0,10);startStudy('spaced',items,'きょうの復習')}
function finishStudy(s){if(!s?.study)return;LAB_REVIEW.init(state);delete state.labActive[s.study.type]}

function labDrawGeo(){
 document.querySelectorAll('.lab-geo-map').forEach(canvas=>{
  const m=labById[canvas.dataset.labMap];if(!m)return;
  const w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h)return;const ctx=canvas.getContext('2d');if(!ctx)return;
  const dpr=Math.min(window.devicePixelRatio||1,2);canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,w,h);
  const xs=m.points.map(p=>p.lon),ys=m.points.map(p=>p.lat),x0=Math.min(...xs),x1=Math.max(...xs),y0=Math.min(...ys),y1=Math.max(...ys),span=Math.max((x1-x0)*.81,y1-y0,.1);
  const pos=(lon,lat)=>[w*(.5+(lon-(x0+x1)/2)*.81/span*.81),h*(.5-(lat-(y0+y1)/2)/span*.81)];
  for(const f of JAPAN_GEO){const path=new Path2D();for(const poly of f.p)for(const ring of poly){ring.forEach(([lon,lat],i)=>{const [x,y]=pos(lon,lat);if(i===0)path.moveTo(x,y);else path.lineTo(x,y)});path.closePath()}ctx.fillStyle='#e3ebce';ctx.fill(path,'evenodd');ctx.strokeStyle='#a5b5a7';ctx.lineWidth=.8;ctx.stroke(path)}
 });
}

// Ver.1.19：物語・ルート任務。既存の正答・図鑑・駅スタンプと連携し、別名前空間に保存。
let storyChapterId=STORY_DATA.chapters[0].id,storyPrefId=23;
function ensureStory(){
 if(!state.story||typeof state.story!=='object'||Array.isArray(state.story))state.story={};
 const s=state.story;
 for(const k of ['episodes','chapters'])if(!s[k]||typeof s[k]!=='object'||Array.isArray(s[k]))s[k]={};
 return s;
}
function storyRec(kind,id,create=false){
 const d=ensureStory()[kind==='pref'?'episodes':'chapters'];
 if(create&&(!d[id]||typeof d[id]!=='object'||Array.isArray(d[id])))d[id]={};
 return d[id]||{};
}
const storyCleared=(kind,id)=>storyRec(kind,id).cleared===true;
const storyCount=(ch=null)=>STORY_DATA.episodes.filter(e=>(!ch||e.region===ch.region)&&storyCleared('pref',e.id)).length;
const storyChaptersDone=()=>STORY_DATA.chapters.filter(c=>storyCleared('chapter',c.id)).length;
const storyRouteDone=c=>c.route.every(id=>railStamped(id));
const storyRouteCount=()=>STORY_DATA.chapters.filter(storyRouteDone).length;
const storyChapterFor=id=>STORY_DATA.chapters.find(c=>c.prefs.includes(id));
const storyChapterReady=c=>c.prefs.every(id=>storyCleared('pref',id));
function storyBadgeDefs(){return [
 ['story-first','📖','物語のはじめの一歩','1県の物語をクリア',()=>storyCount(),1],
 ['story-twenty','📚','旅の知恵を集める人','20県の物語をクリア',()=>storyCount(),20],
 ['story-all-pref','🗾','47の知恵のしおり','47県の物語をクリア',()=>storyCount(),47],
 ['story-finale','🏆','日本全国ストーリーマスター','全8章のまとめチャレンジをクリア',()=>storyChaptersDone(),8],
 ...STORY_DATA.chapters.map(c=>['story-chapter-'+c.id,c.icon,c.region+'の物語クリア','この地方のまとめチャレンジをクリア',()=>storyCleared('chapter',c.id)?1:0,1])
]}
function storyRecommended(){
 const active=ensureStory().active;
 if(active&&((active.kind==='pref'&&STORY_DATA.byPref[active.id])||(active.kind==='chapter'&&STORY_DATA.byChapter[active.id])))return {kind:active.kind,id:active.id,resume:true};
 for(const c of STORY_DATA.chapters){const id=c.prefs.find(id=>!storyCleared('pref',id));if(id)return {kind:'pref',id};if(!storyCleared('chapter',c.id))return {kind:'chapter',id:c.id}}
 return null;
}
function storyRecommendedButton(){
 const r=storyRecommended();if(!r)return '<button class="primary" data-act="nav" data-val="story">旅の記録を見る</button>';
 const title=r.kind==='pref'?ADVENTURE.byId[r.id].name+'の物語':STORY_DATA.byChapter[r.id].region+'のまとめ';
 return '<button class="primary" data-act="'+(r.resume?'storyResume':r.kind==='pref'?'storyPref':'storyChapter')+'" data-val="'+r.id+'">'+(r.resume?'続きから：':'おすすめ：')+esc(title)+' ›</button>'
}
function storyStats(){
 return '<div class="story-stats"><div><strong>'+storyCount()+'<small> / 47</small></strong><span>知恵のしおり</span>'+bar(storyCount(),47,'#68ae97')+'</div><div><strong>'+storyChaptersDone()+'<small> / 8</small></strong><span>章クリア</span>'+bar(storyChaptersDone(),8,'#68ae97')+'</div><div><strong>'+storyRouteCount()+'<small> / 8</small></strong><span>鉄道ルート任務</span>'+bar(storyRouteCount(),8,'#68ae97')+'</div></div>'
}
function storyHomeCard(){return '<button class="story-home-card" data-act="nav" data-val="story"><span aria-hidden="true" class="story-home-icon">📖</span><span><strong>日本全国ストーリーモード</strong><small>47の知恵のしおりを集めて、不思議な白地図を完成させよう！</small><b>'+storyCount()+' / 47県　｜　'+storyChaptersDone()+' / 8章</b></span><span aria-hidden="true">›</span></button>'}
function storyHomePage(){
 return pageHeader('日本全国ストーリーモード','47都道府県の知恵を集め、8地方を旅しよう。')+
 '<section class="story-hero"><div class="story-hero-copy"><h2>白地図の秘密を<br>解き明かそう！</h2><p>探検隊のミチとソラが、名古屋で一枚の白い地図を発見！ 各地の人の話を聞き、学んだ知恵のしおりを集めよう。</p><p class="story-fiction">ミチ・ソラと物語の場面は架空だよ。地域の情報は学習資料にもとづいているよ。</p>'+storyRecommendedButton()+'</div><div class="story-book-art" aria-hidden="true"><span>🧭</span><span>📖</span><span>⭐</span></div></section>'+
 (storyChaptersDone()===8?'<section class="panel story-finale"><h2>🏆 全国の物語が完成したよ！</h2><p>各地の自然・産業・文化・交通が、暮らしの中でつながっていることを学んだね。どの章にももう一度挑戦できるよ。</p></section>':'')+
 storyStats()+'<section class="panel story-chapters"><div class="section-head"><h2>8地方の旅</h2><span class="muted">好きな章から挑戦できるよ</span></div><div class="story-chapter-grid">'+STORY_DATA.chapters.map((c,i)=>'<button class="story-chapter-card" data-act="storyChapter" data-val="'+c.id+'" style="--story-color:'+c.color+'"><span class="story-chapter-icon" aria-hidden="true">'+c.icon+'</span><span><small>第'+(i+1)+'章 · '+c.region+(c.region==='北海道'?'':'地方')+'</small><strong>'+esc(c.title)+'</strong><small>'+storyCount(c)+' / '+c.prefs.length+'県　'+(storyCleared('chapter',c.id)?'✓ 章クリア':storyChapterReady(c)?'まとめに挑戦！':'')+'</small>'+bar(storyCount(c),c.prefs.length,c.color)+'</span><b aria-hidden="true">›</b></button>').join('')+'</div></section>'+
 '<section class="panel"><h2>旅のしおりと鉄道ルート</h2><p>物語は好きな順に学べるよ。鉄道ルート任務は、これまで集めた駅スタンプも数えるよ。</p><div class="story-actions"><button class="secondary" data-act="nav" data-val="rail">🚆 鉄道の旅</button><button class="secondary" data-act="nav" data-val="adventure">🗾 全国たんけん</button><button class="secondary" data-act="nav" data-val="quests">📬 全国の依頼</button></div></section>'
}
function storyOpenChapter(id){if(view==='quiz'||!STORY_DATA.byChapter[id])return;storyChapterId=id;go('storyChapter')}
function storyOpenPref(id){if(view==='quiz'||!STORY_DATA.byPref[id])return;storyPrefId=id;storyChapterId=storyChapterFor(id).id;go('storyPref')}
function storyOpenRoute(id){if(view==='quiz'||!STORY_DATA.byChapter[id])return;storyChapterId=id;go('storyRoute')}
function storyChapterPage(){
 const c=STORY_DATA.byChapter[storyChapterId],idx=STORY_DATA.chapters.indexOf(c),done=storyCleared('chapter',c.id),ready=storyChapterReady(c),active=ensureStory().active;
 return pageHeader('第'+(idx+1)+'章　'+c.region+'の旅',c.title)+'<button class="secondary adv-back" data-act="nav" data-val="story">‹ 8地方の物語</button>'+
 '<section class="panel story-intro" style="--story-color:'+c.color+'"><span class="story-intro-icon" aria-hidden="true">'+c.icon+'</span><div><h2>'+esc(c.title)+'</h2><p>'+esc(c.intro)+'</p><p><strong>知恵のしおり '+storyCount(c)+' / '+c.prefs.length+'</strong></p>'+bar(storyCount(c),c.prefs.length,c.color)+'</div></section>'+
 '<section class="panel"><h2>都道府県のエピソード</h2><div class="story-pref-grid">'+c.prefs.map(id=>{const e=STORY_DATA.byPref[id],p=ADVENTURE.byId[id],r=storyRec('pref',id);return '<button class="story-pref-card" data-act="storyPref" data-val="'+id+'"><span class="story-pref-icon" aria-hidden="true">'+(r.cleared?'📗':'📄')+'</span><span><small>'+p.name+'</small><strong>'+esc(e.title)+'</strong><small>'+((active?.kind==='pref'&&active.id===id)?'つづきから':r.cleared?'✓ しおり獲得':r.attempts?'もう一度挑戦':'未挑戦')+'</small></span><b aria-hidden="true">›</b></button>'}).join('')+'</div></section>'+
 '<section class="panel story-summary"><h2>'+c.icon+' 章のまとめチャレンジ</h2><p>この地方の特色や地域同士のつながりを、3問で確かめよう。2問以上正解で章クリア！ 初回 +80 PT。</p><p>'+(done?'✓ 章のしるしを獲得済み':ready?'チャレンジできるよ！':'この章のすべての県のしおりを集めると解放')+'</p><button class="primary" data-act="storyStartChapter" data-val="'+c.id+'" '+(ready?'':'disabled')+'>'+(active?.kind==='chapter'&&active.id===c.id?'続きから':done?'もう一度挑戦':'まとめチャレンジ')+'</button></section>'+
 '<section class="panel story-route-link"><h2>🚆 '+esc(c.routeTitle)+'</h2><p>'+esc(c.focus)+'</p><p>駅スタンプ '+c.route.filter(railStamped).length+' / '+c.route.length+'　'+(storyRouteDone(c)?'✓ 任務達成！':'')+'</p><button class="secondary" data-act="storyRoute" data-val="'+c.id+'">鉄道ルート任務を見る ›</button></section>'
}
function storyPrefPage(){
 const e=STORY_DATA.byPref[storyPrefId],p=ADVENTURE.byId[e.id],c=storyChapterFor(e.id),r=storyRec('pref',e.id),active=ensureStory().active;
 return pageHeader(p.name+'の物語',e.title)+'<button class="secondary adv-back" data-act="storyChapter" data-val="'+c.id+'">‹ '+c.region+'の章</button>'+
 '<section class="panel story-scene" style="--story-color:'+c.color+'"><div class="story-scene-top"><span class="story-scene-avatar" aria-hidden="true">🧭</span><div><h2>'+esc(e.title)+'</h2><p class="muted">'+p.name+'・架空の学習場面</p></div></div><div class="story-dialog"><strong>'+esc(e.speaker)+'</strong><p>'+esc(e.scene)+'</p></div><div class="story-dialog story-companion"><strong>ミチ</strong><p>どんな工夫があるのかな。地域の資料を読んで、いっしょに考えてみよう！</p></div><div class="story-clue"><h3>旅の手がかり</h3><p>'+esc(p.geo)+'</p><div class="story-clue-card"><img src="'+esc(cardAsset(p.cards[(e.id-1)%4].id))+'" alt="" loading="lazy"><div><strong>'+esc(p.cards[(e.id-1)%4].name)+'</strong><p>'+esc(p.cards[(e.id-1)%4].desc)+'</p></div></div><p class="notice">既存の地域図鑑の資料から、自然・仕事・暮らしのつながりを考えよう。</p></div><div class="story-goal"><strong>'+(r.cleared?'✓ 知恵のしおり獲得済み':'3問中2問以上 ＋ 最後の中心問題に正解でクリア')+'</strong><p>初回 +30 PT。知恵のしおりを獲得！</p></div><button class="primary story-big-start" data-act="storyStartPref" data-val="'+e.id+'">'+(active?.kind==='pref'&&active.id===e.id?'続きから':r.cleared?'もう一度挑戦':'物語の3問チャレンジ')+'</button></section>'+
 (r.cleared?'<section class="panel"><h2>📗 知恵のしおり</h2><p>'+esc(e.insight)+'</p></section>':'')+
 '<section class="panel"><h2>この地域をもっと探究する</h2><div class="story-actions"><button class="secondary" data-act="simPref" data-val="'+e.id+'">🏭 産業ミッション</button><button class="secondary" data-act="defPref" data-val="'+e.id+'">🛡️ 防災ミッション</button><button class="secondary" data-act="rgPref" data-val="'+e.id+'">🤝 地域課題解決</button><button class="secondary" data-act="advVisit" data-val="'+e.id+'">🗾 県の図鑑</button><button class="secondary" data-act="questPrefBoard" data-val="'+e.id+'">📬 県の依頼</button><button class="secondary" data-act="railStation" data-val="'+e.id+'">🚉 '+esc(railName(e.id))+'</button></div></section>'
}
function storyRoutePage(){
 const c=STORY_DATA.byChapter[storyChapterId],target=c.route.find(id=>!railStamped(id)),path=target?railPath(target):[],next=target?(railAvailable(target)?target:(path.find(id=>!railStamped(id))||RAIL_DATA.start)):null;
 return pageHeader('鉄道ルート任務',c.routeTitle)+'<button class="secondary adv-back" data-act="storyChapter" data-val="'+c.id+'">‹ '+c.region+'の章</button>'+
 '<section class="panel story-route-pane"><h2>'+esc(c.routeTitle)+'</h2><p>'+esc(c.focus)+'</p><h3>'+(storyRouteDone(c)?'🎉 ルート任務達成！':'駅スタンプ '+c.route.filter(railStamped).length+' / '+c.route.length)+'</h3>'+bar(c.route.filter(railStamped).length,c.route.length,c.color)+'<p class="notice">以下は学習用の代表駅と連絡区間。途中駅・乗換を省略しています。直通列車や時刻表ではありません。以前に集めたスタンプも達成に反映されます。</p><div class="story-route-stops">'+c.route.map((id,i)=>{const e=i?railEdge(c.route[i-1],id):null;return (e?'<div class="story-route-leg"><span aria-hidden="true">'+(e.kind==='air'?'✈':'🚆')+'</span><span>'+esc(e.via)+'</span></div>':'')+'<button class="story-stop" data-act="railStation" data-val="'+id+'"><span>'+ (railStamped(id)?'✓':'○')+'</span><span><strong>'+esc(railName(id))+'</strong><small>'+ADVENTURE.byId[id].name+' · '+(railStamped(id)?'スタンプ獲得':railAvailable(id)?'挑戦できる':'未解放')+'</small></span><b>›</b></button>'}).join('')+'</div>'+
 (next?'<button class="primary story-big-start" data-act="railStation" data-val="'+next+'">次に挑戦できる駅：'+esc(railName(next))+' ›</button>':'<button class="primary story-big-start" data-act="nav" data-val="railPassport">鉄道スタンプ帳を見る</button>')+'</section>'
}
function storyValid(kind,id){return kind==='pref'?STORY_DATA.byPref[id]:kind==='chapter'?STORY_DATA.byChapter[id]:null}
function storyPool(kind,id){const x=storyValid(kind,id);return x?x.questionIds.map(q=>questionMap[q]).filter(Boolean):[]}
function storyTitle(kind,id){return kind==='pref'?ADVENTURE.byId[id].name+'・'+STORY_DATA.byPref[id].title:STORY_DATA.byChapter[id].region+'・まとめチャレンジ'}
function storyStart(kind,id){
 if(view==='quiz'||cardOverlay||!storyValid(kind,id))return;
 id=kind==='pref'?Number(id):id;
 if(kind==='chapter'&&!storyChapterReady(STORY_DATA.byChapter[id])){toast('この地方のしおりを先に集めよう！');return}
 const active=ensureStory().active;
 if(active){
  if(active.kind!==kind||active.id!==id){toast('途中の物語があるよ。まず続きを開こう。');go('story');return}
  if(storyResume())return;
  return;
 }
 const pool=storyPool(kind,id);if(pool.length!==3)return;
 session={items:pool.map(q=>({...q,order:shuffle(q.opts)})),title:storyTitle(kind,id),index:0,answers:[],points:0,pool,balanced:false,mode:'all',newBadges:[],rankUps:[],story:{kind,id}};
 storyPersist(session);save();go('quiz')
}
function storyPersist(s){
 if(!s?.story)return;
 const {kind,id}=s.story;
 ensureStory().active={kind,id,index:s.index,items:s.items.map(q=>({id:q.id,order:q.order})),answers:s.answers.map(a=>a?{id:a.q.id,choice:a.choice,rankUps:a.rankUps||[]}:null),points:s.points,newBadges:s.newBadges,rankUps:s.rankUps||[]};
}
function storyResume(){
 const a=ensureStory().active;
 if(!a||view==='quiz'||!storyValid(a.kind,a.id))return false;
 const expected=storyPool(a.kind,a.id);
 if(!Array.isArray(a.items)||a.items.length!==3||!Array.isArray(a.answers)||!Number.isInteger(a.index)||a.index<0||a.index>=3||a.answers.length<a.index||a.answers.length>a.index+1||a.items.some((r,i)=>!r||r.id!==expected[i]?.id||!Array.isArray(r.order)||r.order.length!==4||new Set(r.order).size!==4||!expected[i].opts.every(o=>r.order.includes(o)))){toast('前回の物語を開けないよ。先生に知らせてね。');return false}
 const items=a.items.map((r,i)=>({...expected[i],order:r.order}));
 const answers=a.answers.map((r,i)=>r&&r.id===items[i].id&&items[i].opts.includes(r.choice)?{q:items[i],choice:r.choice,ok:r.choice===items[i].correct,rankUps:Array.isArray(r.rankUps)?r.rankUps:[]}:null);
 if(answers.some(x=>!x)){toast('前回の回答を開けないよ。先生に知らせてね。');return false}
 session={items,title:storyTitle(a.kind,a.id),index:a.index,answers,points:Number(a.points)||0,pool:expected,balanced:false,mode:'all',newBadges:Array.isArray(a.newBadges)?a.newBadges:[],rankUps:Array.isArray(a.rankUps)?a.rankUps:[],story:{kind:a.kind,id:a.id}};
 go('quiz');return true;
}
function storyOnComplete(s,n){
 if(!s?.story)return;
 const {kind,id}=s.story,r=storyRec(kind,id,true),core=kind==='pref'?s.answers.some(a=>a.q.id===STORY_DATA.byPref[id].core.id&&a.ok):true;
 const passed=n>=2&&core,first=passed&&!r.cleared,bonus=first?(kind==='pref'?30:80):0;
 r.attempts=(r.attempts||0)+1;r.lastScore=n;r.best=Math.max(r.best||0,n);r.lastAt=Date.now();
 if(passed){r.cleared=true;if(first)r.firstAt=Date.now()}
 if(bonus){state.points+=bonus;s.points+=bonus}
 delete ensureStory().active;
 Object.assign(s.story,{passed,first,core,bonus});
}
function storyBack(st){if(st.kind==='pref'){storyPrefId=st.id;storyChapterId=storyChapterFor(st.id).id;go('storyPref')}else{storyChapterId=st.id;go('storyChapter')}}
function storyResult(r){
 const st=r.story;if(!st)return '';
 const c=st.kind==='pref'?storyChapterFor(st.id):STORY_DATA.byChapter[st.id];
 return '<section class="story-result '+(st.passed?'story-result-success':'')+'"><h3>'+(st.passed?(st.kind==='pref'?'📗 知恵のしおり獲得！':c.icon+' 章のしるし獲得！'):'もう一度、知恵を確かめよう')+'</h3><p>'+(st.passed?(st.bonus?'初回ボーナス +'+st.bonus+' PT':'クリア済みのしおり・章のしるしはそのままだよ。'):st.kind==='pref'&&!st.core?'最後の考える問題をもう一度確かめよう。':'2問以上の正解でクリアできるよ。')+'</p>'+(st.kind==='pref'&&st.passed?'<p>'+esc(STORY_DATA.byPref[st.id].insight)+'</p>':'')+'<p>'+c.region+'のしおり '+storyCount(c)+' / '+c.prefs.length+'　｜　全国 '+storyChaptersDone()+' / 8章</p><div class="story-actions"><button class="secondary" data-act="storyChapter" data-val="'+c.id+'">この章に戻る</button>'+storyRecommendedButton()+'</div></section>'
}

// Ver.1.19 産業シミュレーション。実際のポイント・現金を使わない学習用モデル。
let simCategory='all',simPref=0,simSelected=INDUSTRY_DATA.missions[0].id;
function ensureIndustry(){
 if(!state.industry||typeof state.industry!=='object'||Array.isArray(state.industry))state.industry={};
 const x=state.industry;
 if(!x.records||typeof x.records!=='object'||Array.isArray(x.records))x.records={};
 return x;
}
function simRec(id,create=false){
 const rs=ensureIndustry().records;
 if(create&&(!rs[id]||typeof rs[id]!=='object'||Array.isArray(rs[id])))rs[id]={};
 return rs[id]||{};
}
const simCount=(category=null)=>INDUSTRY_DATA.missions.filter(m=>(!category||m.category===category)&&simRec(m.id).certified===true).length;
const simPlanCount=()=>INDUSTRY_DATA.missions.filter(m=>simRec(m.id).planOK===true).length;
const simCovered=()=>new Set(INDUSTRY_DATA.missions.filter(m=>simRec(m.id).certified===true).flatMap(m=>m.prefs));
function simBadgeDefs(){return [
 ['sim-first','🔧','産業の工夫を発見','1件の産業ミッションに認定',()=>simCount(),1],
 ['sim-five','📝','産業プランナー','5件の産業ミッションに認定',()=>simCount(),5],
 ['sim-all','🏆','日本全国産業マスター','全25件の産業ミッションに認定',()=>simCount(),25],
 ...INDUSTRY_DATA.categories.map(c=>['sim-cat-'+c.id,c.icon,c.name+'マスター',c.name+'の5件に認定',()=>simCount(c.id),5])
]}
function simPlanStats(m,p){
 const choices=Array.isArray(p?.choices)?p.choices:[],valid=choices.length<=3&&choices.every((id,i)=>Number.isInteger(id)&&m.stages[i]?.options.some(o=>o.id===id));
 if(!valid)return null;
 const selected=choices.map((id,i)=>m.stages[i].options.find(o=>o.id===id));
 const cost=selected.reduce((n,o)=>n+o.cost,0),delivery=selected.reduce((n,o)=>n+o.delivery,0),future=selected.reduce((n,o)=>n+o.future,0);
 const reserve=m.stages.slice(selected.length).reduce((n,s)=>n+Math.min(...s.options.map(o=>o.cost)),0);
 if(cost+reserve>m.goal.budget)return null;
 return {selected,cost,delivery,future,left:m.goal.budget-cost,passed:choices.length===3&&delivery>=m.goal.delivery&&future>=m.goal.future};
}
function simValidPlan(m,p){
 if(!p||typeof p!=='object'||!Array.isArray(p.choices)||!Number.isInteger(p.ack)||p.ack<0||p.ack>p.choices.length||p.choices.length-p.ack>1||p.choices.length>3||p.done!== (p.ack===3))return false;
 return !!simPlanStats(m,p);
}
function simReserve(m,i){return m.stages.slice(i+1).reduce((n,s)=>n+Math.min(...s.options.map(o=>o.cost)),0)}
function simCertify(m,r){
 if(r.planOK!==true||r.quizOK!==true||r.certified===true)return 0;
 r.certified=true;r.certifiedAt=Date.now();state.points+=60;return 60;
}
function simOpen(id){
 if(view==='quiz'||!INDUSTRY_DATA.byId[id])return;
 simSelected=id;go('industryCase');
}
function simOpenPref(id){
 if(view==='quiz'||!ADVENTURE.byId[id])return;
 simPref=id;simCategory='all';go('industry');
}
function simHomeCard(){
 return '<button class="sim-home-card" data-act="simHome"><span class="sim-home-art" aria-hidden="true">🏭<small>🌾 🚚</small></span><span><strong>日本全国・産業シミュレーション</strong><small>農業・水産業・工業・物流・貿易を自分で計画しよう！</small><b>'+simCount()+' / 25 認定　｜　'+simCovered().size+' / 47 都道府県</b></span><span aria-hidden="true">›</span></button>';
}
function simPrefNames(m){return m.prefs.map(id=>ADVENTURE.byId[id].name).join('・')}
function simStatus(m){const r=simRec(m.id);return r.certified?'✓ 認定済み':r.quiz?'振り返り途中':r.plan&&!r.plan.done?'計画の途中':r.planOK?'目標達成・振り返りへ':r.quizOK?'計画に再挑戦':r.plan?.done?'再挑戦できるよ':'はじめての挑戦'}
function simMissionCard(m){
 const c=INDUSTRY_DATA.byCategory[m.category],r=simRec(m.id);
 return '<button class="sim-mission" style="--sim-color:'+c.color+'" data-act="simOpen" data-val="'+m.id+'"><span class="sim-mission-icon" aria-hidden="true">'+c.icon+'</span><span><small>'+esc(simPrefNames(m))+'</small><strong>'+esc(m.title)+'</strong><small>'+simStatus(m)+'</small></span><b class="'+(r.certified?'sim-done':'')+'" aria-hidden="true">'+(r.certified?'✓':'›')+'</b></button>'
}
function simSourceList(){
 return '<details class="sim-sources"><summary>学習資料と架空の数値について</summary><p>地域名は実在する都道府県だよ。人物・事業所・取引・ルート・数値は、このゲームで考えるための架空の設定で、実在する地域の産業の強さや実際の費用、生産量を表すものではないよ。</p><ul>'+INDUSTRY_DATA.sources.map(s=>'<li><a href="'+esc(s.url)+'" target="_blank" rel="noopener noreferrer">'+esc(s.org)+'：'+esc(s.title)+'</a></li>').join('')+'</ul></details>';
}
function simHomePage(){
 const active=INDUSTRY_DATA.missions.filter(m=>{const r=simRec(m.id);return r.quiz||(r.plan&&!r.plan.done)});
 const shown=INDUSTRY_DATA.missions.filter(m=>(simCategory==='all'||m.category===simCategory)&&(!simPref||m.prefs.includes(simPref)));
 const covered=simCovered();
 return pageHeader('日本全国・産業シミュレーション','5つの産業の仕事を計画して、日本のくらしを支えよう！')+
 '<section class="sim-hero"><div><h2>きみは産業プランナー！</h2><p>注文や条件を確認して、3つの判断をしよう。少ない計画資源で品物を届け、未来にもつながる選択を考えてね。</p><p class="sim-note">計画資源はゲーム内の仮想値。たんけんポイント（PT）を使わないよ。</p></div><div class="sim-flow-art" aria-hidden="true">🌾 <span>→</span> 🏭 <span>→</span> 🚚</div></section>'+
 '<div class="sim-stats"><div><small>ミッション認定</small><strong>'+simCount()+' / 25</strong>'+bar(simCount(),25,'#337c75')+'</div><div><small>連携した都道府県</small><strong>'+covered.size+' / 47</strong>'+bar(covered.size,47,'#337c75')+'</div><div><small>計画目標達成</small><strong>'+simPlanCount()+' / 25</strong>'+bar(simPlanCount(),25,'#337c75')+'</div></div>'+
 (active.length?'<section class="panel"><h2>途中のミッション</h2><div class="sim-grid">'+active.map(simMissionCard).join('')+'</div></section>':'')+
 (simCount()===25?'<section class="panel sim-success"><h2>🏆 日本全国産業マスター！</h2><p>全25ミッションを認定したね。どれも何度でも別の計画で試せるよ。</p></section>':'')+
 '<section class="panel"><h2>分野をえらぼう</h2><div class="sim-categories"><button data-act="simFilter" data-val="all" aria-pressed="'+(simCategory==='all')+'"><strong>すべて</strong><small>'+simCount()+' / 25</small></button>'+INDUSTRY_DATA.categories.map(c=>'<button data-act="simFilter" data-val="'+c.id+'" style="--sim-color:'+c.color+'" aria-pressed="'+(simCategory===c.id)+'"><strong>'+c.icon+' '+c.name+'</strong><small>'+simCount(c.id)+' / 5</small></button>').join('')+'</div></section>'+
 '<section class="panel"><div class="section-head"><h2>'+esc(simPref?ADVENTURE.byId[simPref].name+'が関わるミッション':'ミッション一覧')+'</h2><span class="muted">'+shown.length+'件</span></div>'+
 (simPref?'<button class="secondary sim-clear-filter" data-act="simClearPref">全都道府県のミッションを見る</button>':'')+
 '<div class="sim-grid">'+(shown.length?shown.map(simMissionCard).join(''):'<p>この分野には該当するミッションがないよ。ほかの分野をえらぼう。</p>')+'</div></section>'+
 '<section class="panel"><h2>全国の連携記録</h2><p class="muted">認定したミッションの舞台・連携先に印が付くよ。県の優劣を表すものではないよ。</p><div class="sim-region-grid">'+ADVENTURE.regions.map(region=>{const prefs=ADVENTURE.rows.filter(p=>p.region===region);return '<div><h3>'+region+'</h3><div class="sim-pref-grid">'+prefs.map(p=>'<button class="'+(covered.has(p.id)?'sim-pref-complete':'')+'" data-act="simPref" data-val="'+p.id+'">'+(covered.has(p.id)?'✓ ':'')+p.name+'</button>').join('')+'</div></div>'}).join('')+'</div></section>'+simSourceList();
}
function simMetricPanel(m,stats){
 const values=stats||{left:m.goal.budget,delivery:0,future:0};
 return '<div class="sim-meter-grid"><div class="sim-meter"><small>計画資源（残り）</small><strong>'+values.left+' / '+m.goal.budget+'</strong>'+bar(values.left,m.goal.budget,'#bd8337')+'</div><div class="sim-meter"><small>届ける力</small><strong>'+values.delivery+' <small>/ 目標 '+m.goal.delivery+'</small></strong>'+bar(values.delivery,m.goal.delivery,'#327ca9')+'</div><div class="sim-meter"><small>未来への配慮</small><strong>'+values.future+' <small>/ 目標 '+m.goal.future+'</small></strong>'+bar(values.future,m.goal.future,'#458857')+'</div></div>'
}
function simEffects(o){return '<span class="sim-effect"><span>資源 −'+o.cost+'</span><span>届ける力 +'+o.delivery+'</span><span>未来 +'+o.future+'</span></span>'}
function simCasePage(){
 const m=INDUSTRY_DATA.byId[simSelected],c=INDUSTRY_DATA.byCategory[m.category],r=simRec(m.id),p=r.plan,st=p&&simValidPlan(m,p)?simPlanStats(m,p):null;
 let out=pageHeader(esc(m.title),c.icon+' '+c.name+' ｜ '+esc(simPrefNames(m)))+'<button class="secondary adv-back" data-act="nav" data-val="industry">‹ ミッション一覧</button>'+
 '<section class="panel sim-scene" style="--sim-color:'+c.color+'"><div class="sim-scene-title"><span aria-hidden="true">'+c.icon+'</span><div><h2>ミッション</h2><p>'+esc(m.scene)+'</p></div></div><p class="sim-note">架空の学習用ケース。数値はゲーム内の指標だよ。</p></section>';
 out+=simMetricPanel(m,st);
 if(!p){out+='<section class="panel"><h2>3つの判断で計画を作ろう</h2><p>計画資源を使うと減るよ。残りを0以上にして、届ける力と未来への配慮を両方目標まで高めよう。何度でも挑戦できるよ。</p><p>計画を達成し、振り返り2問を正解すると初回 +60 PT。通常のクイズPTももらえるよ。</p><button class="primary sim-start" data-act="simStart" data-val="'+m.id+'">計画をはじめる</button></section>';}
 else if(!st){out+='<section class="panel"><h2>途中の計画を開けません</h2><p>先生に知らせてね。学習記録は消していないよ。</p></section>';}
 else if(p.done){out+=simReport(m,r,st);}
 else if(p.ack<p.choices.length){
  const i=p.choices.length-1,stage=m.stages[i],o=st.selected[i];
  out+='<section class="panel sim-feedback"><small>判断 '+(i+1)+' / 3</small><h2>あなたの選んだ工夫</h2><h3>'+esc(o.label)+'</h3>'+simEffects(o)+'<p>'+esc(stage.note)+'</p><button class="primary sim-start" data-act="simAdvance" data-val="'+m.id+':'+i+'">'+(i===2?'計画の結果を見る':'次の判断へ')+' ›</button></section>';
 }else{
  const i=p.ack,stage=m.stages[i],reserve=simReserve(m,i);
  out+='<section class="panel"><div class="section-head"><h2>判断 '+(i+1)+' / 3</h2><span class="muted">選択すると保存</span></div>'+bar(i,3,c.color)+'<h3 class="sim-question">'+esc(stage.prompt)+'</h3><p class="muted">残りの判断に必要な最低資源 '+reserve+' を残そう。</p><div class="sim-choice-grid">'+stage.options.map(o=>{const disabled=o.cost+reserve>st.left;return '<button class="sim-choice" data-act="simChoose" data-val="'+m.id+':'+i+':'+o.id+'" '+(disabled?'disabled':'')+'><strong>'+esc(o.label)+'</strong>'+simEffects(o)+(disabled?'<small>残りの計画資源が足りないよ</small>':'')+'</button>'}).join('')+'</div></section>';
 }
 out+='<section class="panel"><h2>関わる都道府県を調べよう</h2><div class="sim-related">'+m.prefs.map(id=>'<button class="secondary" data-act="storyPref" data-val="'+id+'">📖 '+ADVENTURE.byId[id].name+'の物語</button><button class="secondary" data-act="advVisit" data-val="'+id+'">🗾 '+ADVENTURE.byId[id].name+'の図鑑</button>').join('')+'</div><p class="notice">ここから移動しても計画の途中の記録は残るよ。</p></section>'+simSourceList();
 return out;
}
function simReport(m,r,st){
 const missing=[st.delivery<m.goal.delivery?'届ける力 あと '+(m.goal.delivery-st.delivery):'',st.future<m.goal.future?'未来への配慮 あと '+(m.goal.future-st.future):''].filter(Boolean);
 return '<section class="panel '+(st.passed?'sim-success':'sim-feedback')+'"><h2>'+(st.passed?'✓ 今回の計画は目標達成！':'今回の計画をふり返ろう')+'</h2><p>'+(st.passed?'2つの目標を満たし、資源の範囲で計画できたね。':esc(missing.join('、'))+'。別の組み合わせを試して、どう変わるか考えよう。')+'</p><ol class="sim-report-list">'+st.selected.map((o,i)=>'<li><strong>'+esc(o.label)+'</strong>'+simEffects(o)+'<p>'+esc(m.stages[i].note)+'</p></li>').join('')+'</ol></section>'+
 '<section class="panel"><h2>ミッション認定</h2><div class="sim-checklist"><p>'+(r.planOK?'✓':'○')+' 計画目標を達成した</p><p>'+(r.quizOK?'✓':'○')+' 振り返り2問に正解した</p><p><strong>'+(r.certified?'🏅 認定済み！':'2つとも達成すると初回 +60 PT')+'</strong></p></div><p>どちらの成果も保存されるよ。目標達成した計画やクイズの成果を、次の挑戦にも生かそう。</p><div class="sim-actions"><button class="primary" data-act="simQuiz" data-val="'+m.id+'">'+(r.quiz?'途中の振り返りを再開':r.quizOK?'振り返りをもう一度':'振り返り2問に挑戦')+'</button><button class="secondary" data-act="simAgain" data-val="'+m.id+'" '+(r.quiz?'disabled':'')+'>別の計画を試す</button></div>'+(r.quiz?'<p class="notice">先に途中の振り返りを終えよう。</p>':'')+'</section>'
}
function simStart(id,retry=false){
 if(!school.canPlay()||view!=='industryCase'||id!==simSelected)return;
 const m=INDUSTRY_DATA.byId[id],r=simRec(id,true);
 if(r.quiz||(retry?(!simValidPlan(m,r.plan)||!r.plan.done):!!r.plan))return;
 r.plan={choices:[],ack:0,done:false};save();render();
}
function simChoose(val){
 if(!school.canPlay()||view!=='industryCase')return;
 const [id,rawIndex,rawOption]=String(val).split(':'),i=Number(rawIndex),opt=Number(rawOption);
 if(id!==simSelected||!Number.isInteger(i)||!Number.isInteger(opt))return;
 const m=INDUSTRY_DATA.byId[id],r=simRec(id),p=r.plan;
 if(!simValidPlan(m,p)||p.done||i!==p.ack||p.choices.length!==p.ack)return;
 const o=m.stages[i]?.options.find(x=>x.id===opt),st=simPlanStats(m,p);
 if(!o||o.cost+simReserve(m,i)>st.left)return;
 p.choices.push(o.id);save();render();
}
function simAdvance(val){
 if(!school.canPlay()||view!=='industryCase')return;
 const [id,rawIndex]=String(val).split(':'),i=Number(rawIndex);
 if(id!==simSelected||!Number.isInteger(i))return;
 const m=INDUSTRY_DATA.byId[id],r=simRec(id),p=r.plan;
 if(!simValidPlan(m,p)||p.done||i!==p.ack||p.choices.length!==i+1)return;
 p.ack++;
 if(p.ack===3){
  p.done=true;const st=simPlanStats(m,p);r.attempts=(r.attempts||0)+1;r.lastAt=Date.now();
  // Preserve the best successful learning evidence, not only the latest result.
  if(st.passed)r.planOK=true;
  const bonus=simCertify(m,r);const newOnes=updateBadges();save();
  if(bonus)toast('産業ミッション認定！ +'+bonus+' PT');else if(newOnes.length)toast('新しいバッジをゲット！');
 }else save();
 render();
}
function simQuizPool(m){return m.questionIds.map(id=>questionMap[id]).filter(Boolean)}
function simStartQuiz(id){
 if(!school.canPlay()||view==='quiz'||cardOverlay)return;
 const m=INDUSTRY_DATA.byId[id],r=simRec(id);if(!m||!simValidPlan(m,r.plan)||!r.plan.done)return;
 simSelected=id;
 const pool=simQuizPool(m);if(pool.length!==2)return;
 if(r.quiz){
  const a=r.quiz;
  if(!Array.isArray(a.items)||a.items.length!==2||!Array.isArray(a.answers)||!Number.isInteger(a.index)||a.index<0||a.index>=2||a.answers.length<a.index||a.answers.length>a.index+1||a.items.some((x,i)=>!x||x.id!==pool[i].id||!Array.isArray(x.order)||x.order.length!==4||new Set(x.order).size!==4||!pool[i].opts.every(o=>x.order.includes(o)))){toast('前回の振り返りを開けないよ。先生に知らせてね。');return}
  const items=a.items.map((x,i)=>({...pool[i],order:x.order}));
  const answers=a.answers.map((x,i)=>x&&x.id===items[i].id&&items[i].opts.includes(x.choice)?{q:items[i],choice:x.choice,ok:x.choice===items[i].correct,rankUps:x.rankUps||[]}:null);
  if(answers.some(x=>!x)){toast('前回の回答を開けないよ。先生に知らせてね。');return}
  session={items,title:m.title+'・振り返り',index:a.index,answers,points:Number(a.points)||0,pool,balanced:false,mode:'all',newBadges:Array.isArray(a.newBadges)?a.newBadges:[],rankUps:Array.isArray(a.rankUps)?a.rankUps:[],industry:{id}};
 }else session={items:pool.map(q=>({...q,order:shuffle(q.opts)})),title:m.title+'・振り返り',index:0,answers:[],points:0,pool,balanced:false,mode:'all',newBadges:[],rankUps:[],industry:{id}};
 simPersist(session);save();go('quiz');
}
function simPersist(s){
 if(!s?.industry)return;
 const r=simRec(s.industry.id,true);
 r.quiz={index:s.index,items:s.items.map(q=>({id:q.id,order:q.order})),answers:s.answers.map(a=>a?{id:a.q.id,choice:a.choice,rankUps:a.rankUps||[]}:null),points:s.points,newBadges:s.newBadges,rankUps:s.rankUps||[]};
}
function simQuizOnComplete(s,n){
 if(!s?.industry)return;
 const m=INDUSTRY_DATA.byId[s.industry.id],r=simRec(m.id,true);
 r.quizAttempts=(r.quizAttempts||0)+1;r.quizBest=Math.max(r.quizBest||0,n);if(n===2)r.quizOK=true;
 delete r.quiz;const bonus=simCertify(m,r);s.points+=bonus;
 Object.assign(s.industry,{passed:n===2,certified:r.certified===true,bonus});
}
function simBack(id){simSelected=id;go('industryCase')}
function simResult(r){
 if(!r.industry)return '';
 const st=r.industry,rec=simRec(st.id);
 return '<section class="story-result '+(st.passed?'story-result-success':'')+'"><h3>'+(st.certified?'🏅 産業ミッション認定！':st.passed?'振り返りクリア！':'学んだ工夫をもう一度確かめよう')+'</h3><p>'+(st.bonus?'初回ボーナス +'+st.bonus+' PT。':'')+(rec.planOK?'✓ 計画目標達成。':'計画目標にも挑戦してね。')+' '+(rec.quizOK?'✓ 振り返り2問正解。':'振り返り2問に再挑戦しよう。')+'</p></section>'
}

// Ver.1.19 平時の防災学習。架空の地図・指標のみを使い、実際の避難判断には使わない。
let defCategory='all',defPref=0,defSelected=DISASTER_TOWN.missions[0].id;
function ensureDisasterTown(){
 if(!state.disasterTown||typeof state.disasterTown!=='object'||Array.isArray(state.disasterTown))state.disasterTown={};
 const x=state.disasterTown;if(!x.records||typeof x.records!=='object'||Array.isArray(x.records))x.records={};return x;
}
function defRec(id,create=false){const rs=ensureDisasterTown().records;if(create&&(!rs[id]||typeof rs[id]!=='object'||Array.isArray(rs[id])))rs[id]={};return rs[id]||{};}
const defCount=(cat=null)=>DISASTER_TOWN.missions.filter(m=>(!cat||m.category===cat)&&defRec(m.id).certified===true).length;
const defPlanCount=()=>DISASTER_TOWN.missions.filter(m=>defRec(m.id).planOK===true).length;
const defCovered=()=>new Set(DISASTER_TOWN.missions.filter(m=>defRec(m.id).certified===true).flatMap(m=>m.prefs));
function defBadgeDefs(){return [
 ['def-first','🛡️','防災まちづくりの第一歩','1件の防災ミッション認定',()=>defCount(),1],
 ['def-five','🗒️','地域防災プランナー','5件の防災ミッション認定',()=>defCount(),5],
 ['def-all','🏆','全国防災まちづくりマスター','全24件の防災ミッション認定',()=>defCount(),24],
 ...DISASTER_TOWN.categories.map(c=>['def-cat-'+c.id,c.icon,c.name+'の備えマスター',c.name+'の6件を認定',()=>defCount(c.id),6])
]}
function defCertify(m,r){if(!r.readingOK||!r.planOK||!r.quizOK||r.certified)return 0;r.certified=true;r.certifiedAt=Date.now();state.points+=60;return 60;}
function defOpen(id){if(view==='quiz'||!DISASTER_TOWN.byId[id])return;defSelected=id;go('disasterCase')}
function defOpenPref(id){if(view==='quiz'||!ADVENTURE.byId[id])return;defPref=id;defCategory='all';go('disasterTown')}
const defSafety='<p class="def-safety"><strong>架空の防災学習地図</strong>　実在の指定避難場所・危険度・経路ではないよ。実際の避難判断には使わず、最新の公的な情報や学校・家族の指示を確認しよう。表示のない場所も必ず安全とは限らないよ。</p>';
function defHomeCard(){return '<button class="sim-home-card def-home-card" data-act="defHome"><span class="sim-home-art" aria-hidden="true">🛡️<small>🏠 🌳</small></span><span><strong>日本全国・防災まちづくり</strong><small>地図を読み、みんなで備えるまちを計画しよう！</small><b>'+defCount()+' / 24 認定　｜　'+defCovered().size+' / 47 学習チーム</b></span><span aria-hidden="true">›</span></button>'}
function defPrefNames(m){return m.prefs.map(id=>ADVENTURE.byId[id].name).join('・')}
function defStatus(m){const r=defRec(m.id);return r.certified?'✓ 認定済み':r.quiz?'振り返り途中':r.draft&&!r.draft.done?'計画の途中':r.planOK?'目標達成・振り返りへ':r.quizOK?'計画に再挑戦':r.draft?.done?'再挑戦できるよ':'はじめての挑戦'}
function defMissionCard(m){const c=DISASTER_TOWN.byCategory[m.category],r=defRec(m.id);return '<button class="sim-mission" style="--sim-color:'+c.color+'" data-act="defOpen" data-val="'+m.id+'"><span class="sim-mission-icon" aria-hidden="true">'+c.icon+'</span><span><small>'+esc(defPrefNames(m))+' 学習チーム</small><strong>'+esc(m.title)+'</strong><small>'+defStatus(m)+'</small></span><b class="'+(r.certified?'sim-done':'')+'" aria-hidden="true">'+(r.certified?'✓':'›')+'</b></button>'}
function defSources(){return '<details class="sim-sources"><summary>正式な防災学習資料</summary><p>地図・候補地・計画資源・数値はすべて教材用の架空設定。都道府県の実際の危険度やランキングではないよ。</p><ul>'+DISASTER_TOWN.sources.map(s=>'<li><a href="'+esc(s.url)+'" target="_blank" rel="noopener noreferrer">'+esc(s.org)+'：'+esc(s.title)+'</a></li>').join('')+'</ul></details>'}
function defHomePage(){
 const active=DISASTER_TOWN.missions.filter(m=>{const r=defRec(m.id);return r.quiz||(r.draft&&!r.draft.done)});
 const shown=DISASTER_TOWN.missions.filter(m=>(defCategory==='all'||m.category===defCategory)&&(!defPref||m.prefs.includes(defPref))),covered=defCovered();
 return pageHeader('日本全国・防災まちづくり','地図と資料を読み、日頃からできる備えを考えよう。')+
 '<section class="sim-hero def-hero"><div><h2>きみは防災まちづくりプランナー！</h2><p>地図の読み取り → 2つの防災学習拠点の配置 → 振り返り。4分野のミッションに挑戦しよう。</p><p class="sim-note">計画資源はゲーム内だけ。たんけんポイントは使わないよ。</p></div><div class="sim-flow-art" aria-hidden="true">🗺️ <span>→</span> 🏠 <span>→</span> 🛡️</div></section>'+defSafety+
 '<div class="sim-stats"><div><small>ミッション認定</small><strong>'+defCount()+' / 24</strong>'+bar(defCount(),24,'#356b92')+'</div><div><small>学習チーム</small><strong>'+covered.size+' / 47</strong>'+bar(covered.size,47,'#356b92')+'</div><div><small>計画目標達成</small><strong>'+defPlanCount()+' / 24</strong>'+bar(defPlanCount(),24,'#356b92')+'</div></div>'+
 (active.length?'<section class="panel"><h2>途中のミッション</h2><div class="sim-grid">'+active.map(defMissionCard).join('')+'</div></section>':'')+
 (defCount()===24?'<section class="panel sim-success"><h2>🏆 全国防災まちづくりマスター！</h2><p>すべてのミッションを認定したね。別の計画も繰り返し試せるよ。</p></section>':'')+
 '<section class="panel"><h2>分野をえらぼう</h2><div class="sim-categories"><button data-act="defFilter" data-val="all" aria-pressed="'+(defCategory==='all')+'"><strong>すべて</strong><small>'+defCount()+' / 24</small></button>'+DISASTER_TOWN.categories.map(c=>'<button data-act="defFilter" data-val="'+c.id+'" aria-pressed="'+(defCategory===c.id)+'"><strong>'+c.icon+' '+c.name+'</strong><small>'+defCount(c.id)+' / 6</small></button>').join('')+'</div></section>'+
 '<section class="panel"><div class="section-head"><h2>'+esc(defPref?ADVENTURE.byId[defPref].name+'の学習チーム':'ミッション一覧')+'</h2><span class="muted">'+shown.length+'件</span></div>'+(defPref?'<button class="secondary sim-clear-filter" data-act="defClearPref">全学習チームのミッションを見る</button>':'')+'<div class="sim-grid">'+(shown.length?shown.map(defMissionCard).join(''):'<p>この分野には該当するミッションがないよ。</p>')+'</div></section>'+
 '<section class="panel"><h2>全国47学習チームの記録</h2><p class="muted">認定した学習チームに印が付くよ。地域の優劣や実際の災害リスクを表さないよ。</p><div class="sim-region-grid">'+ADVENTURE.regions.map(region=>'<div><h3>'+region+'</h3><div class="sim-pref-grid">'+ADVENTURE.rows.filter(p=>p.region===region).map(p=>'<button class="'+(covered.has(p.id)?'sim-pref-complete':'')+'" data-act="defPref" data-val="'+p.id+'">'+(covered.has(p.id)?'✓ ':'')+p.name+'</button>').join('')+'</div></div>').join('')+'</div></section>'+defSources();
}
function defPlanStats(m,d){
 const a=m.sites.find(s=>s.id===d?.info),b=m.sites.find(s=>s.id===d?.support);
 const cost=(a?.cost||0)+(b?.cost||0),info=a?.info||0,support=b?.support||0;
 const valid=!!d&&[d.info,d.support].every(x=>x===null||m.sites.some(s=>s.id===x&&s.status==='candidate'))&&(!b||b.stepFree)&&(!a||!b||a.id!==b.id)&&cost<=m.goal.budget;
 const complete=valid&&!!a&&!!b;
 return {a,b,cost,left:m.goal.budget-cost,info,support,valid,complete,passed:complete&&info>=m.goal.info&&support>=m.goal.support};
}
function defValidPlan(m,d){return !!d&&typeof d.done==='boolean'&&defPlanStats(m,d).valid&&(!d.done||defPlanStats(m,d).complete)}
function defMetric(m,st){const v=st||{left:m.goal.budget,info:0,support:0};return '<div class="sim-meter-grid"><div class="sim-meter"><small>計画資源（残り）</small><strong>'+v.left+' / '+m.goal.budget+'</strong>'+bar(v.left,m.goal.budget,'#bd8337')+'</div><div class="sim-meter"><small>情報を伝える力</small><strong>'+v.info+' / '+m.goal.info+'</strong>'+bar(v.info,m.goal.info,'#327ca9')+'</div><div class="sim-meter"><small>地域を支える力</small><strong>'+v.support+' / '+m.goal.support+'</strong>'+bar(v.support,m.goal.support,'#458857')+'</div></div>'}
const defSiteStatus=s=>s.status==='candidate'?'配置候補':s.status==='excluded'?'想定・点検対象／配置対象外':'未確認／配置対象外';
function defMap(m,r){const cat=DISASTER_TOWN.byCategory[m.category],d=r.draft;
 return '<section class="panel"><h2>① 架空のまちの地図</h2><div class="def-legend"><span class="def-marked">斜線：'+esc(cat.hazard)+'</span><span>候補：配置対象</span><span>？：未確認</span><span>情：情報案内　支：地域支援</span></div><div class="def-map" aria-label="架空の地図">'+m.grid.map((g,i)=>{const t=DISASTER_TOWN.terrain[g.terrain],site=m.sites.find(s=>s.pos===i),cl='def-cell def-terrain-'+g.terrain+(g.marked?' def-marked':'')+(site?' def-site def-'+site.status:'')+(site&&r.selected===site.id?' def-selected':'');const role=site?(d.info===site.id?'情':d.support===site.id?'支':''):'';return site?'<button class="'+cl+'" data-act="defInspect" data-val="'+m.id+':'+site.id+'" aria-pressed="'+(site.id===r.selected)+'" aria-label="'+site.id+' '+esc(t.label+' '+defSiteStatus(site)+(role?' '+role:''))+'"><strong>'+site.id+(site.status==='unknown'?' ?':'')+'</strong><small>'+ (role|| (site.status==='candidate'?'候補':site.status==='excluded'?'斜線':'未確認'))+'</small></button>':'<div class="'+cl+'" aria-label="'+esc(t.label+(g.marked?' '+cat.hazard:''))+'"><span aria-hidden="true">'+t.icon+'</span><small>'+t.label+'</small></div>'}).join('')+'</div><p class="muted">地図のA〜Fか、下の候補リストをタップして資料を読もう。</p><div class="def-site-list">'+m.sites.map(s=>'<button class="def-site-card" aria-pressed="'+(r.selected===s.id)+'" data-act="defInspect" data-val="'+m.id+':'+s.id+'"><b>'+s.id+' '+esc(s.label)+'</b><small>'+esc(defSiteStatus(s))+(d.info===s.id?' ・情報案内':d.support===s.id?' ・地域支援':'')+'</small>'+(s.status==='candidate'?'<small>資源 '+s.cost+' ｜情報 '+s.info+' ｜支援 '+s.support+' ｜段差なし：'+(s.stepFree?'○':'×')+'</small>':'')+'</button>').join('')+'</div></section>';
}
function defPlaceCheck(m,d,role,site){if(!site||site.status!=='candidate')return 'この場所は配置対象外だよ。';if(role==='support'&&!site.stepFree)return '支援拠点は段差のない候補にしよう。';const other=role==='info'?d.support:d.info;if(other===site.id)return '2つの役割は別の候補にしよう。';if(!defPlanStats(m,{...d,[role]:site.id}).valid)return '計画資源が足りないよ。';return '';}
function defCasePage(){const m=DISASTER_TOWN.byId[defSelected],c=DISASTER_TOWN.byCategory[m.category],r=defRec(m.id),d=r.draft,st=defValidPlan(m,d)?defPlanStats(m,d):null;
 let out=pageHeader(esc(m.title),c.icon+' '+c.name+' ｜ '+esc(defPrefNames(m))+' 学習チーム')+'<button class="secondary adv-back" data-act="nav" data-val="disasterTown">‹ ミッション一覧</button>'+defSafety+'<section class="panel sim-scene" style="--sim-color:'+c.color+'"><h2>ミッション</h2><p>'+esc(m.scene)+'</p><p><strong>情報案内：</strong>'+esc(m.infoTask)+'</p><p><strong>地域支援：</strong>'+esc(m.supportTask)+'</p></section>'+defMetric(m,st);
 if(!d)out+='<section class="panel"><h2>計画を立てよう</h2><p>地図を読み、2つの平時の学習拠点を別々の候補地に置こう。支援拠点は段差のない候補にするよ。認定には地図・計画・振り返り2問が必要。初回認定 +60 PT。</p><button class="primary sim-start" data-act="defStart" data-val="'+m.id+'">ミッションをはじめる</button></section>';
 else if(!st)out+='<section class="panel"><p>途中の計画を開けません。先生に知らせてね。記録は消していないよ。</p></section>';
 else{
 out+=defMap(m,r);
 const site=m.sites.find(s=>s.id===r.selected);
 if(!r.readingOK){out+='<section class="panel"><h2>地図を読む問題</h2><p>斜線で示された配置対象外の施設を1つえらぼう。未確認の施設も配置対象外だけど、今回は斜線の地点を見つけてね。</p><p><strong>'+(site?'選択：'+site.id+' '+esc(site.label)+' ／ '+esc(defSiteStatus(site)):'まだ選択していないよ')+'</strong></p>'+(r.readingTried?'<p class="notice">斜線の印と凡例を見直してみよう。</p>':'')+'<button class="primary sim-start" data-act="defRead" data-val="'+m.id+'" '+(!site?'disabled':'')+'>地図の答えを確かめる</button></section>'}
 else if(!d.done){
 out+='<section class="panel"><h2>② 2つの拠点を配置</h2><p>✓ 地図読み取りクリア。候補を選んで役割を設定しよう。</p><div class="def-roles"><div><b>情報案内</b><p>'+(st.a?st.a.id+' '+esc(st.a.label):'未配置')+'</p><button class="secondary" data-act="defClear" data-val="'+m.id+':info" '+(!st.a?'disabled':'')+'>配置を外す</button></div><div><b>地域支援</b><p>'+(st.b?st.b.id+' '+esc(st.b.label):'未配置')+'</p><button class="secondary" data-act="defClear" data-val="'+m.id+':support" '+(!st.b?'disabled':'')+'>配置を外す</button></div></div>'+
 '<h3>'+(site?'選択中：'+site.id+' '+esc(site.label):'地図で候補をえらぼう')+'</h3>'+(site?'<p>'+esc(defSiteStatus(site))+'</p>':'')+'<div class="def-roles">'+['info','support'].map(role=>{const why=defPlaceCheck(m,d,role,site);return '<div><button class="secondary" data-act="defPlace" data-val="'+m.id+':'+role+':'+(site?.id||'')+'" '+(why?'disabled':'')+'>'+(role==='info'?'情報案内拠点にする':'地域支援拠点にする')+'</button>'+(why?'<small>'+esc(why)+'</small>':'')+'</div>'}).join('')+'</div><button class="primary sim-start" data-act="defSubmit" data-val="'+m.id+'" '+(!st.complete?'disabled':'')+'>計画を提出する</button></section>';
 }else out+=defReport(m,r,st);
 }
 return out+'<section class="panel"><h2>学習チームの地域を調べよう</h2><div class="sim-related">'+m.prefs.map(id=>'<button class="secondary" data-act="storyPref" data-val="'+id+'">📖 '+ADVENTURE.byId[id].name+'の物語</button><button class="secondary" data-act="advVisit" data-val="'+id+'">🗾 '+ADVENTURE.byId[id].name+'の図鑑</button>').join('')+'</div></section>'+defSources();
}
function defReport(m,r,st){return '<section class="panel '+(st.passed?'sim-success':'sim-feedback')+'"><h2>'+(st.passed?'✓ 今回の計画は目標達成！':'今回の計画を見直そう')+'</h2><p>情報案内：'+st.a.id+' '+esc(st.a.label)+'（'+st.info+' / 目標 '+m.goal.info+'）</p><p>地域支援：'+st.b.id+' '+esc(st.b.label)+'（'+st.support+' / 目標 '+m.goal.support+'）</p><p>'+(st.passed?'2つの役割を計画資源の範囲で配置できたね。':'目標まで足りない力を見つけ、別の組み合わせを試そう。')+'これは学習上の達成であり、実際の安全を保証しないよ。</p></section><section class="panel"><h2>③ 振り返りと認定</h2><div class="sim-checklist"><p>✓ 地図読み取り</p><p>'+(r.planOK?'✓':'○')+' 計画目標達成</p><p>'+(r.quizOK?'✓':'○')+' 振り返り2問正解</p><p><strong>'+(r.certified?'🏅 認定済み！':'3つを達成すると初回 +60 PT')+'</strong></p></div><p>達成済みの学習成果は次の挑戦にも残るよ。</p><div class="sim-actions"><button class="primary" data-act="defQuiz" data-val="'+m.id+'">'+(r.quiz?'途中の振り返りを再開':r.quizOK?'振り返りをもう一度':'振り返り2問に挑戦')+'</button><button class="secondary" data-act="defAgain" data-val="'+m.id+'" '+(r.quiz?'disabled':'')+'>別の計画を試す</button></div></section>'}
function defStart(id,retry=false){if(!school.canPlay()||view!=='disasterCase'||id!==defSelected)return;const m=DISASTER_TOWN.byId[id],r=defRec(id,true);if(r.quiz||(retry?(!defValidPlan(m,r.draft)||!r.draft.done):!!r.draft))return;r.draft={info:null,support:null,done:false};save();render();}
function defInspect(val){if(!school.canPlay()||view!=='disasterCase')return;const [id,site]=String(val).split(':');if(id!==defSelected)return;const m=DISASTER_TOWN.byId[id],r=defRec(id);if(!defValidPlan(m,r.draft)||!m.sites.some(s=>s.id===site))return;r.selected=site;r.readingTried=false;save();render()}
function defRead(id){if(!school.canPlay()||view!=='disasterCase'||id!==defSelected)return;const m=DISASTER_TOWN.byId[id],r=defRec(id);if(!defValidPlan(m,r.draft)||r.draft.done||r.readingOK)return;if(m.sites.find(s=>s.id===r.selected)?.status==='excluded')r.readingOK=true;else r.readingTried=true;save();render()}
function defPlace(val,clear=false){if(!school.canPlay()||view!=='disasterCase')return;const [id,role,siteId]=String(val).split(':');if(id!==defSelected||!['info','support'].includes(role))return;const m=DISASTER_TOWN.byId[id],r=defRec(id),d=r.draft;if(!r.readingOK||!defValidPlan(m,d)||d.done)return;if(clear)d[role]=null;else{const site=m.sites.find(s=>s.id===siteId);if(r.selected!==siteId||defPlaceCheck(m,d,role,site))return;d[role]=siteId}save();render()}
function defSubmit(id){if(!school.canPlay()||view!=='disasterCase'||id!==defSelected)return;const m=DISASTER_TOWN.byId[id],r=defRec(id),d=r.draft;if(!r.readingOK||!defValidPlan(m,d)||d.done)return;const st=defPlanStats(m,d);if(!st.complete)return;d.done=true;r.attempts=(r.attempts||0)+1;r.lastAt=Date.now();if(st.passed)r.planOK=true;const bonus=defCertify(m,r);const badges=updateBadges();save();if(bonus)toast('防災ミッション認定！ +'+bonus+' PT');else if(badges.length)toast('バッジをゲット！');render()}
function defQuizPool(m){return m.questionIds.map(id=>questionMap[id]).filter(Boolean)}
function defStartQuiz(id){
 if(!school.canPlay()||view==='quiz'||cardOverlay)return;
 const m=DISASTER_TOWN.byId[id],r=defRec(id);if(!m||!defValidPlan(m,r.draft)||!r.draft.done)return;
 defSelected=id;
 const pool=defQuizPool(m);if(pool.length!==2)return;
 if(r.quiz){
  const a=r.quiz;
  if(!Array.isArray(a.items)||a.items.length!==2||!Array.isArray(a.answers)||!Number.isInteger(a.index)||a.index<0||a.index>=2||a.answers.length<a.index||a.answers.length>a.index+1||a.items.some((x,i)=>!x||x.id!==pool[i].id||!Array.isArray(x.order)||x.order.length!==4||new Set(x.order).size!==4||!pool[i].opts.every(o=>x.order.includes(o)))){toast('前回の振り返りを開けないよ。先生に知らせてね。');return}
  const items=a.items.map((x,i)=>({...pool[i],order:x.order}));
  const answers=a.answers.map((x,i)=>x&&x.id===items[i].id&&items[i].opts.includes(x.choice)?{q:items[i],choice:x.choice,ok:x.choice===items[i].correct,rankUps:x.rankUps||[]}:null);
  if(answers.some(x=>!x)){toast('前回の回答を開けないよ。先生に知らせてね。');return}
  session={items,title:m.title+'・振り返り',index:a.index,answers,points:Number(a.points)||0,pool,balanced:false,mode:'all',newBadges:Array.isArray(a.newBadges)?a.newBadges:[],rankUps:Array.isArray(a.rankUps)?a.rankUps:[],disaster:{id}};
 }else session={items:pool.map(q=>({...q,order:shuffle(q.opts)})),title:m.title+'・振り返り',index:0,answers:[],points:0,pool,balanced:false,mode:'all',newBadges:[],rankUps:[],disaster:{id}};
 defPersist(session);save();go('quiz');
}
function defPersist(s){
 if(!s?.disaster)return;
 const r=defRec(s.disaster.id,true);
 r.quiz={index:s.index,items:s.items.map(q=>({id:q.id,order:q.order})),answers:s.answers.map(a=>a?{id:a.q.id,choice:a.choice,rankUps:a.rankUps||[]}:null),points:s.points,newBadges:s.newBadges,rankUps:s.rankUps||[]};
}
function defQuizOnComplete(s,n){
 if(!s?.disaster)return;
 const m=DISASTER_TOWN.byId[s.disaster.id],r=defRec(m.id,true);
 r.quizAttempts=(r.quizAttempts||0)+1;r.quizBest=Math.max(r.quizBest||0,n);if(n===2)r.quizOK=true;
 delete r.quiz;const bonus=defCertify(m,r);s.points+=bonus;
 Object.assign(s.disaster,{passed:n===2,certified:r.certified===true,bonus});
}
function defBack(id){defSelected=id;go('disasterCase')}
function defResult(r){
 if(!r.disaster)return '';
 const st=r.disaster,rec=defRec(st.id);
 return '<section class="story-result '+(st.passed?'story-result-success':'')+'"><h3>'+(st.certified?'🏅 防災ミッション認定！':st.passed?'振り返りクリア！':'学んだ工夫をもう一度確かめよう')+'</h3><p>'+(st.bonus?'初回ボーナス +'+st.bonus+' PT。':'')+(rec.planOK?'✓ 計画目標達成。':'計画目標にも挑戦してね。')+' '+(rec.quizOK?'✓ 振り返り2問正解。':'振り返り2問に再挑戦しよう。')+'</p></section>'
}

// Ver.1.19：主人公・相棒の設定は各プレイヤーの既存記録への追加のみ。
const WORLD_CAST={minami:{name:'みなみちゃん'},yama:{name:'やまちゃん'}};
function worldProfile(){if(!state.explorer||typeof state.explorer!=='object'||Array.isArray(state.explorer))state.explorer={};const p=state.explorer;if(!Object.hasOwn(WORLD_CAST,p.character))p.character=null;if(typeof p.calm!=='boolean')p.calm=false;return p;}
function worldName(id){return WORLD_CAST[id]?.name||''}
function worldHero(){return worldProfile().character||'minami'}
function worldMate(){return worldHero()==='minami'?'yama':'minami'}
function worldSprite(id,size=48){return '<span class="world-sprite world-'+id+' world-size-'+size+'" aria-hidden="true"></span>'}
function worldPortrait(id,size=48){return '<span class="world-portrait">'+worldSprite(id,size)+growthGearMark(id)+'<span class="world-person-name">'+worldName(id)+'</span></span>'}
function worldSelect(id){if(!school.canPlay()||view!=='home'||!Object.hasOwn(WORLD_CAST,id))return;worldProfile().character=id;save();render()}
function worldMotion(){if(!school.canPlay()||view!=='home')return;worldProfile().calm=!worldProfile().calm;save();render()}
const worldScene={
 units:['学びの研究室','興味のある単元から、新しい発見を見つけよう。'],choose:['学びの研究室','無理なくできる問題数を選ぼう。'],adventure:['旅の広場','どの地域を調べに行こう？'],advPref:['地域たんけん','その地域ならではの特色を見つけよう。'],advCollection:['発見ギャラリー','見つけた宝物を図鑑で確かめよう。'],grow:['カード工房','何度も学び直すと、知識が深まるね。'],quests:['みんなのまち','地域の人たちから届いた依頼に挑戦しよう。'],questDetail:['地域の依頼','依頼の内容と達成条件を確かめよう。'],questRecord:['依頼のきろく','これまで解決した依頼を見てみよう。'],curator:['博物館','どんな資料なら地域の特色を伝えられるかな？'],curatorCase:['学芸員の仕事','資料を比べて、伝えたいことを考えよう。'],museum:['発見ギャラリー','集めた発見を展示して、みんなに伝えよう。'],museumHall:['展示室','地域の特色をじっくり観察しよう。'],museumSpecial:['特別展','共通点や違いを比べてみよう。'],rail:['旅の広場','どの駅を目指そう？'],railStation:['鉄道の旅','次の目的地に向けて学ぼう。'],railPassport:['旅のきろく','訪れた駅のスタンプを見てみよう。'],lab:['学びの研究室','地図・写真・グラフから手がかりを探そう。'],labDetail:['資料読み取り','資料の題名や凡例もよく読もう。'],spaced:['学びの研究室','忘れる前に、少しずつ復習しよう。'],review:['学びの研究室','まちがいは次の発見につながるよ。'],story:['旅の広場','地域の知恵を物語で見つけよう。'],storyChapter:['全国ストーリー','この地方にはどんな物語があるかな？'],storyPref:['全国ストーリー','人々の工夫に注目してみよう。'],storyRoute:['物語の旅','地域をつなぐ理由を考えよう。'],industry:['みんなのまち','仕事の工夫を見つけて計画してみよう。'],industryCase:['産業研究','資料を見ながら選択肢を比べよう。'],disasterTown:['みんなのまち','日頃の備えについて学ぼう。'],disasterCase:['防災研究','架空の地図の凡例と条件を確かめよう。'],records:['発見ギャラリー','今までの学びを振り返ってみよう。'],badges:['発見ギャラリー','できるようになったことが増えているね。']
};
function worldGuide(){if(view==='home'||view==='quiz'||view==='result')return '';const scene=worldScene[view];return scene?'<aside class="world-guide" aria-label="相棒の案内">'+'<span class="world-guide-team" aria-label="主人公 '+worldName(worldHero())+'、相棒 '+worldName(worldMate())+'">'+worldSprite(worldHero())+worldSprite(worldMate())+'</span><div><strong>'+worldName(worldMate())+'｜'+scene[0]+'</strong><p>'+scene[1]+'</p></div></aside>':''}
function worldQuizGuide(a){return '<aside class="world-quiz-guide" aria-label="相棒の応援">'+'<span class="world-guide-team" aria-label="主人公 '+worldName(worldHero())+'、相棒 '+worldName(worldMate())+'">'+worldSprite(worldHero())+worldSprite(worldMate())+'</span><div><strong>'+worldName(worldMate())+'</strong><p>'+(a?(a.ok?'やったね！ この発見を覚えておこう。':'理由を読んで、次の発見につなげよう。'):'じっくり考えよう。自分のペースで大丈夫！')+'</p>'+(a?.growthGain>0?'<strong class="growth-feedback">+'+a.growthGain+' EXP'+(a.growthLevelUp?'　レベルアップ！ Lv.'+growthLevel():'')+'</strong>':'')+'</div></aside>'}
function worldResultArt(){return '<div class="world-result-art">'+worldSprite(worldHero(),96)+'<span aria-hidden="true">✦</span>'+worldSprite(worldMate(),96)+'</div><button class="growth-result-link" data-act="nav" data-val="growth">冒険者 Lv.'+growthLevel()+'　'+fmt(growthState().xp)+' EXP　成長をみる ›</button>'}
function worldDoor(id,icon,title,copy,progress,action='nav'){return '<button class="world-door" data-act="'+action+'" data-val="'+id+'"><span class="world-door-icon" aria-hidden="true">'+icon+'</span><span class="world-door-info"><strong>'+title+'</strong><small>'+copy+'</small><b>'+progress+'</b></span><span class="world-arrow" aria-hidden="true">›</span></button>'}
function worldZone(title,icon,theme,doors){return '<section class="world-zone world-zone-'+theme+'"><h2><span aria-hidden="true">'+icon+'</span> '+title+'</h2><div class="world-doors">'+doors.join('')+'</div></section>'}
function worldHome(){const profile=worldProfile(),hero=worldHero(),mate=worldMate(),selected=profile.character;
 return pageHeader('きょうのたんけん基地','日本全国の発見を集めて、世界を広げよう！')+
 '<section class="world-hero"><div class="world-hero-copy"><h2>みなみちゃんとやまちゃんの<br>日本全国たんけん基地</h2><p>旅先で見つけた知恵を持ち帰ろう。地図、資料、クイズを使って日本のくらしを調べる冒険だよ。</p><button class="primary world-daily" data-act="daily">総合チャレンジをはじめる</button></div><div class="world-landscape"><div class="world-sun" aria-hidden="true"></div><div class="world-hills" aria-hidden="true"></div><div class="world-path" aria-hidden="true"></div><div class="world-team">'+worldPortrait(hero,96)+worldPortrait(mate,96)+'</div></div></section>'+
 planHomeCard()+mtHomeCard()+'<section class="world-cast panel"><div class="world-cast-head"><div><h2>たんけんする主人公をえらぼう</h2><p>'+ (selected?worldName(hero)+'が主人公。'+worldName(mate)+'が相棒だよ。':'好きな主人公を選べるよ。もう一人はきみの相棒！')+'</p></div><button class="secondary world-motion" data-act="worldMotion" aria-pressed="'+profile.calm+'">演出 '+(profile.calm?'ひかえめ':'ふつう')+'</button></div><div class="world-select" role="group" aria-label="主人公の選択">'+Object.keys(WORLD_CAST).map(id=>'<button class="world-picker" aria-pressed="'+(selected===id)+'" data-act="worldSelect" data-val="'+id+'">'+worldSprite(id,96)+'<span><strong>'+worldName(id)+'</strong><small>'+(selected===id?'✓ 主人公':selected?'相棒・主人公に変更':'主人公にえらぶ')+'</small></span></button>').join('')+'</div><p class="world-small">いつでも交代できるよ。学習のきろくやポイントはそのまま。</p></section>'+
 '<div class="world-notebook" aria-label="たんけんノート"><div><strong>'+fmt(state.correct)+'</strong><small>正解した問題</small></div><div><strong>'+advCount(3)+' / 47</strong><small>たんけんクリア</small></div><div><strong>'+ownedEntries().length+' / 188</strong><small>図鑑の発見</small></div><div><strong>'+state.badges.length+' / '+badgeDefs.length+'</strong><small>バッジ</small></div></div>'+
 growthHomeCard()+baseHomeCard()+rgHomeCard()+cmHomeCard()+ '<div class="world-zones">'+
 worldZone('旅の広場','🚉','journey',[
 worldDoor('adventure','🗾','日本全国たんけんモード','地図をめぐって特色を見つける',advCount(3)+' / 47県 クリア'),
 worldDoor('rail','🚆','日本全国鉄道の旅','駅で学び、スタンプを集める',railCount()+' / 47駅'),
 worldDoor('story','📖','日本全国ストーリーモード','地域に伝わる知恵を見つける',storyCount()+' / 47県・'+storyChaptersDone()+' / 8章')])+
 worldZone('みんなのまち','🏘️','town',[
 worldDoor('region','🤝','地域課題解決クエスト','資料と地域の声で未来を考える',rgCount()+' / 235件 解決','rgHome'),
 worldDoor('quests','📬','全国たんけん依頼所','地域の人から届いた課題',questCount()+' / 235件 クリア'),
 worldDoor('industry','🏭','日本全国・産業シミュレーション','産業の仕事を計画する',simCount()+' / 25件 認定','simHome'),
 worldDoor('disasterTown','🛡️','日本全国・防災まちづくり','架空の地図から備えを考える',defCount()+' / 24件 認定','defHome')])+
 worldZone('学びの研究室','🔎','study',[
 worldDoor('units','📘','単元をえらぶ','3〜5年生の社会科','全1,500問'),
 worldDoor('lab','🔬','資料読み取りラボ','地図・写真・グラフから考える',labCount()+' / 120資料'),
 worldDoor('spaced','🌱','きょうの復習','忘れる前に学び直す',studyPool().filter(q=>LAB_REVIEW.due(state,q.id)).length+'問の復習予定'),
 worldDoor('review','🔁','まちがい復習','苦手な問題にもう一度挑戦',missed().length+'問 復習まち')])+
 worldZone('発見ギャラリー','🏛️','gallery',[
 worldDoor('advCollection','📚','全国図鑑','地域の発見を集める',ownedEntries().length+' / 188枚'),
 worldDoor('grow','💎','カード工房','復習でカードを育てる',rankNumber(4,ownedEntries())+' / 188枚 レインボー'),
 worldDoor('curator','🏛️','日本全国・博物館経営','学芸員になって企画展を開く',cmCount()+' / 59展','cmHome'),
 worldDoor('museum','🏛️','マイたんけん博物館','自分の展示室を発展させる',museumOpenCount()+' / 4室'),
 worldDoor('records','📈','学習のきろく','成長を振り返る',Object.keys(state.days).length+'日 学習'),
 worldDoor('badges','🏅','探検バッジ','努力と発見のあかし',state.badges.length+' / '+badgeDefs.length+'個')])+
 '</div>'+unitList();
}

// Ver.1.19 — all growth is additional, per existing player storage key.
const GD=GROWTH_DATA;
let growthTab='overview',growthWear=worldHero(),growthMemory=null;
const growthSets={knowledge:new Set(QUESTIONS.map(q=>q.id)),geography:new Set([...ADVENTURE.newQuestions,...RAIL_DATA.questions].map(q=>q.id)),materials:new Set([...LAB_DATA.questions,...REGION_DATA.questions,...CURATOR_DATA.questions].map(q=>q.id)),inquiry:new Set([...QUEST_DATA.questions,...STORY_DATA.questions].map(q=>q.id)),solution:new Set([...INDUSTRY_DATA.questions,...DISASTER_TOWN.questions].map(q=>q.id))};
function growthState(){
 if(!state.growth||typeof state.growth!=='object'||Array.isArray(state.growth))state.growth={};
 const g=state.growth;for(const k of ['recovered','spaced','metrics','scores','equipped','memoryDates','teamDates'])if(!g[k]||typeof g[k]!=='object'||Array.isArray(g[k]))g[k]={};
 if(!Array.isArray(g.history))g.history=[];
 if(!Number.isFinite(g.xp)||g.xp<0)g.xp=0;
 return g;
}
function growthThreshold(level){const n=Math.max(0,Math.min(99,level-1));return 50*n+3*n*n}
function growthLevel(xp=growthState().xp){let l=1;while(l<100&&xp>=growthThreshold(l+1))l++;return l}
function growthRank(l=growthLevel()){return GD.ranks[Math.min(10,Math.floor(l/10))]}
function growthRecordAnswer(q,ok,old){
 if(!ok||!old)return; const g=growthState(),prior=LAB_REVIEW.get(state,q.id),now=Date.now();
 if(old.last===false&&old.wrong>0)g.recovered[q.id]=true;
 if(old.last===true&&old.correct>0&&Number.isFinite(old.lastAt)&&prior?.stage>0&&prior.stage<5&&prior.lastDay<LAB_REVIEW.day(now)&&prior.due<=LAB_REVIEW.day(now)){
  g.spaced[q.id]=Math.min(4,(Number(g.spaced[q.id])||0)+1);
 }
}
function growthTeamDone(t,m=growthState().metrics){return m[t.goals[0]]>=t.goals[1]&&m[t.goals[2]]>=t.goals[3]}
function growthTeamRank(){return Math.max(1,GD.teams.filter(t=>growthState().teamDates[t.id]).length)}
function growthMemoryDone(m){return Boolean(growthState().memoryDates[m.id])}
function growthSync(){
 const g=growthState(),raw={correct:0,knowledge:0,geography:0,materials:0,inquiry:0,solution:0,cards:ownedEntries().length,pref:advCount(3),rail:railCount(),quest:questCount(),lab:labCount(),story:storyCount(),chapter:storyChaptersDone(),sim:simCount(),def:defCount(),regional:rgCount(),curator:cmCount()};
 for(const [id,q] of Object.entries(state.q)){
  if(!Object.hasOwn(questionMap,id))continue;
  if(q.correct>0){raw.correct++;for(const k of Object.keys(growthSets))if(growthSets[k].has(id))raw[k]++;}
  if(q.wrong>0&&q.correct>0&&(q.last===true||LAB_REVIEW.init(state).items[id]?.recoveredOnce))g.recovered[id]=true;
 }
 raw.recovered=Object.keys(g.recovered).filter(id=>Object.hasOwn(questionMap,id)&&g.recovered[id]===true).length;
 raw.spaced=Object.entries(g.spaced).reduce((n,[id,v])=>n+(Object.hasOwn(questionMap,id)?Math.min(4,Math.max(0,Number(v)||0)):0),0);
 for(const [k,v] of Object.entries(raw))g.metrics[k]=Math.max(Number(g.metrics[k])||0,v);
 const m=g.metrics,earned=m.correct*10+m.recovered*15+m.spaced*5+m.cards*30+m.quest*50+m.pref*100+m.chapter*150+(m.regional||0)*20+(m.curator||0)*25;
 g.xp=Math.max(g.xp,earned);m.level=growthLevel(g.xp);
 const ab={knowledge:m.knowledge,geography:m.geography+m.pref*4+m.rail*2,materials:m.materials+m.lab*2,inquiry:m.inquiry+m.quest*2+m.story*2+(m.curator||0)*2,solution:m.solution+m.sim*3+m.def*3+(m.regional||0)*2,review:m.recovered*2+m.spaced};
 for(const [id,,,,,goal] of GD.abilities)g.scores[id]=Math.min(100,Math.floor(ab[id]*100/goal));
 const day=japanDay();
 for(const twin of GD.teams)if(growthTeamDone(twin,m)&&!g.teamDates[twin.id])g.teamDates[twin.id]=day;
 for(const memory of GD.memories)if(m[memory.key]>=memory.goal&&!g.memoryDates[memory.id])g.memoryDates[memory.id]=day;
 const entry={day,level:m.level,xp:g.xp,scores:{...g.scores}},last=g.history.at(-1);
 if(!last||last.xp!==entry.xp||JSON.stringify(last.scores)!==JSON.stringify(entry.scores)){
  if(last?.day===day)g.history[g.history.length-1]=entry;else g.history.push(entry);g.history=g.history.slice(-180);
 }
}
function growthUnlocked(e){const g=growthState();return growthLevel()>=e.level&&(g.scores[e.ability]||0)>=e.score}
function growthSkillUnlocked(s){return (growthState().scores[s.ability]||0)>=s.score}
function growthGear(id){return GD.equipment.find(e=>e.id===growthState().equipped[id]&&growthUnlocked(e))}
function growthGearMark(id){const e=growthGear(id);return e?'<span class="growth-gear-mark growth-grade-'+e.i+'" title="'+esc(e.name)+'" aria-label="'+esc(e.name)+'">'+e.icon+'</span>':''}
function growthHero(id){return '<div class="growth-person"><div class="growth-official growth-'+id+'-official" role="img" aria-label="'+worldName(id)+'"></div>'+growthGearMark(id)+'<strong>'+worldName(id)+'</strong><small>'+(worldHero()===id?'主人公':'相棒')+'</small></div>'}
function growthHomeCard(){const g=growthState(),lvl=growthLevel();return '<button class="growth-home" data-act="nav" data-val="growth"><span class="growth-home-art">'+worldSprite(worldHero(),96)+worldSprite(worldMate(),96)+'</span><div><small>冒険者育成システム</small><strong>Lv. '+lvl+'　'+growthRank()+'</strong><span>'+fmt(g.xp)+' EXP・道具 '+GD.equipment.filter(growthUnlocked).length+'/45・思い出 '+GD.memories.filter(growthMemoryDone).length+'/30</span>'+growthXPBar()+'</div><b>›</b></button>'}
function growthXPBar(){const x=growthState().xp,l=growthLevel(),lo=growthThreshold(l),hi=growthThreshold(l+1);return l===100?bar(1,1,'#d5a94b'):bar(x-lo,hi-lo,'#e4bc58')}
function growthXPNote(){const g=growthState(),l=growthLevel();return l===100?'最高レベル到達！ 学習のきろくはこれからも続くよ。':'次のレベルまで '+fmt(growthThreshold(l+1)-g.xp)+' EXP'}
function growthButton(route,label){return '<button class="secondary growth-link" data-act="'+(route==='daily'?'daily':'nav')+'"'+(route==='daily'?'':' data-val="'+route+'"')+'>'+esc(label)+'</button>'}
function growthAbilityName(id){return GD.abilities.find(a=>a[0]===id)?.[1]||''}
function growthAbilityRows(){const g=growthState();return '<div class="growth-ability-grid">'+GD.abilities.map(([id,name,desc,route,color])=>'<article class="growth-ability"><div><h3>'+name+'</h3><b style="color:'+color+'">'+(g.scores[id]||0)+' / 100</b></div>'+bar(g.scores[id]||0,100,color)+'<p>'+desc+'</p>'+growthButton(route,'学びに行く')+'</article>').join('')+'</div>'}
function growthOverview(){
 const g=growthState(),l=growthLevel(),m=g.metrics;
 const next=GD.memories.filter(a=>!growthMemoryDone(a)).sort((a,b)=>(m[b.key]||0)/b.goal-(m[a.key]||0)/a.goal).slice(0,3);
 return '<section class="growth-banner"><div class="growth-pair">'+growthHero(worldHero())+growthHero(worldMate())+'</div><div class="growth-level"><span>ふたりの冒険者レベル</span><h2>Lv. '+l+' <small>/ 100</small></h2><h3>'+growthRank(l)+'</h3><strong>'+fmt(g.xp)+' EXP</strong>'+growthXPBar()+'<p>'+growthXPNote()+'</p><p>二人の成長は共通。主人公を交代しても、学習の記録はそのまま。</p></div></section>'+ 
 '<section class="growth-counts">'+[['道具',GD.equipment.filter(growthUnlocked).length,45,'gear'],['特技',GD.skills.filter(growthSkillUnlocked).length,30,'skills'],['チーム',growthTeamRank(),10,'team'],['思い出',GD.memories.filter(growthMemoryDone).length,30,'album']].map(([label,n,max,tab])=>'<button data-act="growthTab" data-val="'+tab+'"><span>'+label+'</span><strong>'+n+'<small> / '+max+'</small></strong></button>').join('')+'</section>'+
 '<section class="panel growth-panel"><h2>6つの力</h2>'+growthAbilityRows()+'<p class="growth-muted">数字はゲーム内の学習チャレンジの記録で、学校の成績を示すものではありません。</p></section>'+
 '<section class="panel growth-panel"><h2>次の思い出を見つけよう</h2>'+(next.length?next.map(a=>'<div class="growth-goal"><span>'+a.name+'（'+GD.names[a.key]+' '+a.goal+'）</span><b>'+Math.min(m[a.key]||0,a.goal)+' / '+a.goal+'</b>'+bar(m[a.key]||0,a.goal)+'</div>').join(''):'<p>すべての思い出が集まったよ！ 新しい学びを続けよう。</p>')+growthButton('units','単元チャレンジ')+'</section>'+
 '<details class="panel growth-rules"><summary>経験値と称号のきまり</summary><p>初正解 +10、期限が来た別日復習 +5、苦手克服 +15、初カード +30、初依頼 +50、初県クリア +100、初物語章 +150 EXP。同じ問題の連続回答は加算しないよ。復習は段階が進んだ時（1問最大4回）、苦手克服は各問題1回。以前の確認できる学習成果も反映。PTはそのまま。</p><ol>'+GD.ranks.map((n,i)=>'<li>Lv.'+(i===0?'1〜9':i===10?'100':i*10+'〜'+(i*10+9))+'　'+n+'</li>').join('')+'</ol></details>';
}
function growthEquipmentPage(){
 const g=growthState();return '<section class="panel growth-panel"><h2>道具コレクション　'+GD.equipment.filter(growthUnlocked).length+' / 45</h2><p>条件を達成して道具を集めよう。PTは使わないよ。二人それぞれ好きな道具を1つ身につけられるよ。</p><div class="growth-pair growth-small-pair">'+growthHero('minami')+growthHero('yama')+'</div><div class="growth-segment" role="group" aria-label="装備する仲間">'+Object.keys(WORLD_CAST).map(id=>'<button data-act="growthWear" data-val="'+id+'" aria-pressed="'+(growthWear===id)+'">'+worldName(id)+'</button>').join('')+'<button data-act="growthEquip" data-val="none">装備を外す</button></div></section>'+
 '<div class="growth-collection">'+GD.equipment.map(e=>{const unlocked=growthUnlocked(e),worn=g.equipped[growthWear]===e.id;return '<article class="growth-item growth-grade-'+e.i+(unlocked?'':' growth-locked')+'"><span aria-hidden="true" class="growth-item-icon">'+e.icon+'</span><h3>'+esc(e.name)+'</h3><p>Lv.'+e.level+'・'+growthAbilityName(e.ability)+' '+e.score+'</p><button data-act="growthEquip" data-val="'+e.id+'" '+(!unlocked||worn?'disabled':'')+'>'+(!unlocked?'未解放':worn?'装備中 ✓':'装備する')+'</button></article>'}).join('')+'</div>';
}
function growthSkillsPage(){return '<section class="panel growth-panel"><h2>冒険者の特技　'+GD.skills.filter(growthSkillUnlocked).length+' / 30</h2><p>学んだ力で特技が解放されるよ。特技を使って次の学習へ進もう。既存の学習は特技がなくてもできるよ。</p></section>'+GD.abilities.map(([id,name])=>'<section class="panel growth-panel"><h2>'+name+' '+(growthState().scores[id]||0)+'</h2><div class="growth-skill-grid">'+GD.skills.filter(s=>s.ability===id).map(s=>'<article class="growth-skill '+(growthSkillUnlocked(s)?'':'growth-locked')+'"><small>必要な力 '+s.score+'</small><h3>'+s.name+'</h3><p>'+s.hint+'</p><button data-act="growthSkill" data-val="'+s.id+'" '+(!growthSkillUnlocked(s)?'disabled':'')+'>'+(!growthSkillUnlocked(s)?'未解放':'特技を使う')+'</button></article>').join('')+'</div></section>').join('')}
function growthTeamsPage(){const g=growthState(),n=GD.teams.filter(t=>g.teamDates[t.id]).length,rank=growthTeamRank();return '<section class="panel growth-panel growth-team-head"><div class="growth-pair">'+growthHero('minami')+growthHero('yama')+'</div><div><h2>チームランク '+rank+' / 10</h2><h3>'+GD.teams[rank-1].name+'</h3><p>みなみちゃん「どうしてだろう？ もっと調べてみよう！」</p><p>やまちゃん「まずはやってみよう！ 一緒に考えよう！」</p>'+bar(n,10)+'<p>協力ミッション '+n+' / 10 達成。二人でいろいろな学びをつなごう。</p></div></section><div class="growth-team-grid">'+GD.teams.map(t=>{const [a,x,b,y]=t.goals;return '<article class="panel growth-panel"><h3>'+t.name+' '+(g.teamDates[t.id]?'✓ 達成':'')+'</h3><p>'+t.desc+'</p><div class="growth-goal"><span>'+GD.names[a]+'</span><b>'+Math.min(g.metrics[a]||0,x)+' / '+x+'</b>'+bar(g.metrics[a]||0,x)+'</div><div class="growth-goal"><span>'+GD.names[b]+'</span><b>'+Math.min(g.metrics[b]||0,y)+' / '+y+'</b>'+bar(g.metrics[b]||0,y)+'</div>'+growthButton(t.route,g.teamDates[t.id]?'もう一度学ぶ':'ミッションへ')+'</article>'}).join('')+'</div>'}
function growthArt(m){return '<div class="growth-memory-art growth-scene-'+m.index+'" role="img" aria-label="'+esc(m.name)+'の場面イラスト"><div class="growth-memory-sticker" aria-hidden="true"></div></div>'}
function growthAlbumPage(){const g=growthState(),m=GD.memories.find(m=>m.id===growthMemory);return '<section class="panel growth-panel"><h2>冒険の思い出　'+GD.memories.filter(growthMemoryDone).length+' / 30</h2><p>日本全国を学んだ記念をアルバムに残そう。達成するとオリジナルの場面イラストが開くよ。</p><small>イラストは冒険のイメージで、正確な地図や統計資料ではありません。</small></section>'+(m&&growthMemoryDone(m)?'<section class="panel growth-feature"><button class="secondary" data-act="growthMemory" data-val="none">一覧へ</button>'+growthArt(m)+'<h2>'+m.name+'</h2><p>'+GD.names[m.key]+' '+m.goal+' 達成！　記録日 '+esc(g.memoryDates[m.id])+'</p></section>':'')+'<div class="growth-album">'+GD.memories.map(m=>{const got=growthMemoryDone(m);return '<button class="growth-memory '+(got?'':'growth-locked')+'" data-act="growthMemory" data-val="'+m.id+'" '+(!got?'disabled':'')+'>'+(got?growthArt(m):'<span class="growth-memory-lock" aria-hidden="true">?</span>')+'<strong>'+m.name+'</strong><small>'+GD.names[m.key]+' '+Math.min(g.metrics[m.key]||0,m.goal)+' / '+m.goal+'</small></button>'}).join('')+'</div>'}
function growthHistoryPage(){const g=growthState(),h=g.history.slice(-30),max=Math.max(1,...h.map(x=>x.xp));return '<section class="panel growth-panel"><h2>経験値の成長</h2><p>最近30回の成長記録（同じ日は最新値）。以前の成果は更新時にまとめて引き継ぎ、過去の推移は作らないよ。</p><div class="growth-history-chart" role="img" aria-label="経験値の変化">'+h.map(x=>'<div title="'+esc(x.day)+' '+fmt(x.xp)+' EXP"><i style="height:'+Math.max(2,x.xp/max*100)+'%"></i></div>').join('')+'</div><p class="growth-chart-caption"><span>'+esc(h[0]?.day||'')+'</span><strong>'+fmt(g.xp)+' EXP</strong><span>'+esc(h.at(-1)?.day||'')+'</span></p></section><section class="panel growth-panel"><h2>6つの力の成長</h2>'+growthAbilityRows()+'<div class="growth-trend-grid">'+GD.abilities.map(([id,name,desc,route,color])=>'<div class="growth-trend"><strong>'+name+'</strong><div class="growth-trend-bars" role="img" aria-label="'+name+'の推移">'+h.map(x=>'<div><i title="'+esc(x.day)+' '+(x.scores[id]||0)+'" style="height:'+Math.max(2,x.scores[id]||0)+'%;background:'+color+'"></i></div>').join('')+'</div><span>'+(h[0]?.scores?.[id]||0)+' → '+(g.scores[id]||0)+'</span></div>').join('')+'</div><div class="growth-history-table"><table><thead><tr><th>日付</th><th>Lv.</th><th>EXP</th>'+GD.abilities.map(a=>'<th>'+a[1]+'</th>').join('')+'</tr></thead><tbody>'+h.slice().reverse().map(x=>'<tr><td>'+esc(x.day)+'</td><td>'+x.level+'</td><td>'+fmt(x.xp)+'</td>'+GD.abilities.map(a=>'<td>'+(x.scores[a[0]]||0)+'</td>').join('')+'</tr>').join('')+'</tbody></table></div></section>'}
const growthTabs=[['overview','冒険者'],['abilities','6つの力'],['gear','道具'],['skills','特技'],['team','チーム'],['album','思い出'],['history','成長記録']];
function growthPage(){return pageHeader('冒険者育成システム','みなみちゃん・やまちゃんと、学ぶたびに成長しよう！')+'<div class="growth-tabs" role="group" aria-label="育成メニュー">'+growthTabs.map(([id,label])=>'<button data-act="growthTab" data-val="'+id+'" aria-pressed="'+(growthTab===id)+'">'+label+'</button>').join('')+'</div>'+({overview:growthOverview,abilities:()=>'<section class="panel growth-panel"><h2>学びの6つの力</h2>'+growthAbilityRows()+'<p>ゲーム内の学習チャレンジ指標です。成績ではありません。</p></section>',gear:growthEquipmentPage,skills:growthSkillsPage,team:growthTeamsPage,album:growthAlbumPage,history:growthHistoryPage}[growthTab]||growthOverview)()}

// Ver.1.19: additive private, per-player base development. No changes to classroom gate.
const BD=BASE_DATA;
const baseFacilities=Object.fromEntries(BD.facilities.map(f=>[f.id,f]));
const baseItems=Object.fromEntries([...BD.souvenirs,...BD.decor].map(i=>[i.id,i]));
const baseMissions=BD.facilities.flatMap(f=>f.missions);
const baseMissionMap=Object.fromEntries(baseMissions.map(m=>[m.id,m]));
const basePoolDefinitions={adventure:ADVENTURE.newQuestions,rail:RAIL_DATA.questions,lab:LAB_DATA.questions,story:STORY_DATA.questions,industry:INDUSTRY_DATA.questions,disaster:DISASTER_TOWN.questions,mixed:QUESTIONS};
function basePool(name){return name.startsWith('unit:')?QUESTIONS.filter(q=>q.unit===name.slice(5)):basePoolDefinitions[name]||[]}
function baseHash(s){let n=2166136261;for(const c of s)n=Math.imul(n^c.charCodeAt(0),16777619);return n>>>0}
function basePick(pool,seed,n){return [...pool].sort((a,b)=>baseHash(seed+':'+a.id)-baseHash(seed+':'+b.id)||a.id.localeCompare(b.id)).slice(0,n).map(q=>q.id)}
const baseMissionIds=Object.fromEntries(baseMissions.map(m=>[m.id,basePick(basePool(m.pool),m.id,m.count)]));
let baseTab='map',baseSelected='hq',baseChoice=null,baseSlot=null,baseFilter='all',baseScene=0;
function baseState(){
 if(!state.tankenBase||typeof state.tankenBase!=='object'||Array.isArray(state.tankenBase))state.tankenBase={};
 const b=state.tankenBase;
 for(const key of ['levels','gifts','decor','placements','resident','daily'])if(!b[key]||typeof b[key]!=='object'||Array.isArray(b[key]))b[key]={};
 if(!Number.isInteger(b.rank)||b.rank<1||b.rank>10)b.rank=1;
 if(!Number.isInteger(b.dailyTotal)||b.dailyTotal<0)b.dailyTotal=0;
 if(!Array.isArray(b.log))b.log=[];
 return b;
}
function baseMetric(f){const m=growthState().metrics;if(f.key==='ranked')return rankNumber(2,ownedEntries());if(f.key==='review')return (m.recovered||0)+(m.spaced||0);return Number(m[f.key])||0}
function baseFacilityLevel(f){return Math.max(0,Math.min(5,Number(baseState().levels[f.id])||0))}
function baseTotal(){return BD.facilities.reduce((sum,f)=>sum+baseFacilityLevel(f),0)}
function baseRank(){return baseState().rank}
function baseOwned(id){const b=baseState();return Object.hasOwn(baseItems,id)&&(id.startsWith('gift-')?Boolean(b.gifts[id]):Boolean(b.decor[id]))}
function baseLog(label){const b=baseState();b.log.unshift({day:japanDay(),label});b.log=b.log.slice(0,80)}
function baseQuestRecord(id){const b=baseState();if(!b.resident[id]||typeof b.resident[id]!=='object'||Array.isArray(b.resident[id]))b.resident[id]={right:[]};const r=b.resident[id];if(!Array.isArray(r.right))r.right=[];return r}
function baseMissionDone(m){return Boolean(baseQuestRecord(m.id).done)}
function baseMissionOpen(m){return baseFacilityLevel(baseFacilities[m.facility])>=m.need}
function baseDailyEnsure(){
 const b=baseState(),day=japanDay();if(b.daily[day]&&Array.isArray(b.daily[day].items))return b.daily[day];
 const pool=studyPool(),used=new Set(),take=(arr,n,key)=>{const ids=basePick(arr.filter(q=>!used.has(q.id)),day+key,n);ids.forEach(id=>used.add(id));return ids};
 const weak=pool.filter(q=>state.q[q.id]?.last===false),due=pool.filter(q=>state.q[q.id]?.last===true&&LAB_REVIEW.due(state,q.id));
 const rev=take(weak,5,'weak');rev.push(...take(due,5-rev.length,'due'));rev.push(...take(QUESTIONS.filter(q=>state.q[q.id]?.correct>0),5-rev.length,'known'));rev.push(...take(QUESTIONS,5-rev.length,'extra'));
 const available=ADVENTURE.rows.filter(p=>advStatus(p.id)>0&&advStatus(p.id)<3);
 const target=available.sort((a,b)=>baseHash(day+':pref:'+a.id)-baseHash(day+':pref:'+b.id))[0];
 const geo=target?{id:'region',kind:'pref',pref:target.id,title:'新しい地域を発見しよう',desc:target.name+'のたんけんをクリアする',right:[],ids:[],done:false}:{id:'region',kind:'quiz',title:'地域の知識を確かめよう',desc:'地理の問題を3問正解する',ids:take(QUESTIONS.filter(q=>['pref','land'].includes(q.unit)),3,'geo'),right:[],done:false};
 const materials=take(LAB_DATA.questions,3,'lab');
 const items=[{id:'review',kind:'quiz',title:weak.length?'苦手を克服しよう':'知識を学び直そう',desc:'復習の問題を5問正解する',ids:rev,right:[],done:false},geo,{id:'materials',kind:'quiz',title:'研究所を発展させよう',desc:'資料読み取り問題を3問正解する',ids:materials,right:[],done:false}];
 b.daily[day]={items}; // past dates retained, bounded detailed history (completed total stays)
 Object.keys(b.daily).sort().slice(0,-120).forEach(k=>delete b.daily[k]);
 return b.daily[day];
}
function baseDailyFinish(t){if(t.done)return;t.done=true;t.doneAt=japanDay();baseState().dailyTotal++;baseLog('学習ミッション達成：'+t.title)}
function baseSync(){
 const b=baseState();for(const f of BD.facilities){
  const n=f.goals.filter(goal=>baseMetric(f)>=goal).length,old=baseFacilityLevel(f);
  if(n>old){b.levels[f.id]=n;baseLog(f.name+' Lv.'+n+' に発展！')}
 }
 const oldRank=b.rank,newRank=Math.max(1,BD.thresholds.filter(x=>baseTotal()>=x).length);b.rank=Math.max(oldRank,newRank);
 if(b.rank>oldRank)baseLog('基地ランク '+b.rank+'：'+BD.ranks[b.rank-1]);
 for(const gift of BD.souvenirs)if(advStatus(gift.pref)>=3&&!b.gifts[gift.id]){b.gifts[gift.id]=japanDay();baseLog(ADVENTURE.byId[gift.pref].name+'のおみやげを獲得')}
 for(const d of BD.decor)if(d.rank<=b.rank&&!b.decor[d.id])b.decor[d.id]=japanDay();
 const seen=new Set();for(const [slot,id] of Object.entries(b.placements)){
  if(!/^([0-9]|[12][0-9]|3[0-5])$/.test(slot)||!baseOwned(id)||seen.has(id))delete b.placements[slot];else seen.add(id);
 }
 const today=baseDailyEnsure();
 for(const t of today.items)if(t.kind==='pref'&&advStatus(t.pref)>=3)baseDailyFinish(t);
}
function baseOnAnswer(q,ok){
 if(!ok)return;
 const m=baseMissionMap[session?.baseMission];if(m&&baseMissionOpen(m)&&baseMissionIds[m.id].includes(q.id)){
  const rec=baseQuestRecord(m.id);if(!rec.right.includes(q.id))rec.right.push(q.id);
  if(!rec.done&&baseMissionIds[m.id].every(id=>rec.right.includes(id))){rec.done=japanDay();baseLog('住民の依頼達成：'+m.title)}
 }
 for(const t of baseDailyEnsure().items){if(t.kind!=='quiz'||t.done||!t.ids.includes(q.id))continue;
  if(!t.right.includes(q.id))t.right.push(q.id);
  if(t.ids.every(id=>t.right.includes(id)))baseDailyFinish(t);
 }
}
function baseStartMission(id){
 if(!school.canPlay())return;const m=baseMissionMap[id];if(!m||!baseMissionOpen(m))return;
 const r=baseQuestRecord(id),ids=baseMissionIds[id],left=ids.filter(q=>!r.right.includes(q));const qs=(left.length?left:ids).map(q=>questionMap[q]).filter(Boolean);
 if(!qs.length)return;begin(qs,baseFacilities[m.facility].person+'の依頼：'+m.title,qs.length);session.baseMission=id;render();
}
function baseStartDaily(id){
 if(!school.canPlay())return;const t=baseDailyEnsure().items.find(x=>x.id===id);if(!t)return;
 if(t.kind==='pref'){if(ADVENTURE.byId[t.pref])advVisit(t.pref);return}
 const left=t.ids.filter(q=>!t.right.includes(q)),qs=(left.length?left:t.ids).map(q=>questionMap[q]).filter(Boolean);if(!qs.length)return;
 begin(qs,t.title,qs.length);session.baseDaily=id;render();
}
function basePlace(slot){const b=baseState();if(!Number.isInteger(slot)||slot<0||slot>=36)return;
 if(baseChoice&&baseOwned(baseChoice)){for(const [k,id] of Object.entries(b.placements))if(id===baseChoice)delete b.placements[k];b.placements[slot]=baseChoice;baseChoice=null;baseSlot=slot;save();render();return}
 baseSlot=slot;render();
}
function baseMove(){const id=baseState().placements[baseSlot];if(!id||!baseOwned(id))return;baseChoice=id;render()}
function baseRemove(){const b=baseState();if(baseSlot===null)return;delete b.placements[baseSlot];baseChoice=null;baseSlot=null;save();render()}
function baseArt(cls,idx,label){return '<span class="base-art '+cls+'-'+idx+'" role="img" aria-label="'+esc(label)+'"></span>'}
function baseFacilityArt(f,l){return l?baseArt('base-fac',f.index*5+l-1,f.name+' レベル'+l):'<span class="base-empty-plot" aria-label="未建設の空き地"><span>＋</span><small>建設予定地</small></span>'}
function baseItemArt(item){return baseArt(item.id.startsWith('gift-')?'base-gift':'base-decor',item.index,item.name)}
function baseProgress(f){const l=baseFacilityLevel(f),n=baseMetric(f),goal=f.goals[Math.min(l,4)];return l>=5?'<p class="base-done">最高レベル達成！</p>':'<p>'+f.measure+' '+Math.min(n,goal)+' / '+goal+bar(n,goal)+'</p>'}
function baseHomeCard(){const b=baseState();return '<button class="base-home" data-act="nav" data-val="base"><span class="base-home-land">'+baseFacilityArt(BD.facilities[0],baseFacilityLevel(BD.facilities[0]))+'</span><span><small>たんけん基地発展システム</small><strong>ランク '+baseRank()+'　'+BD.ranks[baseRank()-1]+'</strong><span>施設 '+BD.facilities.filter(f=>baseFacilityLevel(f)>0).length+'/12・発展 '+baseTotal()+'/60・おみやげ '+Object.keys(b.gifts).length+'/47</span>'+bar(baseTotal(),60)+'</span><b>›</b></button>'}
const baseTabs=[['map','基地マップ'],['residents','住民と依頼'],['garden','自由装飾'],['daily','学習ミッション'],['talk','二人の生活'],['log','発展のきろく']];
function baseRoute(route,label){return '<button class="secondary base-route" data-act="nav" data-val="'+route+'">'+esc(label)+'</button>'}
function baseMapPage(){
 const b=baseState(),f=baseFacilities[baseSelected]||BD.facilities[0],l=baseFacilityLevel(f),next=BD.thresholds[baseRank()]||60;
 return '<section class="base-banner"><div><span>基地ランク '+baseRank()+' / 10</span><h2>'+BD.ranks[baseRank()-1]+'</h2><p>今までの学びが、基地のかたちになるよ。</p>'+bar(baseTotal(),60)+'<strong>発展 '+baseTotal()+' / 60段階</strong><p>'+(baseRank()<10?'次のランクまで '+Math.max(0,next-baseTotal())+' 段階':'すべての施設が発展したよ！')+'</p></div><div class="base-banner-cast">'+worldSprite(worldHero(),96)+worldSprite(worldMate(),96)+'</div></section>'+
 '<div class="base-map"><div class="base-map-title"><h2>たんけん基地</h2><small>施設をタッチして学びに行こう</small></div><div class="base-map-grid">'+BD.facilities.map(f=>'<button class="base-building '+(baseSelected===f.id?'selected':'')+'" data-act="baseFacility" data-val="'+f.id+'" aria-pressed="'+(baseSelected===f.id)+'">'+baseFacilityArt(f,baseFacilityLevel(f))+'<strong>'+f.name+'</strong><small>'+(baseFacilityLevel(f)?'Lv.'+baseFacilityLevel(f)+' / 5':'未建設')+'</small></button>').join('')+'</div></div>'+
 '<section class="panel base-detail"><div class="base-detail-art">'+baseFacilityArt(f,l)+'</div><div><h2>'+f.name+'</h2><p>'+(l?'Lv.'+l+' / 5':'まだ建設されていないよ。')+'</p>'+baseProgress(f)+'<p>'+f.talk+'</p><div class="base-detail-actions">'+baseRoute(f.route,'学習に行く')+'<button class="secondary" data-act="baseResident" data-val="'+f.id+'">住民・依頼を見る</button></div></div></section>'+
 '<section class="panel base-panel"><h2>施設の発展のようす</h2><div class="base-stages">'+f.goals.map((n,i)=>'<div class="base-stage '+(l>=i+1?'':'base-locked')+'">'+baseFacilityArt(f,i+1)+'<strong>Lv.'+(i+1)+'</strong><small>'+f.measure+' '+n+(l>=i+1?' ✓':'')+'</small></div>').join('')+'</div><p class="muted">発展した施設は、まちがえたり休んだりしても元に戻らないよ。</p></section>';
}
function baseResidentPage(){
 const f=baseFacilities[baseSelected]||BD.facilities[0],l=baseFacilityLevel(f);
 return '<section class="panel base-panel"><h2>基地の住民　'+BD.facilities.filter(f=>baseFacilityLevel(f)>0).length+' / 12</h2><p>住民は施設が建つとやってくるよ。みんな架空の人物だよ。</p><div class="base-resident-grid">'+BD.facilities.map(f=>'<button class="base-person '+(baseFacilityLevel(f)?'':'base-locked')+'" data-act="baseResident" data-val="'+f.id+'" aria-pressed="'+(baseSelected===f.id)+'">'+(baseFacilityLevel(f)?baseArt('base-person-art',f.art,f.role):'<span class="base-person-empty">？</span>')+'<strong>'+f.role+'</strong><small>'+(baseFacilityLevel(f)?f.person:'施設の建設まち')+'</small></button>').join('')+'</div></section>'+
 '<section class="panel base-panel"><div class="base-resident-detail">'+(l?baseArt('base-person-art',f.art,f.role):'<span class="base-person-empty">？</span>')+'<div><h2>'+f.role+' '+f.person+'</h2><p>'+ (l?f.talk:'先に'+f.name+'を建設しよう。')+'</p>'+baseRoute(f.route,'学習に行く')+'</div></div><h2>住民の依頼　'+baseMissions.filter(baseMissionDone).length+' / 36</h2><p>指定の問題に正解して達成。途中でやめても正解した問題は記録されるよ。</p><div class="base-missions">'+f.missions.map(m=>{const r=baseQuestRecord(m.id),open=baseMissionOpen(m);return '<article><h3>'+m.title+'</h3><small>施設 Lv.'+m.need+' で解放</small><p>指定の'+m.count+'問　'+r.right.filter(q=>baseMissionIds[m.id].includes(q)).length+' / '+m.count+'</p>'+bar(r.right.length,m.count)+'<button data-act="baseMission" data-val="'+m.id+'" '+(open?'':'disabled')+'>'+(r.done?'✓ 達成・もう一度':open?'チャレンジ':'未解放')+'</button></article>'}).join('')+'</div></section>';
}
function baseGardenPage(){
 const b=baseState(),owned=[...BD.souvenirs,...BD.decor].filter(i=>baseOwned(i.id)),shown=[...(baseFilter==='decor'?[]:BD.souvenirs),...(baseFilter==='gift'?[]:BD.decor)];
 return '<section class="panel base-panel"><h2>自分だけの庭</h2><p>下のアイテムを選んでから、庭のマスをタッチ。置いてある物を選ぶと移動や片づけができるよ。物はなくならないよ。</p><div class="base-garden-tools"><strong>'+(baseChoice?'配置する：'+esc(baseItems[baseChoice]?.name||''):baseSlot!==null&&b.placements[baseSlot]?'選んだ物：'+esc(baseItems[b.placements[baseSlot]].name):'アイテムをえらぼう')+'</strong><button class="secondary" data-act="baseCancel">選択を解除</button><button class="secondary" data-act="baseMove" '+(baseSlot!==null&&b.placements[baseSlot]?'':'disabled')+'>移動</button><button class="secondary" data-act="baseRemove" '+(baseSlot!==null&&b.placements[baseSlot]?'':'disabled')+'>片づけ</button></div><div class="base-garden" aria-label="自由装飾エリア">'+Array.from({length:36},(_,i)=>{const d=baseItems[b.placements[i]];return '<button class="base-garden-tile '+(baseSlot===i?'selected':'')+'" data-act="basePlace" data-val="'+i+'" aria-label="庭 '+(i+1)+'番 '+(d?esc(d.name):'空き')+'">'+(d?baseItemArt(d):'<span aria-hidden="true">＋</span>')+'</button>'}).join('')+'</div><p class="muted">配置 '+Object.keys(b.placements).length+' / 36　置き場所は自由に変えられるよ。</p></section>'+
 '<section class="panel base-panel"><h2>アイテムコレクション</h2><p>47県のおみやげ '+BD.souvenirs.filter(x=>baseOwned(x.id)).length+' / 47　装飾 '+BD.decor.filter(x=>baseOwned(x.id)).length+' / 60</p><p class="muted">おみやげは各県をクリアすると手に入る、地域をイメージした架空の記念品です。装飾は基地ランクに合わせて解放。</p><div class="base-tabs" role="group" aria-label="アイテムの種類">'+[['all','すべて'],['gift','おみやげ'],['decor','装飾']].map(([id,n])=>'<button data-act="baseFilter" data-val="'+id+'" aria-pressed="'+(baseFilter===id)+'">'+n+'</button>').join('')+'</div><div class="base-items">'+shown.map(i=>{const has=baseOwned(i.id),placed=Object.values(b.placements).includes(i.id);return '<button class="base-item '+(has?'':'base-locked')+'" data-act="baseChoose" data-val="'+i.id+'" '+(has?'':'disabled')+' aria-pressed="'+(baseChoice===i.id)+'">'+(has?baseItemArt(i):'<span class="base-item-empty">？</span>')+'<strong>'+esc(i.name)+'</strong><small>'+(i.pref?ADVENTURE.byId[i.pref].name:'基地ランク '+i.rank)+(placed?'・配置中':has?'・所持':'・未解放')+'</small></button>'}).join('')+'</div></section>';
}
function baseDailyPage(){const d=baseDailyEnsure(),b=baseState();return '<section class="panel base-panel"><h2>きょうの冒険ミッション</h2><p>'+japanDay()+'　達成 '+d.items.filter(t=>t.done).length+' / 3　通算 '+b.dailyTotal+' 件</p><p>今日のおすすめを選ぼう。休んでも、達成した記録やアイテムを失うことはないよ。</p><div class="base-missions">'+d.items.map(t=>'<article><h3>'+t.title+'</h3><p>'+t.desc+'</p>'+bar(t.kind==='pref'?(t.done?1:0):t.right.length,t.kind==='pref'?1:t.ids.length)+'<button data-act="baseDaily" data-val="'+t.id+'">'+(t.done?'✓ 達成・もう一度':'チャレンジ')+'</button></article>').join('')+'</div></section>'}
function baseExpr(who,n){return '<span class="base-expression base-expr-'+who+'-'+n+'" role="img" aria-label="'+worldName(who)+'の表情"></span>'}
function baseTalkPage(){const [title,m,y,mi,yi]=BD.scenes[baseScene],f=baseFacilities[['hq','library','museum','quest','rail','hq','geo','workshop','lab','library','lab','geo','industry','disaster','lab','park','quest','park','disaster','park','quest','disaster','story','hq'][baseScene]];return '<section class="panel base-panel"><h2>みなみちゃん・やまちゃんの生活</h2><p>学びや冒険の場面を選んでみよう。</p><div class="base-scene-tabs">'+BD.scenes.map(([s],i)=>'<button data-act="baseScene" data-val="'+i+'" aria-pressed="'+(i===baseScene)+'">'+esc(s)+'</button>').join('')+'</div><div class="base-detail panel"><div class="base-detail-art">'+baseFacilityArt(f,Math.max(1,baseFacilityLevel(f)))+'</div><div><strong>'+f.name+'での場面イメージ</strong><div style="display:flex;align-items:center;gap:4px">'+worldSprite('minami',96)+worldSprite('yama',96)+'</div>'+baseRoute(f.route,'この学びに行く')+'</div></div><div class="base-talk"><h3>'+title+'</h3><div>'+baseExpr('minami',mi)+'<p><strong>みなみちゃん</strong><br>'+m+'</p></div><div>'+baseExpr('yama',yi)+'<p><strong>やまちゃん</strong><br>'+y+'</p></div></div><div class="base-tabs"><button data-act="baseScene" data-val="'+((baseScene+BD.scenes.length-1)%BD.scenes.length)+'">前の会話</button><button data-act="baseScene" data-val="'+((baseScene+1)%BD.scenes.length)+'">次の会話</button></div></section>'}
function baseHistoryPage(){const b=baseState();return '<section class="panel base-panel"><h2>発展のきろく</h2><div class="base-summary"><div><strong>'+baseRank()+'/10</strong>基地ランク</div><div><strong>'+baseTotal()+'/60</strong>施設の発展</div><div><strong>'+baseMissions.filter(baseMissionDone).length+'/36</strong>住民の依頼</div><div><strong>'+Object.keys(b.gifts).length+'/47</strong>おみやげ</div><div><strong>'+Object.keys(b.decor).length+'/60</strong>装飾</div><div><strong>'+b.dailyTotal+'</strong>学習ミッション</div></div><h3>最近の発見</h3><ul class="base-log">'+b.log.map(x=>'<li><small>'+esc(x.day)+'</small><span>'+esc(x.label)+'</span></li>').join('')+'</ul></section>'}
function basePage(){return pageHeader('日本全国・たんけん基地','学んだ知恵で、みなみちゃん・やまちゃんと自分だけの基地を発展させよう！')+'<div class="base-tabs" role="group" aria-label="たんけん基地メニュー">'+baseTabs.map(([id,n])=>'<button data-act="baseTab" data-val="'+id+'" aria-pressed="'+(baseTab===id)+'">'+n+'</button>').join('')+'</div>'+({map:baseMapPage,residents:baseResidentPage,garden:baseGardenPage,daily:baseDailyPage,talk:baseTalkPage,log:baseHistoryPage}[baseTab]||baseMapPage)()}

// Ver.1.20 regional inquiry. Separate namespace, no personal data sent externally.
const RG=REGION_DATA;
const rgTabs=[['quests','地域の依頼'],['review','きょうの復習'],['notebook','探究ノート'],['cert','認定証']];
const rgReasons=['地域の活気','住民の満足','産業の工夫','環境への配慮','使える資源・時間','聞き取りや資料の根拠'];
let rgTab='quests',rgRegion='全国',rgPref=0,rgCategory='all',rgSelected=null,rgListPage=0;
function rgState(){if(!state.regionalInquiry||typeof state.regionalInquiry!=='object'||Array.isArray(state.regionalInquiry))state.regionalInquiry={};const s=state.regionalInquiry;if(!s.records||typeof s.records!=='object'||Array.isArray(s.records))s.records={};return s}
function rgRec(id,create=false){const a=rgState().records;if(!a[id]||typeof a[id]!=='object'||Array.isArray(a[id])){if(!create)return {};a[id]={}}return a[id]}
function rgDone(m){return rgRec(m.id).completed===true}
function rgCount(pref=0,cat='all',region='全国'){return RG.missions.filter(m=>(!pref||m.pref===pref)&&(cat==='all'||m.category===cat)&&(region==='全国'||ADVENTURE.byId[m.pref].region===region)&&rgDone(m)).length}
function rgStatus(m){const r=rgRec(m.id);return rgDone(m)?'✓ 解決済み':r.readingOK?'計画の途中':r.readChoice!==undefined?'調査の途中':'新しい依頼'}
function rgDue(){return RG.missions.filter(m=>LAB_REVIEW.due(state,m.question.id)).sort((a,b)=>(state.q[a.question.id]?.last===false?0:1)-(state.q[b.question.id]?.last===false?0:1)||(LAB_REVIEW.get(state,a.question.id)?.due||0)-(LAB_REVIEW.get(state,b.question.id)?.due||0))}
function rgRecommend(){const day=japanDay(),due=rgDue(),pending=RG.missions.filter(m=>!rgDone(m)&&rgRec(m.id).readingOK),others=RG.missions.filter(m=>!rgDone(m)).sort((a,b)=>baseHash(day+a.id)-baseHash(day+b.id));return [...new Map([...due,...pending,...others,...RG.missions].map(m=>[m.id,m])).values()].slice(0,3)}
function rgArt(i,alt){return '<span class="rg-pose rg-pose-'+i+'" role="img" aria-label="'+esc(alt)+'"></span>'}
function rgTown(l){return '<span class="rg-town rg-town-'+l+'" role="img" aria-label="架空の町の発展段階 '+l+'"></span>'}
function rgBtn(act,val,label,cls='secondary'){return '<button class="'+cls+'" data-act="'+act+'"'+(val===null?'':' data-val="'+esc(val)+'"')+'>'+esc(label)+'</button>'}
function rgHomeCard(){return '<button class="rg-home" data-act="rgHome"><span class="rg-home-image">'+rgArt(0,'二人で地図を調べる')+'</span><span><strong>日本全国・地域課題解決クエスト</strong><small>資料を読み、地域の未来を考えよう！</small><b>'+rgCount()+' / 235件 解決 · 復習 '+rgDue().length+'件</b></span><span aria-hidden="true">›</span></button>'}
function rgHome(pref=0){if(view==='quiz')return;rgPref=ADVENTURE.byId[pref]?pref:0;rgRegion=rgPref?ADVENTURE.byId[rgPref].region:'全国';rgCategory='all';rgTab='quests';rgListPage=0;go('region')}
function rgOpen(id){if(view==='quiz'||!Object.hasOwn(RG.byId,id))return;rgSelected=id;rgRec(id,true);save();go('regionCase')}
function rgTownPanel(p){const n=rgCount(p.id),scenes=[['最初の相談','地域の人たちと、どんな工夫が必要か話し合うことから始めよう。'],['小さな発見','住民が「新しいことに気づけたよ」と喜んでくれた。次の課題にも挑戦しよう。'],['知恵がつながる','別の依頼で学んだことも生かそう。二人は地域の人の考えの違いを大切にした。'],['協力の輪','地域の人が集まり、資料と根拠を示して次の計画を相談したよ。'],['未来へ一歩','一人ひとりの意見が、よりよい地域を考える力になったね。'],['地域の探究マスター','すべての分野の課題を解決！ みなみちゃんとやまちゃんは、住民に学んだことを発表したよ。']];
 return '<section class="panel rg-town-panel">'+rgTown(n)+'<div><h2>'+p.name+'のたんけんモデル</h2><p>信頼度 '+(n*20)+' / 100　発展 '+n+' / 5</p>'+bar(n,5,'#27977c')+'<p class="rg-note">ゲーム内の架空の町・交流の記録。実際の地域の評価ではありません。全47県で共通の町のイラストを使用します。</p>'+scenes.slice(0,n+1).map(([title,story],i)=>'<details '+(i===n?'open':'')+'><summary>特別ストーリー：'+title+'</summary><p>'+p.name+'で'+(i?'「'+esc(RG.missions.filter(m=>m.pref===p.id&&rgDone(m)).sort((a,b)=>(rgRec(a.id).completedOrder||0)-(rgRec(b.id).completedOrder||0)).slice(0,i).map(m=>m.title).join('・'))+'」の探究を進めた。':'地域の人と出会った。')+story+'</p></details>').join('')+''+(n===5?'<strong class="rg-earned">🏅 '+p.name+' 地域探究マスター 認定</strong>':'')+'</div></section>'}
function rgCard(m){const c=RG.byCategory[m.category],p=ADVENTURE.byId[m.pref];return '<button class="rg-card '+(rgDone(m)?'rg-complete':'')+'" data-act="rgOpen" data-val="'+m.id+'"><small>'+p.name+' · '+c.icon+' '+c.name+'</small><strong>'+esc(m.title)+'</strong><span>'+esc(m.problem)+'</span><b>'+rgStatus(m)+'</b></button>'}
function rgQuestList(){const p=ADVENTURE.byId[rgPref],visible=RG.missions.filter(m=>(!rgPref||m.pref===rgPref)&&(rgRegion==='全国'||ADVENTURE.byId[m.pref].region===rgRegion)&&(rgCategory==='all'||m.category===rgCategory));rgListPage=Math.min(rgListPage,Math.max(0,Math.ceil(visible.length/20)-1));return '<section class="panel rg-panel"><h2>おすすめの依頼</h2><p>復習の時期が来た課題や、途中の依頼を優先するよ。</p><div class="rg-cards">'+rgRecommend().map(rgCard).join('')+'</div></section><section class="panel rg-panel"><h2>地域をえらぶ</h2><div class="rg-filter"><label>地方<select data-rg-filter="region">'+['全国',...ADVENTURE.regions].map(r=>'<option '+(r===rgRegion?'selected':'')+'>'+r+'</option>').join('')+'</select></label><label>都道府県<select data-rg-filter="pref"><option value="0">すべて</option>'+ADVENTURE.rows.filter(p=>rgRegion==='全国'||p.region===rgRegion).map(p=>'<option value="'+p.id+'" '+(p.id===rgPref?'selected':'')+'>'+p.name+' ('+rgCount(p.id)+'/5)</option>').join('')+'</select></label><label>分野<select data-rg-filter="category"><option value="all">すべて</option>'+RG.categories.map(c=>'<option value="'+c.id+'" '+(c.id===rgCategory?'selected':'')+'>'+c.name+'</option>').join('')+'</select></label></div><div class="rg-pref-grid">'+ADVENTURE.rows.filter(p=>rgRegion==='全国'||p.region===rgRegion).map(p=>'<button data-act="rgPref" data-val="'+p.id+'" aria-pressed="'+(p.id===rgPref)+'"><strong>'+p.name+'</strong><small>'+rgCount(p.id)+'/5</small></button>').join('')+'</div></section>'+(p?rgTownPanel(p):'')+'<section class="panel rg-panel"><h2>'+ (p?p.name:'地域の依頼')+' '+visible.filter(rgDone).length+' / '+visible.length+'</h2><div class="rg-cards">'+visible.slice(rgListPage*20,(rgListPage+1)*20).map(rgCard).join('')+'</div><div class="rg-tabs"><button data-act="rgListPage" data-val="-1" '+(rgListPage===0?'disabled':'')+'>前のページ</button><span>'+(rgListPage+1)+' / '+Math.max(1,Math.ceil(visible.length/20))+'</span><button data-act="rgListPage" data-val="1" '+((rgListPage+1)*20>=visible.length?'disabled':'')+'>次のページ</button></div></section>'}
function rgReviewPage(){const due=rgDue(),seen=RG.missions.filter(m=>state.q[m.question.id]);return '<section class="panel rg-panel"><h2>忘れるころに思い出そう</h2><p>正答のあと、1・3・7・14・30日を目安に復習するよ。休んでも記録はなくならないよ。</p><p>復習予定 '+due.length+'件　学習した資料 '+seen.length+' / 235</p>'+(due.length?'<button class="primary" data-act="rgReview">今日の資料クイズ（最大10問）</button><div class="rg-cards">'+due.slice(0,20).map(rgCard).join('')+'</div>':'<p>今日は復習予定がないよ。好きな地域の依頼を選ぼう。</p>')+'</section>'}
function rgNotebook(){const rs=RG.missions.filter(m=>rgDone(m)||rgRec(m.id).note||rgRec(m.id).readingOK);return '<section class="panel rg-panel"><h2>わたしの探究ノート</h2><p>学んだこと、選んだ計画と根拠をいつでも振り返れるよ。記録はこの端末の自分のプロフィールに保存されます。</p>'+(rs.length?rs.map(m=>{const r=rgRec(m.id),plan=m.plans[r.finalPlan??r.plan];return '<article class="rg-note-entry"><h3>'+ADVENTURE.byId[m.pref].name+' · '+esc(m.title)+'</h3><p>'+rgStatus(m)+(r.completedAt?' · '+esc(r.completedAt):'')+'</p>'+(plan?'<p>計画：'+esc(plan.name)+'</p>':'')+(rgReasons[r.finalReason??r.reason]?'<p>大切にしたこと：'+rgReasons[r.finalReason??r.reason]+'</p>':'')+(r.note?'<p class="rg-written">'+esc(r.note)+'</p>':'<p class="muted">メモはまだないよ。</p>')+rgBtn('rgOpen',m.id,'依頼・ノートを開く')+'</article>'}).join(''):'<p>最初の依頼にチャレンジして、発見を書き残そう！</p>')+'</section>'}
function rgCertPage(){const blocks=[['都道府県別',ADVENTURE.rows.map(p=>[p.name,rgCount(p.id),5])],['地方別',ADVENTURE.regions.map(x=>[x,rgCount(0,'all',x),ADVENTURE.rows.filter(p=>p.region===x).length*5])],['分野別',RG.categories.map(c=>[c.name,rgCount(0,c.id),47])],['全国',[['全国地域探究マスター',rgCount(),235]]]];return '<section class="panel rg-panel"><h2>地域探究マスター認定証</h2><p>すべての依頼を解決した地域や分野の認定証を獲得できるよ。ランキングではなく、自分の探究の記録だよ。</p>'+blocks.map(([title,items])=>'<h3>'+title+'</h3><div class="rg-cert-grid">'+items.map(([name,n,max])=>'<article class="rg-certificate '+(n===max?'rg-earned':'')+'"><span aria-hidden="true">'+(n===max?'🏅':'◇')+'</span><strong>'+esc(name)+'</strong><small>'+(n===max?'地域探究マスター認定！':n+' / '+max+'　未認定')+'</small>'+bar(n,max)+'</article>').join('')+'</div>').join('')+'</section>'}
function rgPage(){return pageHeader('日本全国・地域課題解決クエスト','資料を読み、考えを伝え、地域の未来をつくろう！')+'<section class="rg-banner">'+rgArt(0,'地図を調査する二人')+'<div><h2>全国235の課題</h2><p>解決 '+rgCount()+' / 235　認定県 '+ADVENTURE.rows.filter(p=>rgCount(p.id)===5).length+' / 47</p>'+bar(rgCount(),235)+'<p>資料 → 読み取り → 計画 → 発表の順に進もう。</p></div></section><div class="rg-tabs" role="group" aria-label="地域課題メニュー">'+rgTabs.map(([id,title])=>'<button data-act="rgTab" data-val="'+id+'" aria-pressed="'+(rgTab===id)+'">'+title+'</button>').join('')+'</div>'+({quests:rgQuestList,review:rgReviewPage,notebook:rgNotebook,cert:rgCertPage}[rgTab]||rgQuestList)()}
function rgPhoto(m){const data=labById[m.photo];if(!data?.photo)return '';const p=data.photo;return '<details class="rg-reference"><summary>参考写真（別の地域の場合もあるよ）</summary><p>写真の場所・撮影年を確かめ、課題と似た工夫を見つけよう。この写真は架空の相談の現場ではありません。</p><figure class="lab-photo"><a href="'+esc(p.page)+'" target="_blank" rel="noopener noreferrer"><img loading="lazy" referrerpolicy="no-referrer" src="'+esc(p.url)+'" alt="'+esc(p.caption)+'" data-original="'+esc(p.original)+'" onerror="if(!this.dataset.fallback){this.dataset.fallback=&quot;1&quot;;this.src=this.dataset.original}else{this.onerror=null;this.hidden=true}"></a><figcaption>'+esc(data.title)+' · '+esc(p.date)+'<br>撮影・提供：'+esc(p.author)+' / '+esc(p.license)+' <a href="'+esc(p.page)+'" target="_blank" rel="noopener noreferrer">原資料</a></figcaption></figure></details>'}
function rgCasePage(){const m=RG.byId[rgSelected];if(!m)return rgPage();const p=ADVENTURE.byId[m.pref],c=RG.byCategory[m.category],r=rgRec(m.id),q=m.question,done=rgDone(m),editing=r.editing===true||!done;
 const options=q.opts.slice(),rotation=(m.pref+RG.categories.indexOf(c))%options.length;const order=options.slice(rotation).concat(options.slice(0,rotation));const step=!r.readingOK?0:!editing?3:r.plan===undefined?1:2;
 const chosen=m.plans[r.plan],lastPlan=m.plans[r.finalPlan],info='<span class="rg-notice">架空の住民・新聞・数値・計画です。実在の地域の特色を題材にした学習シミュレーションで、実際の政策や統計ではありません。</span>';
 const read='<section class="panel rg-panel"><h2>1　資料を調べる</h2><div class="rg-news"><small>たんけん新聞・架空の記事</small><h3>'+esc(m.title)+'を考える会</h3><p>'+p.name+'では、'+esc(m.problem)+'というテーマについて、架空の住民たちが集まったよ。A案とB案を比べて、どんな工夫ができるか考えよう。</p></div><div class="rg-interviews"><article><strong>住民Aの声（架空）</strong><p>「A案の『'+esc(m.a)+'』を先に進めたいな。」</p></article><article><strong>住民Bの声（架空）</strong><p>「B案の『'+esc(m.b)+'』にも取り組めないかな。」</p></article></div><p class="rg-note"><b>地域の特色：</b>'+esc(p.geo)+'</p><p><a href="'+esc(c.source[1])+'" target="_blank" rel="noopener noreferrer">地域をもっと調べる：'+esc(c.source[0])+'</a> ／ <a href="https://maps.gsi.go.jp/" target="_blank" rel="noopener noreferrer">地理院地図・空中写真</a></p>'+rgPhoto(m)+material(q.material)+'<h3>'+esc(q.q)+'</h3><div class="rg-answers">'+order.map(v=>'<button data-act="rgAnswer" data-val="'+q.opts.indexOf(v)+'" '+(r.readingOK||r.readChoice!==undefined?'disabled':'')+' class="'+(r.readChoice===v?(v===q.correct?'rg-correct':'rg-wrong'):'')+'">'+esc(v)+'</button>').join('')+'</div>'+(r.readingOK?'<p class="rg-feedback rg-correct">✓ 資料の読み取り完了！ '+esc(q.ex)+'</p>'+rgBtn('rgOneReview',null,'この資料をもう一度復習'):r.readChoice!==undefined?'<p class="rg-feedback rg-wrong">もう一度資料を見て考えよう。'+esc(q.ex)+'</p>'+rgBtn('rgTryRead',null,'もう一度答える','primary'):'')+'</section>';
 const plans=r.readingOK?'<section class="panel rg-panel"><h2>2　計画を考える</h2><p>計画に正解は一つではないよ。4つの指標はゲーム用の仮想評価（10段階）。活動資源は5個。どの計画にもよさと課題があるよ。</p><div class="rg-plans">'+m.plans.map((plan,i)=>'<button data-act="rgPlan" data-val="'+i+'" aria-pressed="'+(r.plan===i)+'" '+(!editing?'disabled':'')+'><strong>'+['A案','B案','両方','調査から'][i]+'　'+esc(plan.name)+'</strong><small>必要な資源 '+plan.cost+' / 5</small>'+plan.vals.map((v,j)=>'<span class="rg-plan-mini">'+RG.metrics[j]+' '+v+'/10</span>').join('')+'</button>').join('')+'</div>'+(chosen?'<div class="rg-result-meter"><h3>選んだ計画：'+esc(chosen.name)+'</h3>'+chosen.vals.map((v,i)=>'<div><span>'+RG.metrics[i]+'</span>'+bar(v,10,['#d79242','#429b77','#558dc0','#48a4a0'][i])+'<b>'+v+'/10</b></div>').join('')+'<p>残り資源 '+(5-chosen.cost)+'/5　'+esc(chosen.feedback)+'</p></div>':'')+'</section>':'';
 const reflection=r.readingOK&&chosen?'<section class="panel rg-panel"><h2>3　根拠を伝える</h2><p>計画で特に大切にしたことは何かな？</p><div class="rg-reasons">'+rgReasons.map((reason,i)=>'<button data-act="rgReason" data-val="'+i+'" aria-pressed="'+(r.reason===i)+'" '+(!editing?'disabled':'')+'>'+reason+'</button>').join('')+'</div><label class="rg-note-label">探究ノート（自由記入・250文字まで）<textarea data-rg-note="1" maxlength="250" placeholder="資料から分かったこと、選んだ理由、次に調べたいことを書いてみよう。">'+esc(r.note||'')+'</textarea></label><p class="muted">入力は自動保存。名前や住所などの個人情報は書かないでね。</p>'+(editing?'<button class="primary" data-act="rgSubmit" '+(!Number.isInteger(r.reason)?'disabled':'')+'>計画を発表する</button>':'')+'</section>':'';
 return pageHeader(p.name+'・'+esc(m.title),c.icon+' '+c.name+'　'+esc(m.problem))+rgBtn('rgBack',null,'‹ 地域の依頼に戻る')+'<section class="rg-banner">'+rgArt(step,['地図を調べる二人','聞き取りをする二人','計画を相談する二人','計画を発表する二人'][step])+'<div><strong>'+c.resident+'からの相談</strong><h2>'+esc(m.problem)+'</h2><p>'+['みなみちゃん：どうしてだろう？ 資料を見比べてみよう。','やまちゃん：まずはやってみよう！ それぞれの計画のよさを調べよう。','みなみちゃん：いろいろな人の考えを大切にしよう。','やまちゃん：一緒に考えたことを発表できたね！'][step]+'</p></div></section>'+info+read+plans+reflection+(done?'<section class="panel rg-panel rg-earned"><h2>✓ 地域の依頼を解決したよ！</h2><p>'+esc(lastPlan?.name||'計画')+'を発表。地域の信頼が深まりました。</p><p>初回達成報酬 40 PT（再発表では重複しません）。</p>'+(!editing?rgBtn('rgEdit',null,'別の計画も考えてみる'):'')+rgBtn('rgTabLink','notebook','探究ノートへ')+rgBtn('rgTabLink','cert','認定証へ')+'</section>'+rgTownPanel(p):'')}
function rgAnswer(i){if(view!=='regionCase'||!school.canPlay())return;const m=RG.byId[rgSelected],q=m.question,r=rgRec(m.id,true),choice=q.opts[i];if(choice===undefined||r.readingOK||r.readChoice!==undefined)return;
 const ok=choice===q.correct,old=state.q[q.id]?{...state.q[q.id]}:null;r.readChoice=choice;r.readingOK=ok;growthRecordAnswer(q,ok,old);LAB_REVIEW.record(state,q.id,ok,old);const x=state.q[q.id]||{seen:0,correct:0,wrong:0};x.seen++;x.correct+=ok?1:0;x.wrong+=ok?0:1;x.last=ok;x.streak=ok?(x.streak||0)+1:0;x.lastAt=Date.now();state.q[q.id]=x;state.answered++;state.correct+=ok?1:0;state.days[dayKey()]=(state.days[dayKey()]||0)+1;
 if(ok&&!old?.correct)state.points+=10;updateBadges();save();render()
}
function rgTryRead(){if(view!=='regionCase')return;const r=rgRec(rgSelected,true);if(!r.readingOK){delete r.readChoice;save();render()}}
function rgChoose(key,i){if(view!=='regionCase'||!school.canPlay())return;const m=RG.byId[rgSelected],r=rgRec(m.id,true);if(!r.readingOK||(r.completed&&!r.editing)||!Number.isInteger(i))return;if(key==='plan'&&m.plans[i])r.plan=i;else if(key==='reason'&&m.plans[r.plan]&&rgReasons[i])r.reason=i;else return;save();render()}
function rgNote(value){if(view==='regionCase'&&school.canPlay()&&RG.byId[rgSelected]){rgRec(rgSelected,true).note=String(value).slice(0,250);save()}}
function rgSubmit(){if(view!=='regionCase'||!school.canPlay())return;const m=RG.byId[rgSelected],r=rgRec(m.id,true);if(!r.readingOK||!m.plans[r.plan]||!rgReasons[r.reason]||(r.completed&&!r.editing))return;
 const first=!r.completed;r.finalPlan=r.plan;r.finalReason=r.reason;r.editing=false;r.revisions=(r.revisions||0)+1;if(first){r.completedOrder=rgCount(m.pref)+1;r.completed=true;r.completedAt=japanDay();state.points+=40;state.sessions++;state.history.unshift({title:'地域課題：'+m.title,correct:1,total:1,date:dayKey()});state.history=state.history.slice(0,100);baseLog('地域課題解決：'+m.title);updateBadges()}save();render();toast(first?'地域の依頼を解決！ +40 PT':'別の計画の発表を保存したよ')
}
function rgEdit(){if(view==='regionCase'&&rgDone(RG.byId[rgSelected])){const r=rgRec(rgSelected,true);r.editing=true;save();render()}}
function rgReviewStart(){const pool=rgDue().map(m=>m.question);if(!pool.length)return;begin(pool,'地域探究・資料の復習',Math.min(10,pool.length))}

// Ver.1.21: independent museum-management records, never consume cards or alter old rooms.
const CM=CURATOR_DATA, cmTabs=[['projects','企画展をつくる'],['tour','復習・来館者ガイド'],['album','展示アルバム'],['rank','博物館の発展']];
let cmTab='projects',cmKind='pref',cmRegion='全国',cmPage=0,cmSelected='',cmCardPage=0;
function cmState(){
 if(!state.museumManagement||typeof state.museumManagement!=='object'||Array.isArray(state.museumManagement))state.museumManagement={};
 const s=state.museumManagement;
 if(!s.records||typeof s.records!=='object'||Array.isArray(s.records))s.records={};
 if(!Number.isInteger(s.decor)||s.decor<0||s.decor>=CM.levels.length)s.decor=0;
 return s;
}
function cmRec(id,create=false){
 const s=cmState();if(!Object.hasOwn(CM.byId,id))return {};
 if(!s.records[id]||typeof s.records[id]!=='object'||Array.isArray(s.records[id])){if(!create)return {};s.records[id]={cards:[]}}
 const r=s.records[id];if(!Array.isArray(r.cards))r.cards=[];r.cards=[...new Set(r.cards.filter(c=>CM.byId[id].cards.includes(c)))].slice(0,2);return r;
}
const cmDone=e=>Boolean(e&&cmRec(e.id).opened);
const cmCount=(kind)=>CM.exhibits.filter(e=>(!kind||e.kind===kind)&&cmDone(e)).length;
const cmLevel=()=>CM.levels.filter(l=>cmCount()>=l.n).length-1;
const cmVisitor=r=>r.opened&&CM.plans[r.finalPlan]?12+CM.plans[r.finalPlan].scores.reduce((a,b)=>a+b,0)+Math.min(2,Math.max(0,Number(r.ownedAtOpen)||0))*3:0;
const cmVisitors=()=>CM.exhibits.reduce((n,e)=>n+cmVisitor(cmRec(e.id)),0);
const cmOwned=(r)=>r.cards?.filter(ownedCard).length||0;
const cmValidPair=(e,r)=>r.cards?.length===2&&(e.kind!=='theme'||CM.byCard[r.cards[0]].p.id!==CM.byCard[r.cards[1]].p.id);
const cmArt=(i,label)=>'<div class="cm-art cm-art-'+i+'" role="img" aria-label="'+esc(label)+'"></div>';
const cmBtn=(act,val,label,primary=false,disabled=false)=>'<button class="'+(primary?'primary':'secondary')+' cm-btn" data-act="'+act+'"'+(val===null?'':' data-val="'+esc(val)+'"')+(disabled?' disabled':'')+'>'+esc(label)+'</button>';
function cmHomeCard(){return '<button class="cm-home" data-act="cmHome">'+cmArt(3,'みなみちゃんとやまちゃんが博物館を案内する')+'<span><strong>日本全国・博物館経営システム</strong><small>学芸員になって、資料を選び、展示を企画しよう。</small><b>'+cmCount()+' / 59 企画展　｜　'+CM.levels[cmLevel()].name+'</b></span><span aria-hidden="true">›</span></button>'}
function cmHome(){cmTab='projects';cmKind='pref';cmRegion='全国';cmPage=0;go('curator')}
function cmOpen(id){if(view!=='curator'||!Object.hasOwn(CM.byId,id))return;cmSelected=id;cmCardPage=0;cmRec(id,true);save();go('curatorCase')}
function cmSpotlight(){const day=japanDay();const n=Number(day.replace(/-/g,''));const newOnes=CM.exhibits.filter(e=>!cmDone(e));return (newOnes.length?newOnes:CM.exhibits)[n%(newOnes.length||CM.exhibits.length)]}
function cmDue(){return CM.exhibits.filter(e=>LAB_REVIEW.due(state,e.question.id)&&state.q[e.question.id]?.seen)}
function cmTabPage(){
 const l=CM.levels[cmLevel()],d=cmState().decor,spot=cmSpotlight();
 const head=pageHeader('日本全国・博物館経営','資料を集め、学芸員として日本の特色を伝えよう。')+
 '<section class="cm-banner cm-decor-'+Math.min(d,cmLevel())+'">'+cmArt(Math.min(3,Math.floor(cmLevel()*4/6)),'博物館で学芸員の仕事をする二人')+'<div><p class="cm-kicker">わたしたちの博物館</p><h2>'+l.name+'</h2><div class="cm-stats"><div><b>'+cmCount()+' / 59</b><small>企画展</small></div><div><b>'+fmt(cmVisitors())+'</b><small>来館者（ゲーム内）</small></div><div><b>'+ownedEntries().length+' / 188</b><small>発見済みカード</small></div></div>'+bar(cmCount(),59,'#8eae73')+'<p>実際の入館者数・お金ではなく、学びのためのモデルだよ。</p></div></section>'+
 '<div class="cm-tabs" role="group" aria-label="博物館メニュー">'+cmTabs.map(([id,label])=>'<button data-act="cmTab" data-val="'+id+'" aria-pressed="'+(cmTab===id)+'">'+label+'</button>').join('')+'</div>';
 if(cmTab==='tour')return head+cmTour();
 if(cmTab==='album')return head+cmAlbum();
 if(cmTab==='rank')return head+cmRankPage();
 const list=CM.exhibits.filter(e=>e.kind===cmKind&&(cmRegion==='全国'||cmKind==='theme'||e.region===cmRegion));
 const pages=Math.max(1,Math.ceil(list.length/12));cmPage=Math.max(0,Math.min(cmPage,pages-1));
 return head+'<section class="panel cm-spot"><div><small>きょうのおすすめ企画</small><h2>'+esc(spot.title)+'</h2><p>'+esc(spot.description)+'</p></div>'+cmBtn('cmOpen',spot.id,cmDone(spot)?'展示を見直す':'企画をはじめる',true)+'</section>'+
 '<section class="panel cm-panel"><h2>企画展をえらぶ</h2><p>伝えたい展示品を2点選ぼう。未発見の資料も「貸出資料」として使えるよ。図鑑に追加されるわけではないから、あとで本物のカードを発見しに行こう！</p><div class="cm-tabs" role="group" aria-label="企画展の種類">'+[['pref','都道府県 47展'],['region','地方 8展'],['theme','全国テーマ 4展']].map(([k,t])=>'<button data-act="cmKind" data-val="'+k+'" aria-pressed="'+(cmKind===k)+'">'+t+'（'+cmCount(k)+'）</button>').join('')+'</div>'+
 (cmKind==='theme'?'':'<label class="cm-filter">地方でしぼる<select data-cm-filter="region">'+['全国',...ADVENTURE.regions].map(r=>'<option '+(cmRegion===r?'selected':'')+'>'+r+'</option>').join('')+'</select></label>')+
 '<div class="cm-exhibit-grid">'+list.slice(cmPage*12,(cmPage+1)*12).map(e=>{const r=cmRec(e.id),c=CM.byCard[e.cards[0]].c;return '<button data-act="cmOpen" data-val="'+e.id+'" class="cm-exhibit '+(r.opened?'cm-opened':'')+'"><img src="'+cardImage(c)+'" alt="" loading="lazy"><span><strong>'+esc(e.title)+'</strong><small>'+(r.opened?'✓ 開催済み':r.cards?.length?'準備中':'準備できるよ')+'</small></span><span aria-hidden="true">›</span></button>'}).join('')+'</div>'+cmPager('cmPage',cmPage,pages)+'</section>'+cmBtn('nav','museum','これまでのマイたんけん博物館へ')+cmBtn('nav','base','たんけん基地へ');
}
function cmPager(act,p,pages){return pages>1?'<div class="cm-pager">'+cmBtn(act,-1,'‹ 前へ',false,p===0)+'<span>'+(p+1)+' / '+pages+'</span>'+cmBtn(act,1,'次へ ›',false,p>=pages-1)+'</div>':''}
function cmCardTile(id,picked,editable){const {p,c}=CM.byCard[id],owned=ownedCard(id);return '<button class="cm-card" data-act="cmPick" data-val="'+id+'" aria-pressed="'+picked+'" '+(!editable?'disabled':'')+'><img src="'+cardImage(c)+'" alt="" loading="lazy"><span><small>'+esc(p.name)+'｜'+ADVENTURE.topics[c.category]+'</small><strong>'+esc(c.name)+'</strong><small>'+esc(c.desc)+'</small><b class="'+(owned?'cm-owned':'cm-loan')+'">'+(owned?'所蔵品・'+RANK_NAMES[rankFor(id)]:'貸出資料（未発見）')+'</b></span><span class="cm-pick">'+(picked?'✓':'＋')+'</span></button>'}
function cmSelectedTiles(ids){return '<div class="cm-selected">'+ids.map(id=>{const {p,c}=CM.byCard[id];return '<article><img src="'+cardImage(c)+'" alt="" loading="lazy"><div><b>'+esc(c.name)+'</b><small>'+esc(p.name)+'・'+(ownedCard(id)?'所蔵品':'貸出資料')+'</small><p>'+esc(c.desc)+'</p></div></article>'}).join('')+'</div>'}
function cmCasePage(){
 const e=CM.byId[cmSelected];if(!e)return cmTabPage();
 const r=cmRec(e.id,true),editing=!r.opened||r.editing,valid=cmValidPair(e,r),q=e.question,step=r.opened&&!editing?3:r.readingOK?2:valid?1:0;
 const ordered=[...e.cards].sort((a,b)=>Number(ownedCard(b))-Number(ownedCard(a))||Number(b===r.cards[0])-Number(a===r.cards[0]));
 const pages=Math.max(1,Math.ceil(ordered.length/8));cmCardPage=Math.max(0,Math.min(cmCardPage,pages-1));
 const head=pageHeader(esc(e.title),'資料を選んで、来館者に発見を伝えよう。')+cmBtn('cmBack',null,'‹ 企画展一覧へ')+
 '<section class="cm-banner">'+cmArt(step,['資料を調べる','展示品を選ぶ','説明を考える','来館者を案内する'][step])+'<div><h2>'+['展示品を決めよう','資料の根拠を確かめよう','展示計画を考えよう','開館おめでとう！'][step]+'</h2><p>'+['みなみちゃん：気になる資料はどれかな？','やまちゃん：資料の説明をじっくり読もう！','みなみちゃん：どんな展示ならよく伝わるかな？','やまちゃん：一緒に考えたことが伝わったね！'][step]+'</p></div></section>';
 const select='<section class="panel cm-panel"><h2>1　展示品を2点選ぶ</h2><p>'+esc(e.description)+' '+(e.kind==='theme'?'異なる都道府県のカードを2点えらぼう。':'好きな組み合わせを考えよう。')+'</p><p><strong>'+r.cards.length+' / 2 点</strong>　所蔵 '+cmOwned(r)+'点・貸出 '+(r.cards.length-cmOwned(r))+'点</p>'+cmSelectedTiles(r.cards)+(editing?'<div class="cm-card-grid">'+ordered.slice(cmCardPage*8,(cmCardPage+1)*8).map(id=>cmCardTile(id,r.cards.includes(id),true)).join('')+'</div>'+cmPager('cmCardPage',cmCardPage,pages):'')+(!valid&&r.cards.length===2?'<p class="cm-notice">全国比較展は、違う都道府県の資料を選ぼう。</p>':'')+'</section>';
 const order=basePick(q.opts.map((_,i)=>({id:String(i)})),e.id,4).map(Number);
 const read=valid?'<section class="panel cm-panel"><h2>2　展示ラベルの根拠を確かめる</h2>'+(e.kind==='pref'?'<details class="cm-source"><summary>図鑑の資料を読み直す</summary>'+cmSelectedTiles(e.cards)+'</details>':'')+'<h3>'+esc(q.q)+'</h3><div class="cm-answers">'+order.map(i=>'<button data-act="cmAnswer" data-val="'+i+'" '+(r.readingOK||r.choice!==undefined?'disabled':'')+' class="'+(r.choice===i?(q.opts[i]===q.correct?'cm-good':'cm-try'):'')+'">'+esc(q.opts[i])+'</button>').join('')+'</div>'+((r.choice!==undefined||r.readingOK)?'<p class="cm-feedback '+(r.readingOK?'cm-good':'cm-try')+'">'+(r.readingOK?'✓ 根拠を確認できたね！':'答えの理由を読み、もう一度挑戦しよう。')+' '+esc(q.ex)+'</p>':'')+(!r.readingOK&&r.choice!==undefined?cmBtn('cmRetry',null,'もう一度答える',true):'')+(q.source?'<p><a href="'+esc(q.source[1])+'" target="_blank" rel="noopener noreferrer">関連資料：'+esc(q.source[0])+'</a></p>':'')+'</section>':'';
 const plan=r.readingOK&&valid?'<section class="panel cm-panel"><h2>3　展示の計画を考える</h2><p>5個の準備資源を使うよ。どの計画にもよさがある。数字はゲームの仮想評価だよ。</p><div class="cm-plans">'+CM.plans.map((p,i)=>'<button data-act="cmPlan" data-val="'+i+'" aria-pressed="'+(r.plan===i)+'" '+(!editing?'disabled':'')+'><b>'+p.name+'</b><span>'+p.desc+'</span><small>展示台 '+p.cost[0]+'・説明 '+p.cost[1]+'・体験 '+p.cost[2]+'</small>'+p.scores.map((v,j)=>'<small>'+['観察','楽しさ','対話'][j]+' '+v+'/10</small>').join('')+'</button>').join('')+'</div>'+(CM.plans[r.plan]?'<div class="cm-plan-meter">'+CM.plans[r.plan].scores.map((v,i)=>'<div><span>'+['観察','楽しさ','対話'][i]+'</span>'+bar(v,10,'#4a8b7f')+'<b>'+v+'/10</b></div>').join('')+'<p>'+CM.plans[r.plan].comment+'</p></div>':'')+'</section>':'';
 const reason=r.readingOK&&valid&&CM.plans[r.plan]?'<section class="panel cm-panel"><h2>4　来館者に伝えたいこと</h2><div class="cm-answers">'+CM.reasons.map((s,i)=>'<button data-act="cmReason" data-val="'+i+'" aria-pressed="'+(r.reason===i)+'" '+(!editing?'disabled':'')+'>'+s+'</button>').join('')+'</div><label class="cm-note">展示ラベル・学芸員メモ（自由記入、200文字まで）<textarea data-cm-note="1" maxlength="200" '+(!editing?'readonly':'')+' placeholder="資料から分かったことや、比べて気づいたことを書いてみよう。">'+esc(r.note||'')+'</textarea></label><small>自動保存されます。名前や住所など個人情報は書かないでね。</small>'+(editing?cmBtn('cmPublish',null,'企画展を開く！',true,!Number.isInteger(r.reason)):'')+'</section>':'';
 const result=r.opened&&!editing?'<section class="panel cm-celebrate"><h2>✓ 企画展を開催しました！</h2><p>展示内容：'+esc(CM.plans[r.finalPlan]?.name||'')+' ／ '+esc(CM.reasons[r.finalReason]||'')+'</p><p>来館者の感想（架空）：「'+esc(CM.plans[r.finalPlan]?.comment||'資料を比べられたね！')+'」</p><p>来館者数（ゲーム内モデル） '+cmVisitor(r)+'人　・　初回開催報酬 50 PT</p><p>貸出資料はカード所有数に含まれないよ。所蔵品を増やして、展示をもっと充実させよう。</p>'+cmBtn('cmEdit',null,'展示を作り直す')+cmBtn('cmReviewOne',null,'展示を復習する',true)+cmBtn('cmGoAlbum',null,'展示アルバムへ')+'</section>':'';
 return head+select+read+plan+reason+result;
}
function cmTour(){const due=cmDue(),opened=CM.exhibits.filter(cmDone);return '<section class="panel cm-panel"><h2>きょうの来館者ガイド</h2><p>一度学んだ展示の根拠を思い出して、来館者に説明しよう。</p><p><strong>'+due.length+' 問の復習予定</strong></p>'+cmBtn('cmReviewDue',null,'今日の復習を始める（最大10問）',true,!due.length)+cmBtn('cmReviewAll',null,'開催した展示をランダム復習（最大10問）',false,!opened.length)+(due.length?'<div class="cm-exhibit-grid">'+due.slice(0,12).map(e=>'<button data-act="cmOpen" data-val="'+e.id+'">'+esc(e.title)+'　›</button>').join('')+'</div>':'<p>次の復習までは、新しい展示に取り組もう。</p>')+'</section>'}
function cmAlbum(){const opened=CM.exhibits.filter(cmDone);return '<section class="panel cm-panel"><h2>展示アルバム</h2><p>'+opened.length+' / 59展　｜　開催した展覧会を見直せるよ。</p>'+(opened.length?'<div class="cm-album">'+opened.map(e=>{const r=cmRec(e.id);return '<article><h3>'+esc(e.title)+'</h3>'+cmSelectedTiles((r.finalCards||r.cards).filter(id=>Object.hasOwn(CM.byCard,id)))+'<p>'+esc(CM.plans[r.finalPlan]?.name||'')+'　｜　来館者（ゲーム内） '+cmVisitor(r)+'人</p>'+(r.finalNote?'<p>'+esc(r.finalNote)+'</p>':'')+cmBtn('cmOpen',e.id,'展示を見に行く')+'</article>'}).join('')+'</div>':'<p>企画展を開くと、ここに学びの記録が残るよ。</p>')+'</section>'}
function cmRankPage(){const level=cmLevel();return '<section class="panel cm-panel"><h2>博物館の発展・学芸員認定</h2><p>企画展を開催すると博物館が発展するよ。好きな内装を使ってみよう。ポイントは消費しません。</p><div class="cm-levels">'+CM.levels.map((l,i)=>'<article class="cm-decor-'+i+'"><h3>Lv.'+(i+1)+'　'+l.name+'</h3><p>'+l.n+'企画展 完了で解放</p><p>'+l.decor+'</p>'+cmBtn('cmDecor',i,cmState().decor===i?'✓ 使用中':i<=level?'この内装を使う':'まだ準備中',i<=level,i>level||cmState().decor===i)+'</article>').join('')+'</div><h3>学芸員認定証</h3><div class="cm-certs">'+[['都道府県学芸員',cmCount('pref'),47],['地方たんけん学芸員',cmCount('region'),8],['全国テーマ学芸員',cmCount('theme'),4],['全国学芸員マスター',cmCount(),59]].map(([t,n,total])=>'<article><b>'+t+'</b><span>'+n+' / '+total+'展 '+(n===total?'✓ 認定！':'')+'</span>'+bar(n,total,'#4a8b7f')+'</article>').join('')+'</div></section>'}
function cmEditAllowed(r){return !r.opened||r.editing}
function cmAction(a,v){
 if(view!=='curatorCase'||!school.canPlay()||!CM.byId[cmSelected])return;
 const e=CM.byId[cmSelected],r=cmRec(e.id,true),i=Number(v),editing=cmEditAllowed(r),q=e.question;
 if(a==='cmEdit'){if(!r.opened||r.editing)return;r.editing=true}
 else if(a==='cmCardPage'){if(!editing||!['-1','1'].includes(v))return;cmCardPage+=i;render();return}
 else if(a==='cmPick'){if(!editing||!e.cards.includes(v))return;if(r.cards.includes(v))r.cards=r.cards.filter(c=>c!==v);else if(r.cards.length<2)r.cards.push(v);else{toast('先に選んだ展示品を外そう');return}}
 else if(a==='cmAnswer'){
  if(!editing||!cmValidPair(e,r)||r.readingOK||r.choice!==undefined||!Number.isInteger(i)||q.opts[i]===undefined)return;
  const ok=q.opts[i]===q.correct,old=state.q[q.id]?{...state.q[q.id]}:null;
  r.choice=i;r.readingOK=ok;growthRecordAnswer(q,ok,old);LAB_REVIEW.record(state,q.id,ok,old);
  const rec=state.q[q.id]||{seen:0,correct:0,wrong:0};rec.seen++;rec.correct+=ok?1:0;rec.wrong+=ok?0:1;rec.last=ok;rec.streak=ok?(rec.streak||0)+1:0;rec.lastAt=Date.now();state.q[q.id]=rec;state.answered++;state.correct+=ok?1:0;state.days[dayKey()]=(state.days[dayKey()]||0)+1;if(ok&&!old?.correct)state.points+=10;
 }else if(a==='cmRetry'){if(r.readingOK||!editing)return;delete r.choice}
 else if(a==='cmPlan'){if(!editing||!cmValidPair(e,r)||!r.readingOK||!Number.isInteger(i)||!CM.plans[i])return;r.plan=i}
 else if(a==='cmReason'){if(!editing||!cmValidPair(e,r)||!r.readingOK||!CM.plans[r.plan]||!Number.isInteger(i)||!CM.reasons[i])return;r.reason=i}
 else if(a==='cmPublish'){
  if(!editing||!cmValidPair(e,r)||!r.readingOK||!CM.plans[r.plan]||!CM.reasons[r.reason])return;
  const first=!r.opened;r.opened=true;r.editing=false;r.finalPlan=r.plan;r.finalReason=r.reason;r.finalCards=[...r.cards];r.finalNote=r.note||'';r.ownedAtOpen=cmOwned(r);r.openedAt=r.openedAt||japanDay();r.revisions=(Number(r.revisions)||0)+1;
  if(first){state.points+=50;state.sessions++;state.history.unshift({title:'博物館：'+e.title,correct:1,total:1,date:dayKey()});state.history=state.history.slice(0,100);baseLog('企画展開催：'+e.title)}
  toast(first?'企画展開催！ +50 PT':'展示を更新しました');
 }else return;
 updateBadges();save();render();
}
function cmNote(value){if(view==='curatorCase'&&school.canPlay()&&CM.byId[cmSelected]){const r=cmRec(cmSelected,true);if(cmEditAllowed(r)){r.note=String(value).slice(0,200);save()}}}
function cmReview(pool){if(pool.length)begin(pool,'博物館・来館者ガイド',Math.min(10,pool.length))}

// Ver.1.23 — a personal, non-timed guide to the existing adventure world.
// The plan tracks real progress in the original question and mission records.
const PLAN_COURSES={5:{n:3,target:1},10:{n:5,target:2},15:{n:8,target:3}};
const PLAN_INTERESTS=[['balanced','いろいろな冒険'],['journey','日本全国の旅'],['research','資料・調べ学習'],['community','地域・産業・防災'],['museum','図鑑・博物館']];
const PLAN_GOALS=[
 ['correct','30問正解する',30,null,()=>state.correct],
 ['pref','新たに3都道府県をクリア',3,47,()=>advCount(3)],
 ['cards','新たに5枚のカードを発見',5,188,()=>ownedEntries().length],
 ['quest','新たに5件の依頼を達成',5,235,()=>questCount()],
 ['lab','新たに3つの資料を読み解く',3,120,()=>labCount()],
 ['region','新たに3件の地域課題を解決',3,235,()=>rgCount()],
 ['curator','新たに3企画展を開催',3,59,()=>cmCount()]
];
const PLAN_REFLECT=['できるようになった','新しい発見があった','もう少し調べたい'];
const PLAN_TABS=[['today','きょうの冒険'],['settings','学習計画'],['week','週間カレンダー'],['goals','わたしの目標']];
let planTab='today',planWeekOffset=0,planJourney=false;
const planNum=n=>Number.isFinite(Number(n))?Math.max(0,Number(n)):0;
function planState(){
 if(!state.learningPlan||typeof state.learningPlan!=='object'||Array.isArray(state.learningPlan))state.learningPlan={};
 const p=state.learningPlan;
 for(const k of ['prefs','days','weeks'])if(!p[k]||typeof p[k]!=='object'||Array.isArray(p[k]))p[k]={};
 const s=p.prefs;
 if(!['all','3','4','5'].includes(s.grade))s.grade='all';
 if(s.unit!=='all'&&(!unitMap[s.unit]||(s.grade!=='all'&&String(unitMap[s.unit].grade)!==s.grade)))s.unit='all';
 if(!Object.hasOwn(PLAN_COURSES,s.minutes))s.minutes=10;
 s.minutes=Number(s.minutes);
 if(!PLAN_INTERESTS.some(x=>x[0]===s.interest))s.interest='balanced';
 if(![1,2,3,4,5,6,7].includes(s.weeklyDays))s.weeklyDays=3;
 if(!Array.isArray(p.pastGoals))p.pastGoals=[];
 return p
}
const planDay=(offset=0)=>new Date(Date.parse(japanDay()+'T00:00:00Z')+offset*86400000).toISOString().slice(0,10);
function planWeekKey(day=japanDay()){const d=new Date(day+'T00:00:00Z');return new Date(d.getTime()-((d.getUTCDay()+6)%7)*86400000).toISOString().slice(0,10)}
function planWeekDays(key){return Array.from({length:7},(_,i)=>new Date(Date.parse(key+'T00:00:00Z')+i*86400000).toISOString().slice(0,10))}
function planWeekStats(key){const days=planWeekDays(key);return {days,active:days.filter(d=>planNum(state.days[d])>0).length,answered:days.reduce((n,d)=>n+planNum(state.days[d]),0),plans:days.filter(d=>planState().days[d]?.achieved).length}}
const planPick=(xs,seed)=>[...xs].sort((a,b)=>baseHash(seed+':'+a.id)-baseHash(seed+':'+b.id)||String(a.id).localeCompare(String(b.id)));
const planMatches=(q,s)=>Boolean(unitMap[q.unit])&&(s.grade==='all'||String(unitMap[q.unit].grade)===s.grade)&&(s.unit==='all'||q.unit===s.unit);
function planQuizTask(id,pool,n,seed,used,title,description){
 const all=[...new Map(pool.filter(q=>q&&questionMap[q.id]&&!used.has(q.id)).map(q=>[q.id,q])).values()],
  wrong=all.filter(q=>state.q[q.id]?.last===false),
  due=all.filter(q=>state.q[q.id]?.last!==false&&LAB_REVIEW.due(state,q.id)),
  fresh=all.filter(q=>!state.q[q.id]),chosen=[],counts={wrong:0,due:0,new:0,other:0};
 const take=(xs,k,label)=>{for(const q of planPick(xs,seed+label)){if(k<=0||chosen.length>=n)break;if(used.has(q.id))continue;chosen.push(q);used.add(q.id);counts[label]++;k--}};
 take(wrong,Math.max(1,Math.ceil(n*.4)),'wrong');take(due,Math.max(1,Math.floor(n*.3)),'due');take(fresh,Math.max(1,Math.ceil(n*.3)),'new');
 take(wrong,n,'wrong');take(due,n,'due');take(fresh,n,'new');take(all,n,'other');
 if(!chosen.length)return null;
 return {id,kind:'quiz',title,description,ids:chosen.map(q=>q.id),baseline:Object.fromEntries(chosen.map(q=>[q.id,{seen:planNum(state.q[q.id]?.seen),correct:planNum(state.q[q.id]?.correct)}])),counts,done:false}
}
const planMissionLabel={pref:'全国たんけん',rail:'鉄道の旅',story:'全国ストーリー',quest:'たんけん依頼',lab:'資料読み取り',industry:'産業シミュレーション',disaster:'防災まちづくり',region:'地域課題解決',curator:'博物館経営'};
function planMissionDone(t){
 const id=t.ref;
 switch(t.kind){
 case'pref':return !!ADVENTURE.byId[id]&&advStatus(Number(id))>=3;
 case'rail':return !!RAIL_DATA.byId[id]&&railStamped(Number(id));
 case'story':return !!STORY_DATA.byPref[id]&&storyCleared('pref',Number(id));
 case'quest':return !!QUEST_DATA.byId[id]&&questRec(id).cleared===true;
 case'lab':return !!labById[id]&&labDone(labById[id]);
 case'industry':return !!INDUSTRY_DATA.byId[id]&&simRec(id).certified===true;
 case'disaster':return !!DISASTER_TOWN.byId[id]&&defRec(id).certified===true;
 case'region':return !!RG.byId[id]&&rgDone(RG.byId[id]);
 case'curator':return !!CM.byId[id]&&cmDone(CM.byId[id]);
 default:return false
 }
}
function planMission(task,kind,id,title,description){return {id:task,kind,ref:id,title,description,done:false}}
function planMissionCandidate(task,kind,seed,s){
 const choose=(list,fn)=>{const v=planPick(list,seed+kind)[0];return v?fn(v):null};
 switch(kind){
 case'pref':return choose(ADVENTURE.rows.filter(p=>advStatus(p.id)>0&&advStatus(p.id)<3),p=>planMission(task,kind,p.id,p.name+'をたんけん','地域の5問チャレンジをクリアしよう。'));
 case'rail':return choose(RAIL_DATA.stations.filter(r=>railAvailable(r.id)&&!railStamped(r.id)),r=>planMission(task,kind,r.id,r.name+'の駅スタンプ','鉄道チャレンジをクリアして駅を訪れよう。'));
 case'story':return choose(STORY_DATA.episodes.filter(e=>!storyCleared('pref',e.id)),e=>planMission(task,kind,e.id,ADVENTURE.byId[e.id].name+'の物語','地域の知恵を見つけ、物語をクリアしよう。'));
 case'quest':{const all=ALL_QUESTS.filter(q=>questAvailable(q)&&!questRec(q.id).cleared),match=all.filter(q=>planMatches(q,s));return choose(match.length?match:all,q=>planMission(task,kind,q.id,ADVENTURE.byId[q.pref].name+'・'+q.title,'依頼の中心問題を考えて解決しよう。'))}
 case'lab':{const all=LAB_DATA.materials.filter(m=>!labDone(m)),match=all.filter(m=>planMatches(m,s));return choose(match.length?match:all,m=>planMission(task,kind,m.id,m.title,'資料の3問を読み解いて全問正解を目指そう。'))}
 case'industry':return choose(INDUSTRY_DATA.missions.filter(m=>!simRec(m.id).certified),m=>planMission(task,kind,m.id,m.title,'産業の計画と確認クイズをクリアしよう。'));
 case'disaster':return choose(DISASTER_TOWN.missions.filter(m=>!defRec(m.id).certified),m=>planMission(task,kind,m.id,m.title,'資料を読み、防災計画を立てて認定を目指そう。'));
 case'region':return choose(RG.missions.filter(m=>!rgDone(m)),m=>planMission(task,kind,m.id,ADVENTURE.byId[m.pref].name+'・'+m.title,'地域の資料と声を読み、計画を発表しよう。'));
 case'curator':return choose(CM.exhibits.filter(e=>!cmDone(e)),e=>planMission(task,kind,e.id,e.title,'展示品を選んで、企画展を開催しよう。'));
 }
 return null
}
function planMakeDay(day=japanDay()){
 const s={...planState().prefs},course=PLAN_COURSES[s.minutes],seed=day+':'+s.grade+':'+s.unit+':'+s.interest,used=new Set();
 const pool=studyPool(),selected=pool.filter(q=>planMatches(q,s)),tasks=[];
 const first=planQuizTask('review',selected.length?selected:QUESTIONS,course.n,seed+'review',used,'知識をふり返ろう','苦手・復習時期・まだ学んでいない問題を組み合わせるよ。');
 if(first)tasks.push(first);
 const travel=['pref','rail','story'],rot=baseHash(day+'travel')%travel.length,travelOrder=[...travel.slice(rot),...travel.slice(0,rot)];
 let second=null;for(const k of travelOrder){second=planMissionCandidate('travel',k,seed,s);if(second)break}
 if(!second)second=planQuizTask('travel',pool.filter(q=>['pref','land','culture'].includes(q.unit)),3,seed+'travel',used,'旅の知識をふり返ろう','地図や地域の特色をもう一度確かめるよ。');
 if(second)tasks.push(second);
 const modes=['lab','quest','industry','disaster','region','curator'],front={balanced:[],journey:['quest'],research:['lab'],community:['region','industry','disaster'],museum:['curator']}[s.interest];
 const shift=baseHash(day+'modes')%modes.length,ordered=[...new Set([...front,...modes.slice(shift),...modes.slice(0,shift)])];
 let third=null;for(const k of ordered){third=planMissionCandidate('inquiry',k,seed,s);if(third)break}
 if(!third)third=planQuizTask('inquiry',selected.length?selected:pool,3,seed+'inquiry',used,'探究の知識をふり返ろう','これまでの学びを確かめるよ。');
 if(!third)third=planQuizTask('inquiry',pool,3,seed+'inquiry',used,'社会科の知識を深めよう','別の問題に取り組もう。');
 if(third)tasks.push(third);
 return {day,settings:s,target:Math.min(course.target,tasks.length),tasks,startAnswered:planNum(state.answered),startCorrect:planNum(state.correct),answered:0,correct:0,achieved:false}
}
function planEnsure(){
 const p=planState(),day=japanDay(),d=p.days[day];
 if(!d||!Array.isArray(d.tasks)||!d.tasks.length||!d.settings||!Object.hasOwn(PLAN_COURSES,d.settings.minutes)||!Number.isInteger(d.target)||d.target<1||d.target>d.tasks.length){
  p.days[day]=planMakeDay(day)
 }
 return p.days[day]
}
function planTaskProgress(t){
 if(t.kind==='quiz'){
  const ids=Array.isArray(t.ids)?t.ids.filter(id=>Object.hasOwn(questionMap,id)):[],attempted=ids.filter(id=>planNum(state.q[id]?.seen)>planNum(t.baseline?.[id]?.seen)),correct=ids.filter(id=>planNum(state.q[id]?.correct)>planNum(t.baseline?.[id]?.correct));
  return {n:attempted.length,total:ids.length,correct:correct.length,done:ids.length>0&&attempted.length===ids.length}
 }
 return {n:planMissionDone(t)?1:0,total:1,done:planMissionDone(t)}
}
function planCountDone(d){return d.tasks.filter(t=>t.done).length}
function planCount(){return Object.values(planState().days).filter(d=>d?.achieved===true).length}
function planGoalMetric(g){const spec=PLAN_GOALS.find(x=>x[0]===g?.key);return spec?Math.max(0,Math.min(g.need,planNum(spec[4]())-planNum(g.start))):0}
function planSync(){
 const p=planState(),d=planEnsure();
 for(const t of d.tasks){if(t.done)continue;const m=planTaskProgress(t);if(m.done){t.done=true;t.doneAt=japanDay();t.correctAtDone=m.correct||0}}
 d.answered=Math.max(planNum(d.answered),planNum(state.answered)-planNum(d.startAnswered));d.correct=Math.max(planNum(d.correct),planNum(state.correct)-planNum(d.startCorrect));
 if(!d.achieved&&d.target>0&&planCountDone(d)>=d.target){d.achieved=true;d.achievedAt=japanDay();updateBadges()}
 const g=p.goal;if(g&&!g.done&&g.need>0&&planGoalMetric(g)>=g.need){g.done=true;g.doneAt=japanDay()}
 // Keep achievement history; free-form reflections stay local and are never transmitted.
}
function planCanRefresh(d){return !d.achieved&&!d.reflection&&!d.note&&d.tasks.every(t=>!t.done&&planTaskProgress(t).n===0)}
function planSet(key,value){
 if(view!=='planner'||!school.canPlay()||planTab!=='settings')return;
 const s=planState().prefs;
 if(key==='grade'&&['all','3','4','5'].includes(value)){s.grade=value;if(s.unit!=='all'&&s.grade!=='all'&&String(unitMap[s.unit]?.grade)!==s.grade)s.unit='all'}
 else if(key==='unit'&&(value==='all'||(unitMap[value]&&(s.grade==='all'||String(unitMap[value].grade)===s.grade))))s.unit=value;
 else if(key==='minutes'&&Object.hasOwn(PLAN_COURSES,value))s.minutes=Number(value);
 else if(key==='interest'&&PLAN_INTERESTS.some(x=>x[0]===value))s.interest=value;
 else if(key==='weeklyDays'&&[1,2,3,4,5,6,7].includes(Number(value)))s.weeklyDays=Number(value);
 else return;
 save();render()
}
function planRefresh(){if(view!=='planner'||planTab!=='settings'||!school.canPlay())return;const d=planEnsure();if(!planCanRefresh(d)){toast('今日の進みぐあいはそのまま残すよ。次の計画から反映するね。');return}planState().days[d.day]=planMakeDay(d.day);save();planTab='today';render();toast('きょうの計画を作ったよ！')}
function planOpen(){if(view==='quiz')return;planJourney=false;planTab='today';planSync();save();go('planner')}
function planReturn(){return planJourney&&view!=='planner'&&view!=='home'&&view!=='quiz'?'<button class="secondary plan-return" data-act="planHome">‹ マイ学習計画に戻る</button>':''}
function planStart(id){
 if(view!=='planner'||planTab!=='today'||!school.canPlay())return;
 const d=planEnsure(),t=d.tasks.find(x=>x.id===id);if(!t||t.done)return;
 planJourney=true;
 if(t.kind==='quiz'){
  const left=t.ids.filter(id=>questionMap[id]&&planNum(state.q[id]?.seen)<=planNum(t.baseline?.[id]?.seen)).map(id=>questionMap[id]);
  if(!left.length){planSync();save();render();return}
  begin(left,'マイ学習計画・'+t.title,left.length);if(session)session.planTask=t.id;return
 }
 const id2=t.ref;
 switch(t.kind){
 case'pref':if(advStatus(id2)>0)advVisit(Number(id2));break;
 case'rail':if(railAvailable(id2))openRailStation(Number(id2));break;
 case'story':storyOpenPref(Number(id2));break;
 case'quest':if(questAvailable(QUEST_DATA.byId[id2]))openQuest(id2);break;
 case'lab':if(labById[id2]){labSelected=id2;labLarge=false;go('labDetail')}break;
 case'industry':simOpen(id2);break;
 case'disaster':defOpen(id2);break;
 case'region':rgOpen(id2);break;
 case'curator':if(CM.byId[id2]){go('curator');cmOpen(id2)}break;
 }
}
function planSetGoal(key){
 if(view!=='planner'||planTab!=='goals'||!school.canPlay())return;
 const p=planState(),spec=PLAN_GOALS.find(x=>x[0]===key);if(!spec)return;
 if(p.goal&&!p.goal.done){toast('今の目標を終了してから、新しい目標を選ぼう。');return}
 const start=planNum(spec[4]()),need=spec[3]===null?spec[2]:Math.min(spec[2],Math.max(0,spec[3]-start));if(!need){toast('この分野はすべて達成済みだよ！');return}
 if(p.goal)p.pastGoals.push({...p.goal});
 p.goal={key,start,need,day:japanDay(),done:false};save();render()
}
function planEndGoal(){if(view!=='planner'||planTab!=='goals'||!school.canPlay())return;const p=planState();if(!p.goal||p.goal.done)return;p.pastGoals.push({...p.goal,progress:planGoalMetric(p.goal),ended:true,endedAt:japanDay()});delete p.goal;save();render()}
function planReflect(v){if(view==='planner'&&planTab==='today'&&school.canPlay()&&PLAN_REFLECT.includes(v)){planEnsure().reflection=v;save();render()}}
function planNote(kind,value){if(view!=='planner'||!school.canPlay())return;const p=planState(),text=String(value).slice(0,180);
 if(kind==='day'&&planTab==='today')planEnsure().note=text;
 else if(kind==='week'&&planTab==='week'){const key=planWeekKey(planDay(planWeekOffset*7));if(!p.weeks[key]||typeof p.weeks[key]!=='object')p.weeks[key]={};p.weeks[key].note=text}
 else return;save()
}
const planBtn=(a,v,label,primary=false,disabled=false)=>'<button class="'+(primary?'primary':'secondary')+' plan-btn" data-act="'+a+'"'+(v===null?'':' data-val="'+esc(v)+'"')+(disabled?' disabled':'')+'>'+esc(label)+'</button>';
function planHomeCard(){
 const d=planEnsure(),n=planCountDone(d),msg=d.achieved?'きょうの目標を達成！':n+' / '+d.target+'件の目標';
 return '<button class="plan-home" data-act="planHome"><span class="plan-home-art" aria-hidden="true">'+worldSprite('minami',48)+worldSprite('yama',48)+'</span><span><strong>マイ学習計画・総合冒険ナビ</strong><small>きょうのおすすめ3つの冒険から、自分のペースで選ぼう。</small><b>'+msg+'　｜　'+d.settings.minutes+'分コース</b>'+bar(n,d.target,'#4a9178')+'</span><span aria-hidden="true">›</span></button>'
}
function planTaskTile(t,i){
 const m=planTaskProgress(t),n=t.done?m.total:m.n,total=m.total,details=t.kind==='quiz'?'<div class="plan-reasons">'+[['wrong','苦手'],['due','復習予定'],['new','新しい問題'],['other','知識の確認']].filter(([k])=>t.counts?.[k]>0).map(([k,label])=>'<span>'+label+' '+t.counts[k]+'問</span>').join('')+'</div>':'<small class="plan-mode">'+planMissionLabel[t.kind]+'</small>';
 return '<article class="plan-task '+(t.done?'plan-done':'')+'"><div class="plan-task-num">'+(t.done?'✓':i+1)+'</div><div class="plan-task-main"><h3>'+esc(t.title)+'</h3><p>'+esc(t.description)+'</p>'+details+'<p><strong>'+(t.done?'達成済み':t.kind==='quiz'?n+'/'+total+'問に挑戦・'+m.correct+'問正解':'未達成（クリアで達成）')+'</strong></p>'+bar(n,total,'#4a9178')+'</div>'+planBtn('planStart',t.id,t.done?'達成！':m.n?'つづきから':'挑戦する',!t.done,t.done)+'</article>'
}
function planToday(){
 const d=planEnsure(),n=planCountDone(d),s=d.settings;
 return '<section class="plan-hero"><div class="plan-pose-pair" aria-label="みなみちゃんとやまちゃん"><span class="plan-pose plan-minami" role="img" aria-label="地図を見るみなみちゃん"></span><span class="plan-pose plan-yama" role="img" aria-label="計画を書くやまちゃん"></span></div><div><small>'+esc(d.day)+' の計画</small><h2>'+(d.achieved?'きょうの目標を達成したね！':'きょうは何を発見しよう？')+'</h2><p>'+(d.achieved?'やまちゃん：学んだことをふり返ってみよう。次の冒険はいつでも始められるよ。':'みなみちゃん：どこから始めようか？ 一緒に計画を立てよう！')+'</p><div class="plan-hero-stat"><b>'+Math.min(n,d.target)+' / '+d.target+'件</b><span>'+s.minutes+'分コース（時間の目安）</span></div>'+bar(n,d.target,'#4a9178')+'</div></section>'+
 '<section class="panel plan-panel"><h2>きょうのおすすめ</h2><p>3つから好きな順番で'+d.target+'件に取り組もう。目標を達成した後もほかの冒険に挑戦できるよ。時間制限や報酬の没収はありません。</p>'+d.tasks.map(planTaskTile).join('')+'<p>学年・単元の設定は最初の知識クイズに使うよ。冒険は全国の内容から選んでいるよ。</p></section>'+
 '<section class="panel plan-panel"><h2>きょうのふり返り</h2><p>どんなことに気づいた？ 気持ちに合うものを選ぼう。</p><div class="plan-options">'+PLAN_REFLECT.map(s=>'<button data-act="planReflect" data-val="'+esc(s)+'" aria-pressed="'+(d.reflection===s)+'">'+s+'</button>').join('')+'</div><label class="plan-note">自分の言葉でふり返る（任意・180文字まで）<textarea maxlength="180" data-plan-note="day" placeholder="今日わかったこと、次に調べたいこと">'+esc(d.note||'')+'</textarea></label><small>この端末に自動保存するよ。名前や住所などの個人情報は書かないでね。</small></section>'
}
function planSettings(){
 const p=planState(),s=p.prefs,d=planEnsure(),changed=JSON.stringify(s)!==JSON.stringify(d.settings);
 return '<section class="panel plan-panel"><h2>自分のペースを決めよう</h2><p>学習時間は大まかな目安だよ。5分はおすすめ1件、10分は2件、15分は3件。冒険の内容によって時間は変わるよ。</p><div class="plan-course-grid">'+Object.entries(PLAN_COURSES).map(([v,c])=>'<button data-act="planSet" data-val="minutes:'+v+'" aria-pressed="'+(s.minutes===Number(v))+'"><b>'+v+'分</b><small>'+c.target+'件目標・知識 '+c.n+'問</small></button>').join('')+'</div><h3>学年</h3><div class="plan-options">'+['all','3','4','5'].map(v=>'<button data-act="planSet" data-val="grade:'+v+'" aria-pressed="'+(s.grade===v)+'">'+(v==='all'?'全学年':v+'年生')+'</button>').join('')+'</div><label class="plan-select">知識クイズの単元<select data-plan-setting="unit"><option value="all" '+(s.unit==='all'?'selected':'')+'>すべての単元</option>'+UNITS.filter(u=>s.grade==='all'||String(u.grade)===s.grade).map(u=>'<option value="'+u.id+'" '+(s.unit===u.id?'selected':'')+'>'+u.grade+'年・'+esc(u.title)+'</option>').join('')+'</select></label><h3>興味のある冒険</h3><div class="plan-options">'+PLAN_INTERESTS.map(([v,l])=>'<button data-act="planSet" data-val="interest:'+v+'" aria-pressed="'+(s.interest===v)+'">'+l+'</button>').join('')+'</div><h3>1週間の学習日数の目標</h3><div class="plan-options">'+[1,2,3,4,5,6,7].map(v=>'<button data-act="planSet" data-val="weeklyDays:'+v+'" aria-pressed="'+(s.weeklyDays===v)+'">'+v+'日</button>').join('')+'</div><p class="plan-message">'+(changed?'次の計画から新しい設定になるよ。まだ今日の計画を進めていなければ、今日から変更できるよ。':'設定を変更すると、次の計画に反映されるよ。')+'</p>'+planBtn('planRefresh',null,'きょうの計画に反映する',true,!changed||!planCanRefresh(d))+(changed&&!planCanRefresh(d)?'<p>きょうの進みぐあいはそのまま残すね。</p>':'')+'</section>'
}
function planWeek(){
 const p=planState(),key=planWeekKey(planDay(planWeekOffset*7)),w=planWeekStats(key),goal=p.prefs.weeklyDays,labels=['月','火','水','木','金','土','日'];
 return '<section class="panel plan-panel"><div class="plan-week-nav">'+planBtn('planWeek',-1,'‹ 前の週')+'<strong>'+key+' 〜 '+w.days[6]+'</strong>'+planBtn('planWeek',1,'次の週 ›',false,planWeekOffset>=0)+'</div><div class="plan-week-stats"><div><b>'+w.active+'日</b><small>学習日数</small></div><div><b>'+w.answered+'問</b><small>答えた問題</small></div><div><b>'+w.plans+'日</b><small>計画達成</small></div></div><p>学習日数の現在の目標 '+w.active+' / '+goal+'日 '+(w.active>=goal?'✓ 達成！':'')+'</p>'+bar(w.active,goal,'#5a9a76')+'<div class="plan-calendar">'+w.days.map((day,i)=>{const active=planNum(state.days[day])>0,d=p.days[day];return '<article class="'+(d?.achieved?'plan-day-done':active?'plan-day-active':'')+'"><small>'+labels[i]+'</small><b>'+day.slice(5).replace('-','/')+'</b><strong>'+(d?.achieved?'✓':active?'●':'―')+'</strong><small>'+planNum(state.days[day])+'問</small></article>'}).join('')+'</div><p>✓ 計画達成　● 学習した日　― お休み・これから。休んだ日も記録はなくならないよ。</p></section><section class="panel plan-panel"><h2>今週のふり返り</h2><p>前よりできるようになったこと、来週の目標を考えよう。</p><label class="plan-note">ふり返り（任意・180文字まで）<textarea maxlength="180" data-plan-note="week" placeholder="次はこんなことに挑戦したい">'+esc(p.weeks[key]?.note||'')+'</textarea></label><small>自動保存。個人情報は書かないでね。</small></section>'
}
function planGoals(){
 const p=planState(),g=p.goal,spec=PLAN_GOALS.find(x=>x[0]===g?.key),progress=g?(g.done?g.need:planGoalMetric(g)):0;
 return '<section class="panel plan-panel"><h2>少し先の目標</h2><p>今の自分からの成長を目指そう。すでに達成している分野は選ばなくてよいよ。</p>'+(g&&spec?'<div class="plan-current-goal"><h3>'+esc(spec[1])+'</h3><strong>'+progress+' / '+g.need+'　'+(g.done?'✓ 目標達成！':'挑戦中')+'</strong>'+bar(progress,g.need,'#499575')+'<p>始めた日：'+esc(g.day)+(g.done?'　達成日：'+esc(g.doneAt):'')+'</p>'+(!g.done?planBtn('planEndGoal',null,'今の目標をここまでにする'):'<p>次の目標を選んでみよう！</p>')+'</div>':'<p>まだ目標を選んでいないよ。</p>')+'<div class="plan-goals-grid">'+PLAN_GOALS.map(([key,title,amount,max,fn])=>{const remain=max===null?amount:Math.max(0,max-planNum(fn()));return '<article><h3>'+esc(title)+'</h3><p>'+(remain===0?'この分野はすべて達成済み':Math.min(amount,remain)+'件（または問）の成長を目指す')+'</p>'+planBtn('planGoal',key,'この目標にする',true,remain===0||!!(g&&!g.done))+'</article>'}).join('')+'</div></section><section class="panel plan-panel"><h2>これまでの目標</h2>'+(p.pastGoals.length?p.pastGoals.slice().reverse().map(g=>'<div class="plan-old-goal"><b>'+esc(PLAN_GOALS.find(x=>x[0]===g.key)?.[1]||'学習目標')+'</b><span>'+esc(g.day)+'　'+(g.done?'✓ 達成':'ここまで '+planNum(g.progress)+' / '+planNum(g.need))+'</span></div>').join(''):'<p>目標の記録がここに残るよ。</p>')+'</section>'
}
function planPage(){
 return pageHeader('マイ学習計画・総合冒険ナビ','自分の目標を選んで、社会科の冒険に出かけよう。')+'<nav class="plan-tabs" aria-label="学習計画メニュー">'+PLAN_TABS.map(([id,t])=>'<button data-act="planTab" data-val="'+id+'" aria-pressed="'+(planTab===id)+'">'+t+'</button>').join('')+'</nav>'+({today:planToday,settings:planSettings,week:planWeek,goals:planGoals}[planTab]||planToday)()
}


// Ver.1.23: mastery is a view of existing question and spaced-retrieval evidence.
// Each question belongs to exactly one thematic topic in its original unit.
const MT_TOPICS={
 town:[['map','地図と方位',/地図|方位|地図記号|方角|東西南北|縮尺/],['land','土地とまちのようす',/土地|住宅|田畑|商店|駅|道路|交通|川|地形|公共施設/],['survey','まちを調べる',/調べ|観察|見学|聞き取|市役所|地域/]],
 work:[['store','店と買い物',/店|買い物|商品|売|客|スーパー|レジ|商業/],['farm','農家の仕事',/農|畑|田|作物|野菜|果物|収穫/],['factory','工場と仕事',/工場|製品|機械|製造|働|仕事/]],
 safe:[['fire','消防と火災',/消火|消防|火事|火災|救急|１１９|119/],['police','警察と交通安全',/警察|交番|交通|事故|信号|110|１１０/],['community','地域の協力',/地域|防犯|見守|通学|安全|協力|連絡/]],
 change:[['tools','昔の道具とくらし',/道具|昔|洗濯|かまど|電気|冷蔵|井戸|生活/],['travel','交通とまちの変化',/交通|鉄道|道路|駅|乗り物|人口|住宅|市街/],['history','変化を調べ伝える',/年表|写真|資料|時代|歴史|聞き取|変化/]],
 pref:[['place','都道府県と県庁所在地',/県庁|所在地|都庁|道庁|府庁|県名|都道府県名/],['region','地方・位置と地図',/地方|位置|隣|北|南|東|西|地図|海|県境/],['features','各地の特色',/特産|産業|名物|農業|工業|観光|自然|文化/]],
 water:[['source','水源と水の確保',/水源|ダム|川|森林|貯水|取水|雨/],['purify','浄水・水道のしくみ',/浄水|水道|ろ過|塩素|消毒|配水|給水/],['sewage','下水処理と節水',/下水|汚水|節水|排水|再利用|生活/]],
 waste:[['collection','収集・ごみ処理',/収集|焼却|処分場|埋立|ごみ処理|清掃/],['recycle','分別・リサイクル',/分別|リサイクル|資源|再生|回収|容器/],['reduce','ごみを減らす工夫',/3R|３Ｒ|リデュース|リユース|減|再使用|食品ロス/]],
 disaster:[['quake','地震・津波',/地震|津波|震災|耐震|揺れ/],['flood','風水害・土砂災害',/洪水|台風|大雨|土砂|高潮|浸水|河川|雨/],['prepare','備えと助け合い',/避難|防災|備蓄|ハザード|訓練|避難所|協力/]],
 culture:[['heritage','伝統・文化財',/文化財|伝統|祭|工芸|歴史|保存|寺|城|神社/],['features','地域の特色',/地域|産業|名物|特産|観光|地形|自然/],['people','受け継ぐ人と工夫',/受け継|継承|職人|技術|保存|人々|工夫|協力/]],
 land:[['terrain','国土・地形',/山地|平野|台地|地形|山脈|海岸|河川|川|半島|島/],['climate','気候・季節',/気候|降水|気温|雪|季節|台風|梅雨|風/],['position','国土の位置・自然とくらし',/位置|領土|国土|緯度|経度|海|自然|くらし/]],
 food:[['rice','米・農業',/米|稲|水田|田植|農家|農業|収穫|野菜|果物|畜産/],['fish','水産業',/漁|水産|魚|養殖|海産|漁港/],['distribution','食料の流通と課題',/食料|輸入|自給|出荷|流通|食品|生産|消費/]],
 industry:[['factory','自動車・工場',/自動車|組立|部品|工場|製造|機械|品質/],['area','工業地域・種類',/工業地域|工業地帯|工業|鉄鋼|化学|製品|原料/],['trade','輸送・貿易',/貿易|輸出|輸入|輸送|港|物流|トラック/]],
 information:[['media','放送・報道',/放送|新聞|ニュース|テレビ|取材|報道|番組/],['network','情報の活用',/情報|通信|インターネット|ネット|ICT|データ|活用/],['literacy','情報を確かめる',/個人情報|著作権|信頼|確認|誤|安全|判断|比較/]],
 environment:[['forest','森林・自然保全',/森林|木|林業|自然|生態|生物|保全/],['pollution','公害と環境対策',/公害|汚染|大気|水質|騒音|四日市|水俣|環境/],['sustain','持続可能なくらし',/温暖化|再生可能|エネルギー|資源|循環|節約|持続/]],
 data:[['chart','グラフ・表',/グラフ|表|割合|比率|増減|推移|数値|統計/],['map','地図・写真・資料',/地図|写真|地形|資料|図/],['reason','比較・根拠・考察',/比較|理由|根拠|関係|考え|読み取|説明/]]
};
const mtTopics=u=>[...(MT_TOPICS[u]||[]),['other','その他・総合',null]];
const MT_QUESTIONS=Object.values(questionMap).filter(q=>unitMap[q.unit]);
const MT_INDEX=Object.fromEntries(UNITS.map(u=>[u.id,Object.fromEntries(mtTopics(u.id).map(t=>[t[0],[]]))]));
for(const q of MT_QUESTIONS){const topic=mtTopics(q.unit).find(t=>t[2]?.test(String(q.q)+' '+String(q.correct)))||['other'];MT_INDEX[q.unit][topic[0]].push(q)}
let mtTab='tree',mtGrade='all',mtUnit='',mtTopic='all',mtPageIndex=0;
const mtOptions=[['tree','知識の樹'],['map','知識マップ'],['recover','苦手をみがく']];
function mtState(){if(!state.mastery||typeof state.mastery!=='object'||Array.isArray(state.mastery))state.mastery={};return state.mastery}
function mtPool(unit='',topic='all'){return unit&&MT_INDEX[unit]?(topic==='all'?Object.values(MT_INDEX[unit]).flat():MT_INDEX[unit][topic]||[]):MT_QUESTIONS.filter(q=>mtGrade==='all'||String(unitMap[q.unit].grade)===mtGrade)}
function mtEvidence(q){const r=state.q[q.id],seen=Boolean(r&&r.seen>0),ok=seen&&r.last===true,review=seen?LAB_REVIEW.get(state,q.id):null,stable=ok&&review?.stage>=3;return {seen,ok,wrong:seen&&r.last===false,stable,due:ok&&LAB_REVIEW.due(state,q.id),recovered:ok&&r.wrong>0}}
function mtStats(pool){let o={total:pool.length,seen:0,ok:0,wrong:0,stable:0,due:0,recovered:0};for(const q of pool){const e=mtEvidence(q);for(const k of ['seen','ok','wrong','stable','due','recovered'])if(e[k])o[k]++}return o}
function mtAvailable(){return new Set(studyPool().map(q=>q.id))}
function mtBadgeCount(kind){let n=0;for(const [id,r] of Object.entries(state.q)){if(!questionMap[id]||!unitMap[questionMap[id].unit]||r?.last!==true)continue;if(kind==='recovered'?r.wrong>0:LAB_REVIEW.get(state,id)?.stage>=3)n++}return n}
function mtBadgeDefs(){return [['mt-recover-10','🌱','にがてを力に・芽','10種類の問題で誤答から直近正解へ',()=>mtBadgeCount('recovered'),10],['mt-recover-50','🌿','にがてを力に・葉','50種類の問題で誤答から直近正解へ',()=>mtBadgeCount('recovered'),50],['mt-stable-50','🌳','知識の樹・実り','50種類の問題で間隔復習ステージ3以上かつ直近正解',()=>mtBadgeCount('stable'),50],['mt-stable-200','🍎','知識の樹・大樹','200種類の問題で間隔復習ステージ3以上かつ直近正解',()=>mtBadgeCount('stable'),200]]}
function mtButton(act,val,label,primary=false,disabled=false){return '<button class="'+(primary?'primary':'secondary')+' mt-btn" data-act="'+act+'" data-val="'+esc(val)+'"'+(disabled?' disabled':'')+'>'+esc(label)+'</button>'}
function mtHomeCard(){return '<button class="mt-home" data-act="mtOpen"><span class="mt-home-tree" aria-hidden="true">🌳</span><span><strong>社会科マスタリー・知識の樹</strong><small>知っていること・復習したいことを見つけよう。</small></span><b aria-hidden="true">›</b></button>'}
function mtOpen(){if(view==='quiz')return;mtTab='tree';mtUnit='';mtTopic='all';go('mastery')}
function mtChooseUnit(id){if(view!=='mastery'||!unitMap[id])return;mtUnit=id;mtTopic='all';mtPageIndex=0;mtTab='map';go('mastery')}
function mtChangeTab(t){if(view!=='mastery'||!mtOptions.some(x=>x[0]===t))return;mtTab=t;mtUnit='';mtTopic='all';go('mastery')}
function mtActive(){const a=mtState().active;if(!a||!Array.isArray(a.ids)||!a.baseline||!a.ids.every(id=>questionMap[id])||!a.ids.length)return null;const left=a.ids.filter(id=>(state.q[id]?.seen||0)<=(a.baseline[id]||0));return {a,left}}
function mtScope(){return mtPool(mtUnit,mtTopic)}
function mtSelect(pool,mode,n=5){const available=mtAvailable(),candidates=pool.filter(q=>available.has(q.id)).map(q=>({q,e:mtEvidence(q)}));const order=x=>x.e.wrong?0:x.e.due?1:!x.e.seen?2:!x.e.stable?3:4;
return candidates.filter(x=>mode==='wrong'?x.e.wrong:mode==='due'?x.e.due:mode==='new'?!x.e.seen:true).sort((a,b)=>order(a)-order(b)||((state.q[a.q.id]?.lastAt||0)-(state.q[b.q.id]?.lastAt||0))||a.q.id.localeCompare(b.q.id)).slice(0,n).map(x=>x.q)}
function mtStart(mode){if(view!=='mastery'||!school.canPlay()||!['mix','wrong','due','new'].includes(mode))return;const old=mtActive();if(old&&old.left.length){toast('まずは途中のチャレンジを続けよう。');return}
const qs=mtSelect(mtScope(),mode);if(!qs.length){toast('いま取り組める問題はないよ。');return}
const title=(mtUnit?unitMap[mtUnit].title+'・':'')+({mix:'知識を育てる',wrong:'苦手克服',due:'復習予定',new:'新しい知識'}[mode]);const a={ids:qs.map(q=>q.id),baseline:Object.fromEntries(qs.map(q=>[q.id,state.q[q.id]?.seen||0])),title};mtState().active=a;save();mtResume()}
function mtResume(){if(view!=='mastery'||!school.canPlay())return;const p=mtActive();if(!p)return;if(!p.left.length){delete mtState().active;save();render();return}const available=mtAvailable(),qs=p.left.filter(id=>available.has(id)).map(id=>questionMap[id]);if(!qs.length){toast('いまは未解放の問題だよ。');return}planJourney=false;begin(qs,'知識の樹・'+p.a.title,qs.length);if(session)session.mastery=true}
function mtDiscard(){if(view!=='mastery'||!school.canPlay())return;delete mtState().active;save();render();toast('今までの答えと学習記録はそのままだよ。')}
function mtFinish(s){if(s?.mastery){const a=mtActive();if(a&&!a.left.length)delete mtState().active}}
function mtStatus(q){const e=mtEvidence(q);return !e.seen?'まだ知らない':e.wrong?'みがこう':e.stable?'実り':e.due?'復習の時期':'芽・葉'}
function mtMeter(s){return '<div class="mt-meter" role="img" aria-label="直近正解 '+s.ok+'問、定着 '+s.stable+'問、復習したい '+s.wrong+'問、全'+s.total+'問"><span style="width:'+percent(s.stable,s.total)+'%" class="mt-fruit"></span><span style="width:'+(s.total?100*(s.ok-s.stable)/s.total:0)+'%" class="mt-leaf"></span><span style="width:'+(s.total?100*s.wrong/s.total:0)+'%" class="mt-warm"></span></div>'}
function mtNumbers(s){return '<div class="mt-numbers"><span><b>'+s.seen+'</b> / '+s.total+'問 挑戦</span><span><b>'+s.ok+'</b>問 直近正解</span><span><b>'+s.stable+'</b>問 実り</span><span><b>'+s.wrong+'</b>問 みがこう</span></div>'}
function mtUnitCard(u){const s=mtStats(mtPool(u.id));return '<button class="mt-unit" data-act="mtUnit" data-val="'+u.id+'"><span class="mt-unit-icon">'+u.icon+'</span><span><strong>'+esc(u.title)+'</strong><small>'+s.ok+' / '+s.total+'問 直近正解・実り '+s.stable+'問</small>'+mtMeter(s)+'</span><span>›</span></button>'}
function mtYear(g){const units=UNITS.filter(u=>u.grade===g),s=mtStats(units.flatMap(u=>mtPool(u.id)));return '<section class="mt-branch mt-grade-'+g+'"><div><h3>'+g+'年生の枝</h3><p>'+s.stable+'問 実り / '+s.total+'問</p>'+mtMeter(s)+'</div><div class="mt-units">'+units.map(mtUnitCard).join('')+'</div></section>'}
function mtTabs(){return '<nav class="mt-tabs" aria-label="知識の樹メニュー">'+mtOptions.map(([t,label])=>'<button data-act="mtTab" data-val="'+t+'" aria-pressed="'+(mtTab===t)+'">'+label+'</button>').join('')+'</nav>'}
function mtGradeTabs(){return '<div class="mt-tabs" role="group" aria-label="学年">'+[['all','すべて'],['3','3年生'],['4','4年生'],['5','5年生']].map(([g,l])=>'<button data-act="mtGrade" data-val="'+g+'" aria-pressed="'+(mtGrade===g)+'">'+l+'</button>').join('')+'</div>'}
function mtTree(){const s=mtStats(MT_QUESTIONS);return '<section class="mt-hero"><div class="mt-hero-art plan-pose-pair"><span class="plan-pose plan-minami" role="img" aria-label="みなみちゃん"></span><span class="plan-pose plan-yama" role="img" aria-label="やまちゃん"></span></div><div><h2>学んだことが、樹の実りになるよ</h2><p>新しい知識は芽に。復習時期が来たら思い出して、少しずつ実りにしよう。</p>'+mtNumbers(s)+mtMeter(s)+'</div></section><section class="panel mt-tree"><div class="mt-tree-title"><span class="mt-canopy" aria-hidden="true">🌳</span><div><h2>わたしの知識の樹</h2><p>3つの学年・15単元。気になる枝をタップ！</p></div></div>'+mtGradeTabs()+[3,4,5].filter(g=>mtGrade==='all'||mtGrade===String(g)).map(mtYear).join('')+'<div class="mt-trunk" aria-hidden="true"></div></section>'+mtLegend()}
function mtLegend(){return '<section class="panel mt-legend"><h3>育ち方の目安</h3><p><b>芽・葉</b>：直近の答えが正解。<b>実り</b>：直近正解で、間隔を空けた復習のステージが3以上。<b>みがこう</b>：直近の答えが不正解。</p><p>実りは知識が定着しつつある目安で、テスト評価ではないよ。忘れても、バッジや前の記録はなくならないよ。</p></section>'}
function mtActionPanel(pool){const access=mtAvailable(),n={mix:0,wrong:0,due:0,new:0};for(const q of pool){if(!access.has(q.id))continue;n.mix++;const e=mtEvidence(q);if(e.wrong)n.wrong++;if(e.due)n.due++;if(!e.seen)n.new++}
return '<div class="mt-study-actions">'+[['mix','おすすめ最大5問'],['wrong','苦手 最大5問'],['due','復習予定 最大5問'],['new','新しい問題 最大5問']].map(([k,l])=>mtButton('mtStart',k,l+'（'+n[k]+'問）',k==='mix',!n[k])).join('')+'</div>'}
function mtQuestionList(pool){const size=12,pages=Math.max(1,Math.ceil(pool.length/size)),page=Math.max(0,Math.min(mtPageIndex,pages-1)),access=mtAvailable();return '<section class="panel mt-question-list"><h3>知識のチェックリスト</h3><p>問題ごとの今の育ち方を確かめよう。</p><div class="mt-question-rows">'+pool.slice(page*size,(page+1)*size).map(q=>'<div class="mt-question"><span>'+esc(q.q)+'</span><b class="mt-status '+(mtEvidence(q).wrong?'mt-status-wrong':mtEvidence(q).stable?'mt-status-fruit':'')+'">'+esc(access.has(q.id)?mtStatus(q):'未解放')+'</b></div>').join('')+'</div><div class="mt-pagination">'+mtButton('mtListPage',-1,'‹ 前へ',false,page===0)+'<span>'+(page+1)+' / '+pages+'</span>'+mtButton('mtListPage',1,'次へ ›',false,page===pages-1)+'</div></section>'}
function mtMap(){if(!mtUnit)return '<section class="panel"><h2>単元から知識を見つけよう</h2>'+mtGradeTabs()+'<div class="mt-units">'+UNITS.filter(u=>mtGrade==='all'||String(u.grade)===mtGrade).map(mtUnitCard).join('')+'</div></section>';
const u=unitMap[mtUnit],pool=mtScope(),s=mtStats(pool),available=mtAvailable();
return '<section class="panel mt-detail">'+mtButton('mtBack','','‹ 単元一覧')+'<h2>'+u.icon+' '+esc(u.title)+'</h2><p>問題の話題を手がかりにした知識の分類だよ。</p><div class="mt-topics">'+[['all','単元すべて'],...mtTopics(u.id)].map(([id,name])=>{const qs=mtPool(u.id,id),v=mtStats(qs);return '<button class="mt-topic" data-act="mtTopic" data-val="'+id+'" aria-pressed="'+(mtTopic===id)+'"><strong>'+esc(name)+'</strong><small>'+v.ok+' / '+v.total+'問 直近正解</small>'+mtMeter(v)+'</button>'}).join('')+'</div>'+mtNumbers(s)+mtMeter(s)+mtActionPanel(pool)+'<p class="muted">今取り組める問題 '+pool.filter(q=>available.has(q.id)).length+'問。未解放の問題は通常の冒険で解放しよう。</p></section>'+mtQuestionList(pool)+mtLegend()}
function mtRecover(){const pool=mtPool(),s=mtStats(pool),bad=pool.filter(q=>mtEvidence(q).wrong),due=pool.filter(q=>mtEvidence(q).due);return '<section class="panel"><h2>昨日より一歩前へ</h2>'+mtGradeTabs()+'<div class="mt-recover-summary"><div><b>'+s.wrong+'</b><span>みがきたい問題</span></div><div><b>'+s.due+'</b><span>復習の時期</span></div><div><b>'+s.recovered+'</b><span>誤答から直近正解へ</span></div></div>'+mtActionPanel(pool)+'<h3>気になる単元から選ぶ</h3><div class="mt-units">'+UNITS.filter(u=>(mtGrade==='all'||String(u.grade)===mtGrade)&&([...bad,...due].some(q=>q.unit===u.id))).map(mtUnitCard).join('')+'</div>'+(!bad.length&&!due.length?'<p>今は復習予定・苦手の問題はないよ。新しい問題にも挑戦しよう！</p>':'')+'</section>'+mtLegend()}
function mtPage(){const a=mtActive(),active=a&&a.left.length?'<section class="panel mt-resume"><h3>途中のチャレンジ：'+esc(a.a.title)+'</h3><p>残り '+a.left.length+' / '+a.a.ids.length+'問</p>'+mtButton('mtResume','','続きを始める',true)+mtButton('mtDiscard','','計画だけ終了（答えは残す）')+'</section>':'';
return pageHeader('社会科マスタリー・知識の樹','知識を見つけ、みがき、育てよう。')+mtTabs()+active+({tree:mtTree,map:mtMap,recover:mtRecover}[mtTab]||mtTree)()}

LAB_REVIEW.init(state);worldProfile();ensureAdv();initRanks();ensureQuests();ensureMuseum();ensureRail();ensureStory();ensureIndustry();ensureDisasterTown();updateBadges();growthReady=true;save();render();
school.attach(save,()=>view==='quiz');
if(typeof window.setInterval==='function')window.setInterval(()=>{if(['home','planner'].includes(view)&&!planState().days[japanDay()]){save();render()}else if(['home','adventure','quests'].includes(view)&&ensureQuests().daily?.day!==japanDay())render()},30000);
document.addEventListener('visibilitychange',()=>{if(document.hidden)return;if(['home','planner'].includes(view)&&!planState().days[japanDay()]){save();render()}else if(['home','adventure','quests'].includes(view)&&ensureQuests().daily?.day!==japanDay())render()});
})();

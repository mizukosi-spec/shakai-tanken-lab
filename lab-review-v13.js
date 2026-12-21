/* Additive spaced retrieval state; the original q records and player key are unchanged. */
const LAB_REVIEW=(()=>{
 const DAY=86400000, periods=[1,3,7,14,30];
 const day=(now=Date.now())=>Math.floor((now+9*3600000)/DAY);
 const dates=n=>new Date(n*DAY).toISOString().slice(0,10);
 const init=s=>{
  if(!s.labReview||typeof s.labReview!=='object')s.labReview={};
  const r=s.labReview;if(!r.items||typeof r.items!=='object')r.items={};
  if(!r.daily||typeof r.daily!=='object')r.daily={};
  if(!Number.isFinite(r.recovered))r.recovered=0;
  if(!s.labActive||typeof s.labActive!=='object')s.labActive={};
  return r;
 };
 const get=(s,id,now=Date.now())=>{
  const r=init(s).items[id];if(r&&Number.isInteger(r.stage)&&r.stage>=0&&r.stage<=5&&Number.isInteger(r.due))return r;
  const old=s.q[id];if(!old||typeof old.last!=='boolean')return null;
  const prior=old.lastAt?day(old.lastAt):day(now)-1;
  return {stage:old.last?1:0,due:old.last?prior+1:prior,lastDay:prior,hadWrong:!!old.wrong};
 };
 const due=(s,id,now=Date.now())=>{const r=get(s,id,now);return !!r&&r.due<=day(now)};
 const record=(s,id,ok,old,now=Date.now())=>{
  const r=init(s),today=day(now),previous=r.items[id]||(()=>{if(!old)return null;const d=old.lastAt?day(old.lastAt):today-1;return {stage:old.last?1:0,due:old.last?d+1:d,lastDay:d,hadWrong:!!old.wrong}})();
  let stage=0,until=today;
  if(ok){
   stage=previous?.stage||1;
   if(previous&&previous.stage>0&&previous.lastDay<today&&previous.due<=today)stage=Math.min(5,previous.stage+1);
   if(previous?.stage>0&&previous.due>today){until=previous.due;}else until=today+periods[stage-1];
  }
  const recovered=!!previous?.hadWrong||!ok;
  const firstRecovery=ok&&previous?.stage===0&&!previous?.recoveredOnce;
  if(firstRecovery)r.recovered++;
  r.items[id]={stage,due:until,lastDay:today,hadWrong:recovered,recoveredOnce:!!previous?.recoveredOnce||firstRecovery};
  const k=dates(today),d=r.daily[k]||{right:0,total:0,reviewed:0};d.total++;if(ok)d.right++;if(previous&&previous.due<=today)d.reviewed++;r.daily[k]=d;
  Object.keys(r.daily).sort().slice(0,-90).forEach(k=>delete r.daily[k]);
  return r.items[id];
 };
 return {day,dates,init,get,due,record};
})();

// Ver.1.21: educational exhibits derived from the established 188-card catalog.
// Budget, visitor feedback and museum advancement are fictional game mechanics.
const CURATOR_DATA=(()=>{
 const entries=ADVENTURE.rows.flatMap(p=>p.cards.map(c=>({p,c})));
 const byCard=Object.fromEntries(entries.map(e=>[e.c.id,e]));
 const questionFor=(id,title,items,kind,index)=>{
  const a=items[index%items.length],b=items.find(e=>e.c.id!==a.c.id&&(kind==='theme'?e.p.id!==a.p.id:e.c.category!==a.c.category))||items.find(e=>e!==a);
  let q,correct,wrong,ex;
  if(kind==='pref'){
   q=title+'：展示品「'+a.c.name+'」に付ける説明ラベルとして、図鑑の資料と合っているものは？';
   correct=a.c.desc;wrong=items.filter(e=>e!==a).map(e=>e.c.desc);ex=a.p.name+'の'+a.c.name+'：'+a.c.desc;
  }else if(kind==='region'){
   q=title+'：'+a.p.name+'の'+a.c.name+'と'+b.p.name+'の'+b.c.name+'を並べる。2つの資料をまとめる見出しはどれ？';
   correct=a.p.region+'の'+ADVENTURE.topics[a.c.category]+'と'+ADVENTURE.topics[b.c.category];
   wrong=ADVENTURE.regions.filter(r=>r!==a.p.region).slice(0,3).map(r=>r+'の'+ADVENTURE.topics[a.c.category]+'と'+ADVENTURE.topics[b.c.category]);
   ex=a.p.name+'も'+b.p.name+'も'+a.p.region+'の地域です。'+a.c.name+'：'+a.c.desc+'／'+b.c.name+'：'+b.c.desc;
  }else{
   q=title+'：'+a.p.name+'の'+a.c.name+'と'+b.p.name+'の'+b.c.name+'は、どんな共通テーマで展示できる？';
   correct=ADVENTURE.topics[a.c.category];wrong=ADVENTURE.topics.filter((_,i)=>i!==a.c.category);
   ex='2つとも図鑑では「'+correct+'」の分類です。'+a.c.name+'：'+a.c.desc+'／'+b.c.name+'：'+b.c.desc;
  }
  return {id:'curator-q-'+id,unit:'data',level:2,q,correct,opts:[correct,...wrong],ex,source:ADVENTURE.newQuestions.find(q=>q.id===a.c.questionId)?.source||ADVENTURE.sources.geo};
 };
 const make=(id,title,kind,items,index,description,region='')=>({id,title,kind,region,cards:items.map(e=>e.c.id),description,question:questionFor(id,title,items,kind,index)});
 const exhibits=[
 ...ADVENTURE.rows.map((p,i)=>make('pref-'+p.id,p.name+'の特色展','pref',entries.filter(e=>e.p.id===p.id),i,'地形や産業、文化を、2点の資料から紹介しよう。',p.region)),
 ...ADVENTURE.regions.map((r,i)=>make('region-'+i,r+(r==='北海道'?'':'地方')+'まるごと展','region',entries.filter(e=>e.p.region===r),i,'同じ地方の地域や異なる分野を比べてみよう。',r)),
 ...ADVENTURE.topics.map((t,i)=>make('theme-'+i,t+'の全国比較展','theme',entries.filter(e=>e.c.category===i),i*7,'違う都道府県の同じテーマの資料を比べてみよう。'))
 ];
 const plans=[
 {name:'じっくり観察コース',desc:'展示ケースと詳しい説明を充実させる。',cost:[2,2,1],scores:[9,6,5],comment:'細かな違いをじっくり観察できるね。短い説明も用意すると見やすいよ。'},
 {name:'比較・発見コース',desc:'2点を並べ、共通点と違いに注目する。',cost:[2,1,2],scores:[7,7,7],comment:'資料を比べて、自分で発見できるね。根拠になる短い説明を添えよう。'},
 {name:'体験・交流コース',desc:'クイズや来館者同士の対話を中心にする。',cost:[1,1,3],scores:[5,9,7],comment:'楽しく交流できるね。体験の後に資料を確かめると理解が深まるよ。'}
 ];
 const levels=[{n:0,name:'小さな資料室',decor:'木の展示台'},{n:3,name:'地域の博物館',decor:'グリーンの壁面'},{n:10,name:'探究ミュージアム',decor:'青の展示ケース'},{n:25,name:'全国交流館',decor:'金色の案内板'},{n:47,name:'日本全国博物館',decor:'夜空の展示ホール'},{n:59,name:'全国学芸員マスター',decor:'虹色の記念ホール'}];
 return {entries,byCard,exhibits,byId:Object.fromEntries(exhibits.map(e=>[e.id,e])),questions:exhibits.map(e=>e.question),plans,levels,reasons:['地域ならではの特色を伝える','資料の共通点を伝える','資料の違いを伝える','くらしや仕事との関係を伝える','もっと調べたい問いを伝える']};
})();

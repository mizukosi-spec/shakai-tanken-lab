// Learning network (representative stations, not a timetable or a direct-service map).
// Station positions are rounded for a schematic educational display.
const RAIL_DATA=(()=>{
 const source={
  east:['JR東日本 路線図','https://www.jreast.co.jp/map/'],
  central:['JR東海 路線図','https://railway.jr-central.co.jp/route-map/'],
  west:['JR西日本 営業線区','https://www.westjr.co.jp/company/info/issue/data/pdf/data2026_07.pdf'],
  hokkaido:['JR北海道 北海道路線図','https://www.jrhokkaido.co.jp/corporate/company/com_02.html'],
  kintetsu:['近畿日本鉄道 路線図','https://www.kintetsu.co.jp/station/'],
  chizu:['智頭急行 特急スーパーいなば','https://www.chizukyu.co.jp/chizukyu/jikoku_unchin/superhakuto/'],
  shikoku:['JR四国 路線図','https://www.jr-shikoku.co.jp/global/pdf_guide/kantaiji.pdf'],
  kyushu:['JR九州 路線図','https://www.jrkyushu.co.jp/railway/routemap/index.html'],
  air:['那覇空港 就航都市一覧','https://www.naha-airport.co.jp/flight/city_list/'],
  okinawa:['沖縄観光情報WEBサイト ゆいレール','https://www.okinawastory.jp/access/info/monorail']
 };
 const stationRows=[
  ['札幌',141.35,43.07],['新青森',140.69,40.83],['盛岡',141.14,39.70],['仙台',140.88,38.26],['秋田',140.13,39.72],['山形',140.33,38.25],['福島',140.46,37.75],
  ['水戸',140.48,36.37],['宇都宮',139.90,36.56],['高崎',139.01,36.32],['大宮',139.62,35.91],['千葉',140.11,35.61],['東京',139.77,35.68],['新横浜',139.62,35.51],
  ['新潟',139.06,37.91],['富山',137.21,36.70],['金沢',136.65,36.58],['福井',136.22,36.06],['甲府',138.57,35.67],['長野',138.19,36.64],['岐阜',136.76,35.41],['静岡',138.39,34.97],['名古屋',136.88,35.17],
  ['津',136.51,34.73],['米原',136.29,35.31],['京都',135.76,34.99],['新大阪',135.50,34.73],['新神戸',135.20,34.71],['奈良',135.82,34.68],['和歌山',135.19,34.23],
  ['鳥取',134.23,35.49],['松江',133.06,35.46],['岡山',133.92,34.67],['広島',132.48,34.40],['新山口',131.40,34.09],['徳島',134.55,34.07],['高松',134.05,34.35],['松山',132.75,33.84],['高知',133.54,33.57],
  ['博多',130.42,33.59],['佐賀',130.30,33.26],['長崎',129.87,32.75],['熊本',130.69,32.79],['大分',131.61,33.23],['宮崎',131.43,31.92],['鹿児島中央',130.54,31.58],['県庁前',127.68,26.21]
 ];
 const stations=stationRows.map(([name,lon,lat],i)=>({id:i+1,name,lon,lat,pref:ADVENTURE.byId[i+1].name,region:ADVENTURE.byId[i+1].region}));
 const byId=Object.fromEntries(stations.map(s=>[s.id,s]));
 // Via labels refer to a simplified corridor; transfers/intermediate stops are omitted.
 const edgeRows=[
  [1,2,'函館本線・室蘭本線など／北海道新幹線（新函館北斗乗換）','mixed','hokkaido'],
  [2,3,'東北新幹線','shinkansen','east'],[3,4,'東北新幹線','shinkansen','east'],[3,5,'秋田新幹線','shinkansen','east'],
  [4,7,'東北新幹線','shinkansen','east'],[7,6,'山形新幹線','shinkansen','east'],[7,9,'東北新幹線','shinkansen','east'],[9,11,'東北新幹線','shinkansen','east'],
  [11,13,'東北新幹線など','shinkansen','east'],[11,10,'上越新幹線','shinkansen','east'],[10,15,'上越新幹線','shinkansen','east'],[10,20,'北陸新幹線','shinkansen','east'],
  [13,8,'常磐線など','rail','east'],[13,12,'総武線（快速）','rail','east'],[13,14,'東海道新幹線','shinkansen','central'],[13,19,'中央線・中央本線','rail','east'],[19,20,'中央本線・篠ノ井線（塩尻方面経由）','rail','east'],
  [14,22,'東海道新幹線','shinkansen','central'],[22,23,'東海道新幹線','shinkansen','central'],[23,20,'中央本線・篠ノ井線','rail','central'],
  [20,16,'北陸新幹線','shinkansen','east'],[16,17,'北陸新幹線','shinkansen','west'],[17,18,'北陸新幹線','shinkansen','west'],
  [18,25,'北陸新幹線・北陸本線（敦賀乗換）','mixed','west'],[23,21,'東海道本線','rail','central'],[21,25,'東海道本線','rail','central'],[23,25,'東海道新幹線','shinkansen','central'],
  [23,24,'近鉄名古屋線','rail','kintetsu'],[25,26,'東海道新幹線','shinkansen','central'],[26,27,'東海道新幹線','shinkansen','central'],[26,29,'JR奈良線','rail','west'],
  [24,29,'近鉄名古屋線・大阪線・橿原線など（近鉄奈良から徒歩連絡）','mixed','kintetsu'],
  [27,30,'大阪駅方面・阪和線など','rail','west'],[27,28,'山陽新幹線','shinkansen','west'],[28,33,'山陽新幹線','shinkansen','west'],
  [33,34,'山陽新幹線','shinkansen','west'],[34,35,'山陽新幹線','shinkansen','west'],[35,40,'山陽新幹線・新関門トンネル','shinkansen','west'],
  [33,31,'因美線・智頭急行線など（上郡方面経由）','rail','chizu'],[31,32,'山陰本線','rail','west'],[32,33,'山陰本線・伯備線・山陽本線','rail','west'],
  [33,37,'瀬戸大橋線（本四備讃線など）','rail','shikoku'],[37,36,'高徳線','rail','shikoku'],[37,38,'予讃線','rail','shikoku'],[37,39,'予讃線・土讃線','rail','shikoku'],
  [40,41,'鹿児島本線・長崎本線','rail','kyushu'],[41,42,'長崎本線・佐世保線・西九州新幹線（武雄温泉乗換）','mixed','kyushu'],
  [40,43,'九州新幹線','shinkansen','kyushu'],[43,46,'九州新幹線','shinkansen','kyushu'],[40,44,'鹿児島本線・日豊本線など','rail','kyushu'],
  [44,45,'日豊本線','rail','kyushu'],[45,46,'日豊本線','rail','kyushu'],
  [46,47,'空港連絡バス・飛行機・ゆいレール（那覇空港から県庁前）','air','air']
 ];
 const edges=edgeRows.map(([a,b,via,kind,src])=>({a,b,id:[a,b].sort((x,y)=>x-y).join('-'),via,kind,source:source[src]}));
 const adjacency=Object.fromEntries(stations.map(s=>[s.id,[]]));
 edges.forEach(e=>{adjacency[e.a].push({id:e.b,edge:e});adjacency[e.b].push({id:e.a,edge:e})});
 const questions=stations.map(s=>{
  const id='rail-'+s.id;
  if(s.id===47)return {id,unit:'land',pref:s.id,level:2,q:'鹿児島から沖縄の県庁前駅へ向かう学習ルート。海を渡るために使う交通手段の組み合わせは？',correct:'空港連絡バス・飛行機・モノレール',opts:['空港連絡バス・飛行機・モノレール','新幹線だけ','地下鉄だけ','路面電車だけ'],ex:'沖縄と九州を結ぶ鉄道路線はありません。那覇空港からは沖縄都市モノレール（ゆいレール）を利用できます。',source:source.okinawa};
  const nearby=adjacency[s.id].filter(n=>n.edge.kind!=='air');
  const route=nearby[(s.id-1)%nearby.length],target=byId[route.id];
  const excluded=new Set([s.id,...adjacency[s.id].map(n=>n.id)]);
  const distractors=stations.filter(t=>!excluded.has(t.id));
  const offset=(s.id*7)%distractors.length;
  const ds=[...distractors.slice(offset),...distractors.slice(0,offset)].slice(0,3);
  const label=t=>t.name+'駅（'+t.pref+'）';
  const correct=label(target);
  return {id,unit:'pref',pref:s.id,level:2,q:'学習用の鉄道の旅マップで、'+label(s)+'とつながっている代表駅はどれ？',correct,opts:[correct,...ds.map(label)],ex:label(s)+'から'+label(target)+'へは、'+route.edge.via+'を使う学習ルートを選べます。途中の駅や乗換は省略しているよ。',source:route.edge.source};
 });
 return {stations,byId,edges,adjacency,questions,questionById:Object.fromEntries(questions.map(q=>[q.pref,q])),source,start:23};
})();

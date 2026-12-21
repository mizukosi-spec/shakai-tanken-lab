/* Ver.1.18 — stable IDs, original character assets and educational growth data. */
const GROWTH_DATA=(()=>{
const abilities=[
 ['knowledge','知識力','単元の問題を初めて正解する','units','#3976bc',1500],
 ['geography','地理力','全国たんけん・鉄道の問題と地域の発見','adventure','#18887a',200],
 ['materials','資料活用力','資料読み取りの問題と資料クリア','lab','#8b65b5',120],
 ['inquiry','探究力','依頼や全国ストーリーの問題と達成','quests','#d28b36',235],
 ['solution','課題解決力','産業・防災の問題と認定','industry','#cf6962',49],
 ['review','復習力','苦手の克服と間隔を空けた復習','spaced','#659d44',100]
];
const ranks=['見習いたんけん隊員','たんけん隊員','地域の探究者','地理冒険家','社会科研究員','日本全国冒険家','地域研究マスター','社会科博士','全国探究マスター','伝説の冒険者','日本全国たんけん大使'];
const grades=['ベーシック','ブロンズ','シルバー','ゴールド','レインボー'];
const tools=[
 ['bag','リュック','🎒','knowledge'],['compass','コンパス','🧭','geography'],['camera','カメラ','📷','materials'],['lens','虫めがね','🔎','inquiry'],['notebook','調査ノート','📓','knowledge'],['map','地図','🗺️','geography'],['binocular','双眼鏡','▣','solution'],['passport','たんけんパスポート','📔','review'],['medal','冒険メダル','🏅','inquiry']
];
const equipment=tools.flatMap(([id,name,icon,ability])=>grades.map((grade,i)=>({id:id+'-'+i,type:id,name:grade+' '+name,icon,ability,grade,i,level:[1,10,25,50,80][i],score:[0,5,15,35,60][i]})));
const skillsByAbility=[
 [['学びの入口','学年を選んで単元を探そう。','units'],['知識の整理','単元ごとの理解度を確かめよう。','units'],['知識の応用','総合チャレンジで知識をつなごう。','daily'],['知識の地図','学習記録から次の単元を選ぼう。','records'],['社会科の達人','得意と苦手を見直して学習を計画しよう。','review']],
 [['地図の手がかり','全国地図で行きたい県を見つけよう。','adventure'],['旅の案内人','鉄道の駅と地域のつながりを確かめよう。','rail'],['地域発見','図鑑で土地の特色を比べよう。','advCollection'],['旅の記録者','鉄道スタンプから未訪問の駅を探そう。','railPassport'],['全国地理マスター','全国の物語から地域間のつながりを考えよう。','story']],
 [['資料の見方','題名・出典・凡例を確認してみよう。','lab'],['比較の目','2つの資料から違いを見つけよう。','lab'],['地図読解','地域地図の位置と特色に注目しよう。','adventure'],['展示の工夫','図鑑の発見を博物館で整理しよう。','museum'],['資料研究家','資料から分かった根拠を説明できるか確かめよう。','lab']],
 [['問いのたね','地域の依頼から気になる問いを見つけよう。','quests'],['探究の計画','今日の依頼から調査の目標を立てよう。','quests'],['物語の探究','地域の人々の工夫を物語で調べよう。','story'],['探究の記録','クリアした依頼で発見を振り返ろう。','questRecord'],['全国の研究者','複数の地域のくらしを比べよう。','story']],
 [['計画の第一歩','産業の条件を確認して選択しよう。','industry'],['備えの視点','架空の防災マップの凡例を読もう。','disasterTown'],['選択の工夫','産業で別の計画を試し、結果を比べよう。','industry'],['助け合いの計画','誰もが安心できる防災計画を考えよう。','disasterTown'],['まちづくり研究家','計画の結果と理由を振り返ろう。','industry']],
 [['再挑戦','苦手な問題にもう一度挑戦しよう。','review'],['思い出す力','今日の復習予定から選ぼう。','spaced'],['こつこつの力','カードの育成で繰り返し学ぼう。','grow'],['学び直し名人','学習記録で前の自分と比べよう。','records'],['復習マスター','忘れる前の復習で知識を確かめよう。','spaced']]
];
const skills=abilities.flatMap(([id],a)=>skillsByAbility[a].map(([name,hint,route],i)=>({id:id+'-'+i,ability:id,name,hint,route,score:[2,8,20,40,70][i]})));
const teams=[
 ['はじめのなかま','単元で5問正解・最初の図鑑カード',['knowledge',5,'cards',1],'units'],
 ['発見のなかま','県たんけん1県・資料1つクリア',['pref',1,'lab',1],'adventure'],
 ['旅するなかま','鉄道3駅・依頼3件クリア',['rail',3,'quest',3],'rail'],
 ['調べるなかま','資料5つ・物語3県クリア',['lab',5,'story',3],'lab'],
 ['助け合うなかま','産業1件・防災1件認定',['sim',1,'def',1],'industry'],
 ['知恵をつなぐ隊','県たんけん10県・図鑑20枚',['pref',10,'cards',20],'adventure'],
 ['地域研究チーム','依頼25件・資料20つ',['quest',25,'lab',20],'quests'],
 ['未来を考える隊','産業10件・防災10件',['sim',10,'def',10],'disasterTown'],
 ['全国たんけん隊','鉄道30駅・物語30県',['rail',30,'story',30],'rail'],
 ['日本全国の大親友','47県たんけん・物語8章クリア',['pref',47,'chapter',8],'story']
].map(([name,desc,goals,route],i)=>({id:'team-'+(i+1),name,desc,goals,route}));
const memories=[
 ['はじめの発見','correct',1],['学びの芽','correct',10],['小さな研究家','correct',50],['100の発見','correct',100],['知識の森','correct',500],['知識の大冒険','correct',1500],
 ['最初の宝物','cards',1],['図鑑の第一歩','cards',4],['発見の展示会','cards',20],['地域の宝探し','cards',50],['大きな図鑑','cards',100],['全国図鑑完成','cards',188],
 ['はじめての駅','rail',1],['鉄道の旅人','rail',10],['全国鉄道の旅','rail',47],['最初の県たんけん','pref',1],['地域をめぐる旅','pref',10],['日本全国制覇','pref',47],
 ['初めての依頼','quest',1],['まちの頼れる仲間','quest',10],['地域の研究隊','quest',100],['全国の依頼達成','quest',235],['資料探検の一歩','lab',1],['資料読み取り名人','lab',20],
 ['資料ラボ大完成','lab',120],['地域の物語','story',1],['全国の物語','chapter',8],['産業を支える仕事','sim',1],['安心して暮らせるまち','def',1],['日本全国たんけん大使','level',100]
].map(([name,key,goal],i)=>({id:'memory-'+(i+1),name,key,goal,index:i}));
const names={correct:'初めて正解した問題',knowledge:'単元の初正解',cards:'図鑑カード',pref:'県たんけん',rail:'鉄道スタンプ',quest:'依頼',lab:'資料',story:'物語の県',chapter:'物語の章',sim:'産業認定',def:'防災認定',level:'冒険者レベル'};
return {abilities,ranks,grades,equipment,skills,teams,memories,names};
})();

import {test} from 'node:test';
import {strict as assert} from 'node:assert';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {normalizeNames,namesSeries,rankNames,selectedNameRanks,nameMatches,normalizeLocalities,filterLocalities,NO_DISTRICT} from '../src/query/israel.js';
import {readSaved,writeSaved,addSaved} from '../src/dashboard/store.js';
const read=file=>readFileSync(new URL(`../data/israel/${file}`,import.meta.url));
const json=file=>JSON.parse(read(file));
const m=json('meta.json');
const counts=json('names-0.json');
const boys=json('names-1.json');
const snapshots=new Map([['0',counts],['1',boys]]);
const series=(filters,label=({name})=>name)=>namesSeries(snapshots,filters,m.firstYear,label);
const pairs=(...names)=>names.map(name=>({name,group:'0'}));
const norm=raw=>normalizeNames(raw,m.groups,m.firstYear,m.lastYear);

test('eight CBS groups and a complete Ministry snapshot match the SHA-256 manifest',()=>{
 assert.equal(m.groups.length,8);
 assert.equal(m.localitiesCount,1017);
 const rows=json('localities.json');
 assert.equal(rows.length,m.localitiesCount);
 assert.equal(new Set(rows.map(r=>r.id)).size,1017);
 assert.equal(rows.filter(r=>!r.district).length,8);
 assert.ok(rows.every(r=>!Object.hasOwn(r,'lat')&&!Object.hasOwn(r,'lon')));
 for(const [file,expected] of Object.entries(m.files))assert.equal(createHash('sha256').update(read(file)).digest('hex'),expected,file);
 for(const group of m.groups){
  const groupData=json(group.file);
  assert.equal(Object.keys(groupData).length,group.names);
  for(const values of Object.values(groupData))assert.ok(values.length===76&&values.every(v=>v===null||Number.isInteger(v)&&v>=0));
 }
});

test('workbook slice matches checked examples and separates unpublished, zero, and comma-formatted counts',()=>{
 const latest=series(norm({start:2024,end:2024}));
 assert.deepEqual(latest,{labels:['2024'],series:[{label:'נועה',data:[948]},{label:'מאיה',data:[1089]}]});
 const early=series(norm({start:1949,end:1951,names:['אאוגניה','']}));
 assert.deepEqual(early.series[0].data,[null,0,0]);
 assert.equal(json('names-3.json')['מוחמד'].at(-1),2257);
 assert.deepEqual(nameMatches([['נועה',1]],'נוֹעָה',m.groups)[0],{name:'נועה',group:'0'});
 assert.deepEqual(norm({group:'__proto__',start:'wrong',end:3000,names:[' נועה ','מאיה','']}),norm());
 assert.deepEqual(series(norm({names:['constructor','__proto__']})).series,[]);
});

test('locality search and district filters do not invent missing district values',()=>{
 const rows=json('localities.json');
 assert.deepEqual(filterLocalities(rows,normalizeLocalities({q:' שחר ',district:'דרום'})).map(r=>r.name),['שחר','שחרות']);
 assert.equal(filterLocalities(rows,{q:'שחר',district:'תל אביב'}).length,0);
 assert.equal(filterLocalities(rows,{q:'',district:NO_DISTRICT}).length,8);
});

test('previous dashboard cards and new per-source filters and view modes survive together',()=>{
 const storage={saved:'',getItem(){return this.saved;},setItem(_,v){this.saved=v;}};
 const old={id:'old',kind:'places',filters:{q:'חיפה',country:'Israel'}};
 const names=addSaved([old],'names',norm(),'names','table');
 const combined=addSaved(names.items,'localities',{q:'שחר',district:'דרום'},'localities','table');
 assert.equal(addSaved(combined.items,'names',norm(),'same','table').status,'duplicate');
 assert.equal(addSaved(combined.items,'names',norm(),'other','chart').status,'saved');
 writeSaved(combined.items,storage);
 assert.deepEqual(readSaved(storage),[old,{id:'names',kind:'names',filters:norm(),view:'table'},{id:'localities',kind:'localities',filters:{q:'שחר',district:'דרום'},view:'table'}]);
});


test('normalize and query one to five distinct names, including old two-slot cards',()=>{
 assert.deepEqual(norm({names:[' נועה ','']}).names,pairs('נועה'));
 assert.deepEqual(norm({names:['','נועה','נועה','מאיה','תמר','אביגיל','אדל','שרה']}).names,pairs('נועה','מאיה','תמר','אביגיל','אדל'));
 assert.equal(series(norm({names:['נועה','מאיה','תמר','אביגיל','אדל']})).series.length,5);
 assert.equal(norm({rankYear:9000}).rankYear,m.lastYear);
});

test('single birth-year ranking ignores missing and zero and gives equal ranks including cutoff ties',()=>{
 assert.deepEqual(rankNames({a:[5,1],b:[5,2],c:[2,0],z:[0,9],missing:[null,5]},1949,1949,1),[{name:'a',count:5,rank:1},{name:'b',count:5,rank:1}]);
 assert.deepEqual(rankNames({a:[5],b:[5],c:[2],z:[0],missing:[null]},1949,1949).map(x=>x.rank),[1,1,3]);
 assert.deepEqual(rankNames({a:[null],b:[0]},1949,1949),[]);
 const latest=rankNames(counts,m.lastYear,m.firstYear);
 assert.deepEqual(latest[0],{name:'אביגיל',count:1437,rank:1});
 assert.deepEqual(latest.at(-1),{name:'חנה',count:856,rank:10});
 assert.ok(rankNames(json('names-4.json'),m.lastYear,m.firstYear).filter(row=>row.rank===10).length>1);
});


test('matching spelling can be selected independently in all groups and excludes only the exact selected pair',()=>{
 const index=[['נועם',255],['נועמה',1]];
 const matches=nameMatches(index,'נועם',m.groups);
 assert.equal(matches.length,8);
 assert.deepEqual(matches.map(m=>m.group),m.groups.map(g=>g.id));
 assert.deepEqual(nameMatches(index,'נוֹעָם',m.groups,[matches[0]]).map(m=>m.group),m.groups.slice(1).map(g=>g.id));
 const filters=norm({group:'4',start:2024,end:2024,names:[matches[0],matches[1],matches[0],{name:'נועם',group:'wrong'}]});
 assert.deepEqual(filters.names,matches.slice(0,2));
 assert.deepEqual(series(filters,({name,group})=>`${name}:${group}`).series,[{label:'נועם:0',data:[199]},{label:'נועם:1',data:[990]}]);
 assert.deepEqual(norm({group:'1',names:['נועם']}).names,[matches[1]]);
});


test('selected ranks preserve the group, use competition ties, and distinguish missing from zero',()=>{
 const groups=new Map([['a',{a:[10],b:[5],c:[5],d:[0],e:[null]}],['b',{a:[8],b:[16],c:[12]}]]);
 const names=[['b','a'],['c','a'],['d','a'],['e','a'],['absent','a'],['b','b']].map(([name,group])=>({name,group}));
 assert.deepEqual(selectedNameRanks(groups,names,2024,2024).map(({count,rank})=>[count,rank]),[[5,2],[5,2],[0,null],[null,null],[null,null],[16,1]]);
});

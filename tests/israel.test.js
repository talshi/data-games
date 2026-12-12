import {test} from 'node:test';
import {strict as assert} from 'node:assert';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {normalizeNames,namesSeries,rankNames,nameMatches,normalizeLocalities,filterLocalities,NO_DISTRICT} from '../src/query/israel.js';
import {readSaved,writeSaved,addSaved} from '../src/dashboard/store.js';
const read=file=>readFileSync(new URL(`../data/israel/${file}`,import.meta.url));
const json=file=>JSON.parse(read(file));
const m=json('meta.json');
const counts=json('names-0.json');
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
 const latest=namesSeries(counts,norm({start:2024,end:2024}),m.firstYear);
 assert.deepEqual(latest,{labels:['2024'],series:[{label:'נועה',data:[948]},{label:'מאיה',data:[1089]}]});
 const early=namesSeries(counts,norm({start:1949,end:1951,names:['אאוגניה','']}),m.firstYear);
 assert.deepEqual(early.series[0].data,[null,0,0]);
 assert.equal(json('names-3.json')['מוחמד'].at(-1),2257);
 assert.equal(nameMatches(Object.keys(counts),'נוֹעָה')[0],'נועה');
 assert.deepEqual(norm({group:'__proto__',start:'wrong',end:3000,names:[' נועה ','מאיה','']}),norm());
 assert.deepEqual(namesSeries(counts,norm({names:['constructor','__proto__']}),m.firstYear).series,[]);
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
 assert.deepEqual(norm({names:[' נועה ','']}).names,['נועה']);
 assert.deepEqual(norm({names:['','נועה','נועה','מאיה','תמר','אביגיל','אדל','שרה']}).names,['נועה','מאיה','תמר','אביגיל','אדל']);
 assert.equal(namesSeries(counts,norm({names:['נועה','מאיה','תמר','אביגיל','אדל']}),m.firstYear).series.length,5);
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

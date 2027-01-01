import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {normalizeCompare,compareSeriesValues,compareCorrelation} from '../src/query/compare.js';
const read=name=>JSON.parse(readFileSync(new URL(`../data/indicators/${name}.json`,import.meta.url)));
const series=[
 {id:'rain',label:'גשם',unit:'מ״מ',period:'month'},
 {id:'aliyah',label:'עלייה',unit:'רשומות',period:'month'},
 {id:'laws',label:'חוקים',unit:'חוקים',period:'year'},
 {id:'plenum',label:'מליאה',unit:'ישיבות',period:'year'}
];
const snapshots={rain:read('jerusalem-rainfall'),aliyah:read('aliyah-monthly'),laws:read('knesset-laws'),plenum:read('knesset-plenum')};
const item=id=>series.find(entry=>entry.id===id);
const run=(a,b,range='all')=>compareSeriesValues(snapshots[a],item(a),snapshots[b],item(b),normalizeCompare({a,b,range},series));

test('two monthly sources align on shared periods and index from the first one',()=>{
 const result=run('rain','aliyah');
 assert.equal(result.base,'2015-01');
 assert.equal(result.rows[0][2],100);
 assert.equal(result.rows[0][4],100);
 assert.deepEqual(result.rows[0],['2015-01',snapshots.rain.rows.find(r=>r[0]==='2015-01')[1],100,
   snapshots.aliyah.rows.find(r=>r[0]==='2015-01')[1],100]);
 assert.equal(result.periods.length,132);
 assert.ok(result.rows.every(row=>row[0]>=result.base));
});

test('annual sources align on shared years and respect the range filter',()=>{
 const result=run('laws','plenum','5');
 assert.equal(result.periods.length,5);
 assert.equal(result.periods.at(-1),'2025');
 assert.equal(result.rows.at(-1)[2],Math.round(snapshots.laws.rows.at(-1)[1]/snapshots.laws.rows.find(r=>r[0]==='2021')[1]*1000)/10);
});

test('incompatible or corrupt comparisons are rejected',()=>{
 assert.throws(()=>compareSeriesValues(snapshots.rain,item('rain'),snapshots.laws,item('laws'),{range:'all'}),/Incompatible/);
 assert.throws(()=>run('rain','rain'),/Incompatible/);
 const broken=structuredClone(snapshots.rain);broken.rows[4][1]=-1;
 assert.throws(()=>compareSeriesValues(broken,item('rain'),snapshots.aliyah,item('aliyah'),{range:'all'}),/Invalid compare observation/);
 assert.deepEqual(normalizeCompare({a:'constructor',b:'__proto__',range:'x'},series),
  {a:'rain',b:'aliyah',range:'10'});
 const annual=normalizeCompare({a:'laws',b:'aliyah'},series);
 assert.equal(annual.b,'plenum');
});

test('correlation describes direction overlap and stays silent without variance',()=>{
 const rising={schema:1,rows:[['2020',1],['2021',2],['2022',3]]};
 const falling={schema:1,rows:[['2020',3],['2021',2],['2022',1]]};
 const flat={schema:1,rows:[['2020',7],['2021',7],['2022',7]]};
 const first={id:'p',period:'year'},second={id:'q',period:'year'};
 assert.equal(compareCorrelation(compareSeriesValues(rising,first,falling,second,{range:'all'}).rows),-1);
 assert.equal(compareCorrelation(compareSeriesValues(rising,first,rising,second,{range:'all'}).rows),1);
 assert.equal(compareCorrelation(compareSeriesValues(rising,first,flat,second,{range:'all'}).rows),null);
 assert.equal(compareCorrelation(compareSeriesValues(snapshots.laws,item('laws'),snapshots.plenum,item('plenum'),{range:'all'}).rows),
  compareCorrelation(compareSeriesValues(snapshots.laws,item('laws'),snapshots.plenum,item('plenum'),{range:'all'}).rows));
});

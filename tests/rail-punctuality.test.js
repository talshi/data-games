import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {normalizeRailPunctuality,railRows} from '../src/query/rail-punctuality.js';
const load=name=>JSON.parse(readFileSync(new URL(`../data/indicators/${name}.json`,import.meta.url)));
const snapshot=load('rail-station-punctuality'),labels=load('rail-station-labels');
const query=(station,range,s=snapshot)=>railRows(s,normalizeRailPunctuality({station,range},labels));
test('railway display preserves all valid source counts',()=>{
 assert.deepEqual(labels,Object.keys(snapshot.stations));
 assert.equal(labels.length,72);
 let shown=0;
 for(const station of labels){
  for(const era of ['historical','recent'])shown+=query(station,era).flatMap(row=>row.slice(1)).filter(v=>v!==null).length;
 }
 assert.equal(shown,16769);
 assert.deepEqual(query('השלום','latest').at(-1),['2026-11',5729,1256,null]);
 assert.deepEqual(query('השלום','historical').at(-1),['2019-12',2227,783,3]);
 assert.deepEqual(query('השלום','recent')[0],['2023-01',6862,631,null]);
 assert.equal(query('ירושלים/יצחק נבון','historical')[0][1],null);
});
test('invalid saved filters and corrupt rows are handled safely',()=>{
 assert.deepEqual(normalizeRailPunctuality({station:'constructor',range:'__proto__'},labels),{station:'השלום',range:'latest'});
 const broken=structuredClone(snapshot);broken.stations['השלום'].at(-1)[3]=0;
 assert.throws(()=>query('השלום','latest',broken),/Invalid rail date or count/);
});

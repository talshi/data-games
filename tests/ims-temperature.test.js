import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {imsRows,normalizeImsTemperature} from '../src/query/ims-temperature.js';
const read=name=>JSON.parse(readFileSync(new URL(`../data/indicators/${name}.json`,import.meta.url)));
const snapshot=read('ims-station-temperature'), names=read('ims-stations');
const select=(station,range)=>imsRows(snapshot,normalizeImsTemperature({station,range},names),names);

test('all 34 reviewed IMS station series pass calendar validation',()=>{
 assert.equal(Object.keys(names).length,34);
 assert.deepEqual(Object.keys(snapshot.stations).sort(),Object.keys(names).sort());
 assert.equal(Object.keys(names).reduce((n,id)=>n+select(id).filter(row=>row[1]!==null).length,0),2055);
});
test('IMS coverage and range preserve incomplete years without filling values',()=>{
 assert.equal(select('AVNE_ETAN')[0][0],'1986');
 assert.deepEqual(select('JERUSALEM_CENTRE','10').map(r=>r[0]),Array.from({length:10},(_,i)=>String(2008+i)));
 assert.deepEqual(select('TEL_AVIV_COAST').at(-1),['2017',null,null,361]);
 assert.deepEqual(select('ZEMAH').at(-1),['2017',29.66,15.97,365]);
 assert.deepEqual(normalizeImsTemperature({station:'constructor',range:'__proto__'},names),{station:'JERUSALEM_CENTRE',range:'all'});
 const broken=structuredClone(snapshot);broken.stations.ELAT[2][3]=365;
 assert.throws(()=>imsRows(broken,normalizeImsTemperature({station:'ELAT'},names),names),/coverage/);
});

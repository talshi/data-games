import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {indicatorRows,normalizeIndicator} from '../src/query/indicators.js';
const snapshot=JSON.parse(readFileSync(new URL('../data/indicators/tel-aviv-wind.json',import.meta.url)));
const config={firstYear:1990,last:'2026-11',defaultRange:'5',periodLabel:'חודש',metrics:[{id:'wind',label:'ממוצע חודשי של שיא יומי'}]};
const rows=(range='all')=>indicatorRows(snapshot,normalizeIndicator({range},config),config);

test('wind snapshot covers every month from 1990 to the last settled month',()=>{
 assert.equal(snapshot.first,'1990-01');
 assert.equal(rows().length,443);
 assert.deepEqual(rows()[0],['1990-01',18.5]);
 assert.deepEqual(rows().at(-1),['2026-11',12.6]);
 assert.equal(rows('5').length,59);
 assert.ok(rows().every(([,value])=>value>0&&value<60));
});

test('corrupt wind snapshots are rejected',()=>{
 const broken=structuredClone(snapshot);broken.rows[10][1]='wind';
 assert.throws(()=>indicatorRows(broken,normalizeIndicator({},config),config),/Invalid indicator observation/);
 const future=structuredClone(snapshot);future.last='2026-12';
 assert.throws(()=>indicatorRows(future,normalizeIndicator({},config),config),/Invalid indicator snapshot/);
});

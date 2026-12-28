import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {indicatorRows,normalizeIndicator} from '../src/query/indicators.js';
const snapshot=JSON.parse(readFileSync(new URL('../data/indicators/knesset-laws.json',import.meta.url)));
const config={firstYear:1949,last:'2025',defaultRange:'all',metrics:[{id:'count',label:'חוקים שפורסמו בשנה'}]};
const rows=(range='all')=>indicatorRows(snapshot,normalizeIndicator({range},config),config);

test('law counts cover every complete year and reconcile with the publisher total',()=>{
 assert.equal(snapshot.first,'1949');
 assert.equal(rows().length,77);
 assert.deepEqual(rows()[0],['1949',82]);
 assert.deepEqual(rows().at(-1),['2025',134]);
 assert.equal(rows().reduce((sum,row)=>sum+row[1],0),snapshot.total);
 assert.equal(snapshot.total,7531);
 assert.deepEqual(rows('10').map(row=>row[0]),Array.from({length:10},(_,i)=>String(2016+i)));
});

test('corrupt or mismatched law snapshots are rejected',()=>{
 const broken=structuredClone(snapshot);broken.rows[0][1]='82';
 assert.throws(()=>indicatorRows(broken,normalizeIndicator({},config),config),/Invalid indicator observation/);
 const future=structuredClone(snapshot);future.last='2026';
 assert.throws(()=>indicatorRows(future,normalizeIndicator({},config),config),/Invalid indicator snapshot/);
 assert.deepEqual(normalizeIndicator({metric:'constructor',range:'__proto__'},config),{metric:'count',range:'all'});
});

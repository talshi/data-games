import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {indicatorRows,normalizeIndicator} from '../src/query/indicators.js';
const snapshot=JSON.parse(readFileSync(new URL('../data/indicators/knesset-committees.json',import.meta.url)));
const config={firstYear:1948,last:'2025',defaultRange:'all',metrics:[{id:'count',label:'ישיבות ועדה שתועדו בשנה'}]};
const rows=(range='all')=>indicatorRows(snapshot,normalizeIndicator({range},config),config);

test('committee session counts cover every complete year and reconcile',()=>{
 assert.equal(rows().length,78);
 assert.deepEqual(rows()[0],['1948',24]);
 assert.deepEqual(rows().at(-1),['2025',2670]);
 assert.equal(rows().reduce((sum,row)=>sum+row[1],0),snapshot.total);
 assert.equal(snapshot.total,101969);
 assert.equal(snapshot.cancelled,5497);
 assert.deepEqual(rows('10').map(row=>row[0]),Array.from({length:10},(_,i)=>String(2016+i)));
});

test('corrupt committee snapshots are rejected',()=>{
 const broken=structuredClone(snapshot);broken.rows[5][1]='many';
 assert.throws(()=>indicatorRows(broken,normalizeIndicator({},config),config),/Invalid indicator observation/);
 const short=structuredClone(snapshot);short.rows=short.rows.slice(1);
 assert.throws(()=>indicatorRows(short,normalizeIndicator({},config),config),/Invalid indicator snapshot/);
});

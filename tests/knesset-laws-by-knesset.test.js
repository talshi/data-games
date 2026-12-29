import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {knessetLawsRows,knessetTermLabel} from '../src/query/knesset-laws-by-knesset.js';
const snapshot=JSON.parse(readFileSync(new URL('../data/indicators/knesset-laws-by-knesset.json',import.meta.url)));

test('every completed Knesset term reconciles to the publisher total',()=>{
 const rows=knessetLawsRows(snapshot);
 assert.equal(rows.length,25);
 assert.deepEqual(rows[0],[1,221]);
 assert.deepEqual(rows.at(-1),[25,573]);
 assert.equal(rows.reduce((sum,row)=>sum+row[1],0),7633);
 assert.equal(snapshot.currentTerm,26);
 assert.equal(knessetTermLabel(25),'הכנסת ה-25');
});

test('corrupt or mismatched term snapshots are rejected',()=>{
 const broken=structuredClone(snapshot);broken.rows[3][1]=-2;
 assert.throws(()=>knessetLawsRows(broken),/Invalid Knesset term row/);
 const gap=structuredClone(snapshot);gap.rows.splice(4,1);
 assert.throws(()=>knessetLawsRows(gap),/Invalid Knesset term row|snapshot/);
 const mismatched=structuredClone(snapshot);mismatched.total=1;
 assert.throws(()=>knessetLawsRows(mismatched),/do not reconcile/);
});

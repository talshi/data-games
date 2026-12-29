import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {knessetFactionRows,factionTermLabel} from '../src/query/knesset-factions.js';
const snapshot=JSON.parse(readFileSync(new URL('../data/indicators/knesset-factions.json',import.meta.url)));

test('faction counts cover every completed Knesset term',()=>{
 const rows=knessetFactionRows(snapshot);
 assert.equal(rows.length,25);
 assert.deepEqual(rows[0],[1,14]);
 assert.deepEqual(rows[8],[9,36]);
 assert.deepEqual(rows.at(-1),[25,16]);
 assert.equal(rows.reduce((sum,row)=>sum+row[1],0),530);
 assert.equal(factionTermLabel(9),'הכנסת ה-9');
});

test('corrupt faction snapshots are rejected',()=>{
 const broken=structuredClone(snapshot);broken.rows[2][1]='many';
 assert.throws(()=>knessetFactionRows(broken),/Invalid Knesset faction row/);
 const mismatched=structuredClone(snapshot);mismatched.total=7;
 assert.throws(()=>knessetFactionRows(mismatched),/do not reconcile/);
});

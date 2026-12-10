import {test} from 'node:test';
import assert from 'node:assert/strict';
import {normalizeWiki,normalizePlaces,oldestAge} from '../src/query/filters.js';
import {addSaved,readSaved,writeSaved} from '../src/dashboard/store.js';
const available={start:'2026-09-10',end:'2026-12-08',latestCommon:'2026-12-08'};
const ids=['jerusalem','haifa','moon','chess'];
test('chooses 30 days by default and a maximum of three known articles',()=>{
 assert.deepEqual(normalizeWiki(null,available,ids),{ids:['jerusalem','haifa'],start:'2026-11-09',end:'2026-12-08'});
 assert.deepEqual(normalizeWiki({ids:['chess','moon','moon','foreign','haifa','jerusalem'], start:'2026-11-31'},available,ids).ids,['chess','moon','haifa']);
 assert.equal(normalizeWiki({start:'2026-11-31'},available,ids).start,'2026-11-09');
 assert.equal(normalizeWiki({start:'2026-09-08'},available,ids).start,'2026-09-10');
});
test('normalizes place text without treating it as SQL',()=>assert.deepEqual(normalizePlaces({q:"  a%'_  ",country:'Japan'}),{q:"a%'_",country:'Japan'}));
test('source age is based on UTC data coverage',()=>assert.equal(oldestAge('2026-12-08',Date.parse('2026-12-13')),5));
test('board survives reloading and prevents duplicate views',()=>{
 const m=new Map(),store={getItem:(...v)=>m.get(...v),setItem:(...v)=>m.set(...v)};
 const v=addSaved([], 'places',{q:'Jerusalem',country:''},'x');
 assert.equal(v.status,'saved');writeSaved(v.items,store);assert.deepEqual(readSaved(store),v.items);
 assert.equal(addSaved(readSaved(store),'places',{q:'Jerusalem',country:''},'y').status,'duplicate');
});

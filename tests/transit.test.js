import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {normalizeTransit,indexTransit,filterTransit} from '../src/query/transit.js';
import {addSaved,readSaved,writeSaved} from '../src/dashboard/store.js';
const snapshot=indexTransit(JSON.parse(readFileSync(new URL('../data/israel/transit.json',import.meta.url))));

test('snapshot rows filter by source locality and category together',()=>{
 const query=raw=>filterTransit(snapshot,normalizeTransit(raw));
 assert.equal(query().length,snapshot.rows.length);
 assert.equal(query({q:' אבו-גוש '}).length,29);
 assert.equal(query({q:'אבו גוש',mode:'רכבת'}).length,0);
 const matches=query({q:'חיפה',mode:'רכבל'});
 assert.equal(matches.length,15);
 assert.ok(matches.every(r=>snapshot.cities[r.city]==='חיפה'&&snapshot.modes[r.mode]==='רכבל'));
 assert.equal(query({mode:'מחק את כל המסננים'}).length,0);
});

test('transport keeps distinct board modes without changing previous cards',()=>{
 const m=new Map(),store={getItem:(...v)=>m.get(...v),setItem:(...v)=>m.set(...v)};
 const filters={q:'חיפה',mode:'רכבל'};
 const items=[{id:'legacy',kind:'places',filters:{q:'ירושלים'}}];
 const map=addSaved(items,'transit',filters,'map','map');
 const table=addSaved(map.items,'transit',filters,'table','table');
 writeSaved(table.items,store);
 assert.deepEqual(readSaved(store).map(x=>[x.id,x.view]),[['legacy',undefined],['map','map'],['table','table']]);
 assert.equal(addSaved(readSaved(store),'transit',filters,'copy','map').status,'duplicate');
});

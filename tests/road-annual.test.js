import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
const snap=JSON.parse(readFileSync(new URL('../data/survey/road-accident-locality-years.json',import.meta.url),'utf8'));
test('annual road snapshot keeps 989 unique locality-year rows and published missing markers',()=>{
 assert.equal(snap.schema,1);
 const keys=new Set(),counts={};
 for(const [name,year,total,fatal,serious,slight,deaths,peopleRate,vehicleRate,code] of snap.rows){
  assert.ok(name && /^\d{4}$/.test(year) && /^[1-9]\d{0,3}$/.test(code));
  assert.ok([total,fatal,serious,slight,deaths].every(x=>x===null||x==='—'||Number.isInteger(x)&&x>=0));
  assert.ok([peopleRate,vehicleRate].every(x=>x===null||x==='—'||/^\d+(?:,\d{3})?\.\d{2}$/.test(x)));
  const key=`${year}:${code}`;assert.ok(!keys.has(key));keys.add(key);counts[year]=(counts[year]||0)+1;
 }
 assert.deepEqual(counts,{2020:201,2021:201,2022:202,2023:193,2024:192});
 assert.deepEqual(snap.rows.filter(row=>row[9]==='3730').map(row=>row.slice(1,3)),[['2024',3],['2023',9],['2022',4],['2021',6],['2020',8]]);
 assert.ok(snap.rows.some(r=>r.includes('—')));
 assert.ok(snap.rows.some(r=>r.includes(null)));
});

export const MAX_NAMES=5;
export const DEFAULT_NAMES=['נועה','מאיה'];
export const NO_DISTRICT='__missing__';
const text=(v)=>typeof v==='string'?v.trim().normalize('NFC').slice(0,120):'';
export const searchKey=(v)=>text(v).normalize('NFD').replace(/\p{M}/gu,'').replace(/[־–—-]/g,' ').replace(/[׳’']/g,"'").replace(/[״”"]/g,'"').replace(/\s+/g,' ').trim();
export function normalizeNames(raw,groups,first,last){
 const group=groups.some(g=>g.id===raw?.group)?raw.group:groups[0].id;
 const year=(v,fallback)=>Number.isInteger(Number(v))&&v!==''&&v!=null?Math.max(first,Math.min(last,Number(v))):fallback;
 const a=year(raw?.start,first),b=year(raw?.end,last);
 const input=Array.isArray(raw?.names)?raw.names:group===groups[0].id?DEFAULT_NAMES:[];
 const names=[],seen=new Set(),allowed=new Set(groups.map(g=>g.id));
 for(const entry of input){
  const value=typeof entry==='string'?{name:text(entry),group}:{name:text(entry?.name),group:entry?.group};
  const key=nameId(value);
  if(!value.name||!allowed.has(value.group)||seen.has(key))continue;
  seen.add(key);names.push(value);
  if(names.length===MAX_NAMES)break;
 }
 return {group,start:Math.min(a,b),end:Math.max(a,b),names,rankYear:year(raw?.rankYear,last)};
}
export const nameId=({name,group})=>`${group}:${name}`;
export function nameMatches(index,input,groups,selected=[],max=7){
 const q=searchKey(input);if(!q)return [];
 const used=new Set(selected.map(nameId));
 const exact=[],equivalent=[],prefix=[],rest=[];
 for(const [name,mask,key=searchKey(name)] of index){
  const bucket=name===input.trim()?exact:key===q?equivalent:key.startsWith(q)?prefix:key.includes(q)?rest:null;
  if(!bucket||(bucket!==exact&&bucket.length>=max))continue;
  for(const [i,{id:group}] of groups.entries()){
   const value={name,group};
   if(mask&(1<<i)&&!used.has(nameId(value)))bucket.push(value);
  }
 }
 return [...exact,...equivalent,...prefix,...rest].slice(0,Math.max(max,exact.length+equivalent.length));
}
export function namesSeries(snapshots,filters,first,label){
 const labels=Array.from({length:filters.end-filters.start+1},(_,i)=>String(i+filters.start));
 const series=[];
 for(const value of filters.names){
  const snapshot=snapshots.get(value.group);
  if(snapshot&&Object.hasOwn(snapshot,value.name))series.push({label:label(value),data:snapshot[value.name].slice(filters.start-first,filters.end-first+1)});
 }
 return {labels,series};
}
const rankOrder=new Intl.Collator('he');
export function rankNames(snapshot,year,first,limit=10){
 const index=year-first;
 const rows=Object.entries(snapshot).map(([name,counts])=>({name,count:counts[index]}))
  .filter(({count})=>Number.isInteger(count)&&count>0)
  .sort((a,b)=>b.count-a.count||rankOrder.compare(a.name,b.name));
 const cutoff=rows[limit-1]?.count;
 let rank=0,previous;
 return rows.filter((row,i)=>i<limit||row.count===cutoff).map((row,i)=>{
  if(row.count!==previous){rank=i+1;previous=row.count;}
  return {...row,rank};
 });
}
export function selectedNameRanks(snapshots,names,year,first){
 const index=year-first;
 return names.map(value=>{
  const snapshot=snapshots.get(value.group);
  const count=snapshot&&Object.hasOwn(snapshot,value.name)?snapshot[value.name][index]??null:null;
  const rank=count>0?1+Object.values(snapshot).reduce((sum,counts)=>sum+Number(counts[index]>count),0):null;
  return {...value,count,rank};
 });
}
export function normalizeLocalities(raw){return {q:text(raw?.q),district:text(raw?.district)};}
export function filterLocalities(rows,{q,district}){
 const needle=searchKey(q);
 return rows.filter(row=>(!district||(district===NO_DISTRICT?!row.district:row.district===district))&&(!needle||searchKey(row.name).includes(needle)));
}

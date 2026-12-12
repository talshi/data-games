export const DEFAULT_NAMES=['נועה','מאיה'];
export const NO_DISTRICT='__missing__';
const text=(v)=>typeof v==='string'?v.trim().normalize('NFC').slice(0,120):'';
export const searchKey=(v)=>text(v).normalize('NFD').replace(/\p{M}/gu,'').replace(/[־–—-]/g,' ').replace(/[׳’']/g,"'").replace(/[״”"]/g,'"').replace(/\s+/g,' ').trim();
export function normalizeNames(raw,groups,first,last){
 const group=groups.some(g=>g.id===raw?.group)?raw.group:groups[0].id;
 const year=(v,fallback)=>Number.isInteger(Number(v))&&v!==''&&v!=null?Math.max(first,Math.min(last,Number(v))):fallback;
 const a=year(raw?.start,first),b=year(raw?.end,last);
 const names=Array.isArray(raw?.names)?raw.names.slice(0,2).map(text):group===groups[0].id?[...DEFAULT_NAMES]:[];
 return {group,start:Math.min(a,b),end:Math.max(a,b),names:[names[0]||'',names[1]||'']};
}
export function nameMatches(names,input,max=7){
 const q=searchKey(input);if(!q)return [];
 const start=[],rest=[];
 for (const name of names){
  const value=searchKey(name);
  if(value===q && name===input)return [name,...start,...rest].slice(0,max);
  if(value.startsWith(q))start.push(name);else if(value.includes(q))rest.push(name);
 }
 return [...start,...rest].slice(0,max);
}
export function namesSeries(snapshot, filters, first){
 const labels=Array.from({length:filters.end-filters.start+1},(_,i)=>String(i+filters.start));
 const names=[...new Set(filters.names.filter(name=>name&&Object.hasOwn(snapshot,name)))];
 return {labels,series:names.map(name=>({label:name,data:snapshot[name].slice(filters.start-first,filters.end-first+1)}))};
}
export function normalizeLocalities(raw){return {q:text(raw?.q),district:text(raw?.district)};}
export function filterLocalities(rows,{q,district}){
 const needle=searchKey(q);
 return rows.filter(row=>(!district||(district===NO_DISTRICT?!row.district:row.district===district))&&(!needle||searchKey(row.name).includes(needle)));
}

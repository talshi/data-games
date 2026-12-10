const key='data-games.dashboard.v1';
export function readSaved(store=globalThis.localStorage) {
  try {
    const a = JSON.parse(store.getItem(key)||'[]');
    return Array.isArray(a) ? a.filter(x=>x && typeof x.id==='string' && ['wiki','places'].includes(x.kind) && x.filters && typeof x.filters==='object').slice(0,12) : [];
  } catch {return [];}
}
export function writeSaved(items,store=globalThis.localStorage) {store.setItem(key,JSON.stringify(items));}
export function addSaved(items,kind,filters,id=globalThis.crypto.randomUUID()) {
  const next={id,kind,filters};
  if(items.some(x=>x.kind===kind && JSON.stringify(x.filters)===JSON.stringify(filters))) return {status:'duplicate',items};
  if(items.length>=12)return {status:'full',items};
  return {status:'saved',items:[...items,next]};
}

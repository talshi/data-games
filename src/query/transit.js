const collator=new Intl.Collator('he');
const clean=(text,max)=>typeof text==='string'?text.trim().slice(0,max):'';
export function normalizeTransit(raw){return {q:clean(raw?.q,180),mode:clean(raw?.mode,180)};}
const searchable=text=>text.normalize('NFKD').replace(/\p{M}/gu,'').replace(/[\p{P}\s]/gu,'').toLowerCase();
export function indexTransit(snapshot){
 if(snapshot.schema!==1||!Array.isArray(snapshot.rows)||!snapshot.rows.length)throw Error('Invalid transit snapshot');
 const cityKeys=snapshot.cities.map(searchable);
 const rows=snapshot.rows.map(([id,city,mode,lat,lon])=>({id,city,mode,lat,lon}));
 return {...snapshot,cityKeys,rows};
}
export function filterTransit(snapshot,filters){
 const query=searchable(filters.q),mode=snapshot.modes.indexOf(filters.mode);
 return snapshot.rows.filter(r=>(!filters.mode||r.mode===mode)&&(!query||snapshot.cityKeys[r.city].includes(query)));
}
export function transitModes(snapshot){return [...snapshot.modes].sort(collator.compare);}

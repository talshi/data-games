import {surveyIds} from '../catalog/survey-ids.js';
const key='data-games.dashboard.v1';
const kinds=['wiki','places','names','localities','transit','cpi','aliyah-monthly','global-temperature','ims-station-temperature','kinneret-level','dead-sea-level','reported-sulfur-oxides','jerusalem-rainfall','planned-bus-trips','rail-station-punctuality','coastal-lines','knesset-plenum','knesset-laws','knesset-committees','knesset-laws-by-knesset','knesset-factions','tel-aviv-wind',...surveyIds];
const views=['chart','table','rank'];
export function readSaved(store=globalThis.localStorage) {
  try {
    const a=JSON.parse(store.getItem(key)||'[]');
    return Array.isArray(a)?a.filter(x=>x&&typeof x.id==='string'&&kinds.includes(x.kind)&&x.filters&&typeof x.filters==='object').slice(0,12):[];
  }catch{return [];}
}
export function writeSaved(items,store=globalThis.localStorage){store.setItem(key,JSON.stringify(items));}
export function addSaved(items,kind,filters,id=globalThis.crypto.randomUUID(),view){
  const next={id,kind,filters,...((views.includes(view)||((kind==='transit'||kind==='coastal-lines'||kind==='earthquakes'||kind==='osm-playgrounds')&&view==='map'))?{view}:{})};
  if(items.some(x=>x.kind===kind&&x.view===next.view&&JSON.stringify(x.filters)===JSON.stringify(filters)))return {status:'duplicate',items};
  if(items.length>=12)return {status:'full',items};
  return {status:'saved',items:[...items,next]};
}

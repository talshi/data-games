import {el,number} from './dom.js';
import {coastCatalog} from '../catalog/coast.js';
import {coastLayers,coastLayerOptions,coastRegions,normalizeCoast,validateCoast} from '../query/coast.js';

const sample=(key)=>el('span',{class:`coast-swatch coast-${key}`,'aria-hidden':'true'});
const disclaimer='להמחשה בלבד · לא לניווט או לתכנון';
export function coastDescriptor({load,table,filterField}){
 function select(label,options,value,change){
  const control=el('select',{'aria-label':label},Object.entries(options).map(([id,text])=>el('option',{value:id,text})));
  control.value=value;control.addEventListener('change',()=>change(control.value));
  return {control,element:filterField(label,control)};
 }
 return {
  normalize:normalizeCoast,load:()=>load(coastCatalog.url).then(validateCoast),
  summarize:(f,view)=>[coastLayerOptions[f.layer],view==='map'?coastRegions[f.region]:null].filter(Boolean).join(' · '),
  controls(f,set){
   const layer=select('קווים להצגה',coastLayerOptions,f.layer,value=>set({layer:value}));
   const region=select('אזור במפה',coastRegions,f.region,value=>set({region:value}));
   return {element:el('div',{class:'israel-filters coast-filters'},layer.element,region.element),onView(view){region.element.hidden=view!=='map';}};
  },
  result(snapshot,f){
   const keys=f.layer==='all'?Object.keys(coastLayers):[f.layer];
   return {keys,features:snapshot.filter(row=>keys.includes(row.properties.layer)),region:f.region,hasData:true,count:`${number(keys.length)} ${keys.length===1?'שכבה':'שכבות'}`};
  },
  table({keys}){
   const body=el('tbody',{},keys.map(key=>el('tr',{},el('th',{scope:'row'},sample(key),coastLayers[key].label),el('td',{text:coastLayers[key].detail}))));
   return el('div',{class:'table-area'},table('טבלת קווי שמירת החוף',['שכבה','מה הקו מייצג'],body));
  },footer:disclaimer,
  views:{map(node,{keys,features,region},isActive){
   const legend=el('ul',{class:'coast-legend','aria-label':'מקרא מפה'},keys.map(key=>el('li',{},sample(key),coastLayers[key].label)));
   const canvas=el('div',{class:'map coast-map',role:'region','aria-label':'מפת קווי שמירת הסביבה בחוף הים התיכון'});
   const hint=el('p',{class:'coast-hint',text:region==='overview'?'הקווים קרובים זה לזה. התקרבו כדי לראות את ההבדל ביניהם.':'הקווים מוצגים ללא רקע רחובות.'});
   node.append(legend,canvas,hint);
   return import('./coast-map.js').then(({createCoastMap})=>isActive()&&canvas.isConnected?createCoastMap(canvas,features,region):null);
  }}
 };
}

import {railStationNames,railPunctualityCatalog as config} from '../catalog/rail-punctuality.js';
import {railStatuses,railRanges,railRows,normalizeRailPunctuality} from '../query/rail-punctuality.js';
import {el,number} from './dom.js';

const collator=new Intl.Collator('he');
const stationOptions=[...railStationNames].sort(collator.compare).map(name=>[name,name]);

export function railPunctualityDescriptor({load,table,filterField}){
 function select(label,options,value,update){
  const input=el('select',{'aria-label':label},options.map(([id,text])=>el('option',{value:id,text})));
  input.value=value;
  input.addEventListener('change',()=>update(input.value));
  return filterField(label,input);
 }
 return {
  normalize:raw=>normalizeRailPunctuality(raw,railStationNames),load:()=>load(config.url),
  summarize:f=>`${f.station} · ${railRanges[f.range]}`,
  controls(f,set){
   return {element:el('div',{class:'israel-filters locality-filters'},
    select('תחנה',stationOptions,f.station,value=>set({station:value})),
    select('תקופה',Object.entries(railRanges),f.range,value=>set({range:value})))};
  },
  result(snapshot,f){
   const rows=railRows(snapshot,f), count=rows.filter(row=>row.slice(1).some(v=>v!==null)).length;
   return {rows,station:f.station,hasData:count>0,count:`${number(count)} מתוך ${number(rows.length)} חודשים עם נתונים`};
  },
  table({rows}){
   const countCell=value=>el('td',{},value===null?'—':el('bdi',{text:number(value)}));
   const body=el('tbody',{},[...rows].reverse().map(([month,...counts])=>el('tr',{},
    el('th',{scope:'row'},el('bdi',{text:month})),counts.map(countCell))));
   return el('div',{class:'table-area'},table(`טבלה: ${config.label}`,['חודש',...railStatuses],body));
  },
  noResults:'לא פורסמו נתונים לתחנה בתקופה שנבחרה.',footer:'מקור: משרד התחבורה · ספירות כפי שפורסמו',
  views:{chart(node,{rows,station},isActive){
   const canvas=el('canvas',{role:'img','aria-label':`גרף: ${station}. ספירות לפי סיווג. הנתונים זמינים גם בטבלה.`});
   node.append(el('div',{class:'chart'},canvas));
   const series=railStatuses.map((label,i)=>({label,data:rows.map(r=>r[i+1])})).filter(s=>s.data.some(value=>value!==null));
   return import('./chart.js').then(({createSeriesChart})=>isActive()&&canvas.isConnected?createSeriesChart(canvas,
    rows.map(r=>r[0]),series,{yLabel:'ספירות',pointsForIsolated:true,xTickPadding:16}):null);
  }}
 };
}

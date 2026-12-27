import {imsStationNames,imsTemperatureCatalog as config} from '../catalog/ims-temperature.js';
import {imsRanges,imsHigh,imsLow,normalizeImsTemperature,imsRows} from '../query/ims-temperature.js';
import {el,number} from './dom.js';

const digits=new Intl.NumberFormat('he-IL',{minimumFractionDigits:2,maximumFractionDigits:2});
const display=v=>`${digits.format(v)} °C`;
const cmp=new Intl.Collator('he');
const stations=Object.entries(imsStationNames).sort(([,a],[,b])=>cmp.compare(a,b));
const ranges=['all','10','20'].map(id=>[id,imsRanges[id]]);

export function imsTemperatureDescriptor({load,table,filterField}){
 function select(label,options,value,update){
  const input=el('select',{'aria-label':label},options.map(([id,text])=>el('option',{value:id,text})));
  input.value=value;
  input.addEventListener('change',()=>update(input.value));
  return filterField(label,input);
 }
 return {
  normalize:raw=>normalizeImsTemperature(raw,imsStationNames),load:()=>load(config.url),
  summarize:f=>`${imsStationNames[f.station]} · ${imsRanges[f.range]}`,
  controls(f,set){
   return {element:el('div',{class:'israel-filters locality-filters'},
    select('תחנה',stations,f.station,value=>set({station:value})),
    select('תקופה',ranges,f.range,value=>set({range:value})))};
  },
  result(snapshot,f){
   const rows=imsRows(snapshot,f,imsStationNames), count=rows.filter(r=>r[1]!==null).length;
   return {rows,station:imsStationNames[f.station],hasData:count>0,count:`${number(count)} מתוך ${number(rows.length)} שנים מלאות`};
  },
  table({rows}){
   const temperature=value=>el('td',{},value===null?'—':el('bdi',{text:display(value)}));
   const body=el('tbody',{},[...rows].reverse().map(([year,high,low,days])=>el('tr',{},
    el('th',{scope:'row'},el('bdi',{text:year})),temperature(high),temperature(low),el('td',{text:number(days)}))));
   return el('div',{class:'table-area'},table(`טבלה: ${config.label}`,['שנה','ממוצע מרבי','ממוצע מזערי','ימים עם זוג ערכים'],body));
  },
  noResults:'אין שנים מלאות בתחנה ובתקופה שנבחרו.',footer:'מקור: השירות המטאורולוגי הישראלי · ממוצעים לשנים מלאות בלבד',
  views:{chart(node,{rows,station},isActive){
   const canvas=el('canvas',{role:'img','aria-label':`גרף: ${station}. ממוצעים שנתיים של השיא והשפל היומיים. הנתונים זמינים גם בטבלה.`});
   node.append(el('div',{class:'chart'},canvas));
   return import('./chart.js').then(({createSeriesChart})=>isActive()&&canvas.isConnected?createSeriesChart(canvas,
    rows.map(r=>r[0]),[{label:imsHigh,data:rows.map(r=>r[1])},{label:imsLow,data:rows.map(r=>r[2])}],
    {yLabel:'°C',formatValue:display,pointsForIsolated:true,beginAtZero:false,xTickPadding:16}):null);
  }}
 };
}

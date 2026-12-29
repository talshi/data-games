import {knessetFactionsCatalog as config} from '../catalog/knesset-factions.js';
import {knessetFactionRows,factionTermLabel} from '../query/knesset-factions.js';
import {el,number} from './dom.js';

export function knessetFactionsDescriptor({load,table}){
 return {
  normalize:()=>({}),load:()=>load(config.url),
  summarize:()=>`כנסות 1–${config.last}`,
  controls(){return {element:null}},
  result(snapshot){const rows=knessetFactionRows(snapshot);return {rows,hasData:rows.length>0,count:`${number(rows.length)} כהונות כנסת`};},
  table({rows}){
   const body=el('tbody',{},[...rows].reverse().map(([term,count])=>el('tr',{},
    el('th',{scope:'row'},factionTermLabel(term)),el('td',{text:number(count)}))));
   return el('div',{class:'table-area'},table(`טבלה: ${config.label}`,['כנסת','סיעות'],body));
  },
  noResults:'לא נמצאו כהונות כנסת.',footer:'מקור: הכנסת / המאגר הפרלמנטרי · רשומות סיעה לפי כהונה',
  views:{chart(node,{rows},isActive){
   const canvas=el('canvas',{role:'img','aria-label':`גרף: ${config.label}. הנתונים זמינים גם בטבלה.`});
   node.append(el('div',{class:'chart'},canvas));
   return import('./chart.js').then(({createSeriesChart})=>isActive()&&canvas.isConnected?createSeriesChart(canvas,
    rows.map(([term])=>factionTermLabel(term)),[{label:'סיעות',data:rows.map(r=>r[1])}],
    {bars:true,yLabel:'סיעות',beginAtZero:true,xTickPadding:10}):null);
  }}
 };
}

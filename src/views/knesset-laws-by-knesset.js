import {knessetLawsByTermCatalog as config} from '../catalog/knesset-laws-by-knesset.js';
import {knessetLawsRows,knessetTermLabel} from '../query/knesset-laws-by-knesset.js';
import {el,number} from './dom.js';

export function knessetLawsByTermDescriptor({load,table}){
 return {
  normalize:()=>({}),load:()=>load(config.url),
  summarize:()=>`כנסות 1–${config.last}`,
  controls(){return {element:null}},
  result(snapshot){const rows=knessetLawsRows(snapshot);return {rows,hasData:rows.length>0,count:`${number(rows.length)} כהונות כנסת`};},
  table({rows}){
   const body=el('tbody',{},[...rows].reverse().map(([term,count])=>el('tr',{},
    el('th',{scope:'row'},knessetTermLabel(term)),el('td',{text:number(count)}))));
   return el('div',{class:'table-area'},table(`טבלה: ${config.label}`,['כנסת','חוקים שפורסמו'],body));
  },
  noResults:'לא נמצאו כהונות כנסת.',footer:'מקור: הכנסת / המאגר הפרלמנטרי · רשומות שהתפרסמו בספר החוקים',
  views:{chart(node,{rows},isActive){
   const canvas=el('canvas',{role:'img','aria-label':`גרף: ${config.label}. הנתונים זמינים גם בטבלה.`});
   node.append(el('div',{class:'chart'},canvas));
   return import('./chart.js').then(({createSeriesChart})=>isActive()&&canvas.isConnected?createSeriesChart(canvas,
    rows.map(([term])=>knessetTermLabel(term)),[{label:'חוקים שפורסמו',data:rows.map(r=>r[1])}],
    {bars:true,yLabel:'חוקים',beginAtZero:true,xTickPadding:10}):null);
  }}
 };
}

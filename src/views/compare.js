import {compareConfig,compareSeries} from '../catalog/compare.js';
import {compareRanges,normalizeCompare,compareSeriesValues,compareCorrelation} from '../query/compare.js';
import {el,number,empty,pending,icoButton,icons} from './dom.js';

const cache=new Map();
function load(url){
 if(!cache.has(url))cache.set(url,fetch(url,{credentials:'same-origin'}).then(r=>{
  if(!r.ok)throw Error(`Data HTTP ${r.status}`);
  return r.json();
 }).catch(error=>{cache.delete(url);throw error;}));
 return cache.get(url);
}
const item=id=>compareSeries.find(series=>series.id===id);
const digits=new Intl.NumberFormat('he-IL',{maximumFractionDigits:1});

export function compareSource(){
 return el('div',{class:'source-meta'},el('span',{text:'מקורות הנתונים של האתר'}),el('span',{class:'dot',text:'·'}),el('bdi',{text:compareConfig.period}));
}

const readParams=(query)=>{
 const params=new URLSearchParams(query||'');
 return {a:params.get('a')||undefined,b:params.get('b')||undefined,range:params.get('range')||undefined};
};
export function compareView(options={}){
 let filters=normalizeCompare(readParams(options.query),compareSeries);
 function writeParams(){
  const query=new URLSearchParams({a:filters.a,b:filters.b,range:filters.range}).toString();
  if(typeof history!=='undefined'&&history.replaceState)history.replaceState(null,'','#compare?'+query);
 }
 let active=true,seq=0,chart=null,data=null;
 const output=el('div',{class:'output'});
 const caption=el('span',{class:'caption','aria-live':'polite'});
 function select(label,options,value,update){
  const input=el('select',{'aria-label':label},options.map(([id,text])=>el('option',{value:id,text})));
  input.value=value;
  input.addEventListener('change',()=>update(input.value));
  return el('label',{class:'israel-field'},el('span',{class:'field-label',text:label}),el('span',{class:'field'},input));
 }
 const controls=el('div',{class:'israel-filters compare-filters'});
 const table=el('div',{class:'table-area'});
 const panel=el('article',{class:'surface israel-surface'},
  el('div',{class:'card-head'},el('div',{},el('h2',{text:compareConfig.label}),
   el('p',{class:'secondary',text:'כל מקור מוצג כמדד שמתחיל ב־100 בתקופה המשותפת הראשונה. היחידות שונות, ולכן הגרף משווה כיוונים ולא גדלים.'})),
   el('div',{class:'card-actions'})),
  controls,
  el('p',{class:'israel-message',text:'שני המקורות נטענים מהאתר עצמו. תקופות שקיימות רק באחד מהם אינן מוצגות, ואין כאן טענה לקשר סיבתי בין השניים.'}),
  output,
  el('div',{class:'view-foot'},caption,el('span',{text:'מקורות: שני מאגרי האתר · בסיס 100 בתקופה המשותפת'})));

 function drawControls(){
  const a=item(filters.a);
  const options=compareSeries.filter(series=>series.period===a.period);
  controls.replaceChildren(
   select('מקור ראשון',compareSeries.map(series=>[series.id,series.label]),filters.a,value=>{
    filters=normalizeCompare({...filters,a:value},compareSeries);writeParams();drawControls();update();
   }),
   select('מקור שני',options.map(series=>[series.id,series.label]),filters.b,value=>{
    filters=normalizeCompare({...filters,b:value},compareSeries);writeParams();drawControls();update();
   }),
   select('תקופה',Object.entries(compareRanges),filters.range,value=>{
    filters=normalizeCompare({...filters,range:value},compareSeries);writeParams();update();
   }));
 }
 function draw(){
  const token=seq;
  chart?.destroy();chart=null;output.replaceChildren();table.replaceChildren();
  if(!data)return;
  const a=item(filters.a),b=item(filters.b);
  caption.textContent=`${number(data.rows.length)} תצפיות · בסיס ${data.base}`;
  const canvas=el('canvas',{role:'img','aria-label':`גרף: ${a.label} מול ${b.label}. הנתונים זמינים גם בטבלה.`});
  output.append(el('div',{class:'chart'},canvas));
  import('./chart.js').then(({createSeriesChart})=>{
   if(!active||token!==seq||!canvas.isConnected)return null;
   return createSeriesChart(canvas,data.periods,[
    {label:a.label,data:data.rows.map(row=>row[2])},
    {label:b.label,data:data.rows.map(row=>row[4])}],
    {yLabel:'מדד (בסיס 100)',beginAtZero:false,xTickPadding:16,tickPrecision:0});
  }).then(created=>{if(created)chart=created;}).catch(()=>output.replaceChildren(empty('הגרף לא נטען','אפשר לנסות שוב.')));
  const body=el('tbody',{},[...data.rows].reverse().map(([period,aValue,aIndex,bValue,bIndex])=>el('tr',{},
   el('th',{scope:'row'},el('bdi',{text:period})),
   el('td',{},el('bdi',{text:`${digits.format(aValue)} ${a.unit}`})),el('td',{text:digits.format(aIndex)}),
   el('td',{},el('bdi',{text:`${digits.format(bValue)} ${b.unit}`})),el('td',{text:digits.format(bIndex)}))));
  table.append(el('div',{class:'table-wrap',tabindex:'0','aria-label':'טבלת ההשוואה'},el('table',{},
   el('thead',{},el('tr',{},['תקופה',a.label,a.label+' · מדד',b.label,b.label+' · מדד'].map((text,i)=>el('th',{scope:'col',class:i===0?'row-header':null,text})))),
   body)));
  output.append(table);
  const correlation=compareCorrelation(data.rows);
  output.append(el('p',{class:'compare-stats'},correlation===null
   ?'לשני המדדים אין מספיק שונות משותפת כדי לחשב מתאם.'
   :el('span',{},el('b',{text:`מתאם פירסון: ${correlation.toFixed(2)}`}),` לאורך ${number(data.rows.length)} תקופות. מתאם מתאר חפיפה בין שני המדדים, ולא סיבה ותוצאה.`)));
  icons();
 }
 async function update(){
  const token=++seq;
  data=null;draw();
  output.append(pending());caption.textContent='טוען נתונים';
  const a=item(filters.a),b=item(filters.b);
  try{
   const [snapshotA,snapshotB]=await Promise.all([load(a.url),load(b.url)]);
   if(!active||token!==seq)return;
   data=compareSeriesValues(snapshotA,a,snapshotB,b,filters);
   draw();
  }catch(error){
   if(!active||token!==seq)return;
   console.warn('Compare load:',error);caption.textContent='ההשוואה לא נטענה';
   output.replaceChildren(el('div',{class:'empty'},el('strong',{text:'לא הצלחנו להשוות את השניים'}),
    el('p',{text:'לשני המקורות אין מספיק תקופות משותפות.'}),
    icoButton('refresh-cw','ניסיון נוסף',update)));icons();
  }
 }
 drawControls();update();
 return {element:panel,destroy(){active=false;chart?.destroy();}};
}

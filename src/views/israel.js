import {coastCatalog} from '../catalog/coast.js';
import {knessetFactionsCatalog} from '../catalog/knesset-factions.js';
import {knessetFactionsDescriptor} from './knesset-factions.js';
import {knessetLawsByTermCatalog} from '../catalog/knesset-laws-by-knesset.js';
import {knessetLawsByTermDescriptor} from './knesset-laws-by-knesset.js';
import {railPunctualityCatalog} from '../catalog/rail-punctuality.js';
import {railPunctualityDescriptor} from './rail-punctuality.js';
import {imsTemperatureCatalog} from '../catalog/ims-temperature.js';
import {imsTemperatureDescriptor} from './ims-temperature.js';
import {coastDescriptor} from './coast.js';
import {indicatorCatalog} from '../catalog/indicators.js';
import {indicatorRows,normalizeIndicator,rangeOptions} from '../query/indicators.js';
import {israelCatalog,groups,firstYear,lastYear,namesAsset,localitiesURL} from '../catalog/israel.js';
import {normalizeNames,nameId,nameMatches,searchKey,namesSeries,rankNames,selectedNameRanks,MAX_NAMES,normalizeLocalities,filterLocalities,NO_DISTRICT} from '../query/israel.js';
import {el,icon,icoButton,icons,number,empty,pending} from './dom.js';

const sourceCatalog={...israelCatalog,...indicatorCatalog,'knesset-factions':knessetFactionsCatalog,'knesset-laws-by-knesset':knessetLawsByTermCatalog,'rail-station-punctuality':railPunctualityCatalog,'ims-station-temperature':imsTemperatureCatalog,'coastal-lines':coastCatalog};
const compare=new Intl.Collator('he');
const cache=new Map();
const groupById=id=>groups.find(g=>g.id===id);
const seriesLabel=({name,group})=>`${name} (${groupById(group).label})`;
function load(url){
 if(!cache.has(url))cache.set(url,fetch(url,{credentials:'same-origin'}).then(r=>{
  if(!r.ok)throw Error(`Data HTTP ${r.status}`);
  return r.json();
 }).catch(e=>{cache.delete(url);throw e;}));
 return cache.get(url);
}
const anchor=(href,text)=>el('a',{href,text,target:'_blank',rel:'noreferrer'});
export function israelSource(kind){
 const source=sourceCatalog[kind];
 const note=el('div',{class:'source-note israel-source-note',hidden:''},el('p',{text:source.note}),
  el('p',{},'גרסת נתונים מקומית · הורדה: ',el('bdi',{text:source.retrievedOn})),
  el('p',{},anchor(source.license,'רישיון שימוש'),source.about?' · ':null,source.about?anchor(source.about,source.aboutLabel||'הסברי המקור'):null));
 const reveal=icoButton('info','פרטי המקור',()=>{note.hidden=!note.hidden;reveal.setAttribute('aria-expanded',String(!note.hidden));},{class:'source-help',attrs:{'aria-expanded':'false'}});
 return el('div',{},el('div',{class:'source-meta'},anchor(source.href,source.source),el('span',{class:'dot',text:'·'}),el('bdi',{text:source.period}),reveal),note);
}
const table=(label,columns,body)=>el('div',{class:'table-wrap',tabindex:'0','aria-label':label},el('table',{},el('thead',{},el('tr',{},columns.map((text,i)=>el('th',{scope:'col',class:i===0?'row-header':null,text})))),body));
const cell=text=>el('td',{text});
function countsTable({labels,series}){
 const body=el('tbody',{},labels.map((year,i)=>el('tr',{},el('th',{scope:'row',text:year}),series.map(({data})=>data[i]===null?el('td',{class:'missing',text:'לא פורסם'}):cell(number(data[i]))))).reverse());
 return table('טבלת שמות לפי שנת לידה',['שנת לידה',...series.map(s=>s.label)],body);
}
function rankingTable({rows,picked,group,year}){
 const label='עשרת השמות הנפוצים';
 const marked=new Set(picked.filter(value=>value.group===group).map(value=>value.name));
 const shown=new Set(rows.map(row=>row.name));
 const extra=picked.filter(value=>value.group!==group||!shown.has(value.name));
 const countCell=count=>count===null?el('td',{class:'missing',text:'לא פורסם'}):cell(number(count));
 const main=rows.length?table(label,['מקום','שם','מספר אנשים'],el('tbody',{},rows.map(({rank,name,count})=>
  el('tr',{},cell(number(rank)),el('th',{scope:'row'},name,marked.has(name)?el('span',{class:'rank-picked-badge',text:'נבחר'}):null),cell(number(count)))))):
  el('p',{class:'rank-note',text:'לא נמצאו ספירות שפורסמו לקבוצה ולשנה שבחרתם.'});
 const selected=extra.length?el('section',{class:'picked-ranks'},el('h4',{text:'השמות שבחרת'}),
  el('p',{class:'rank-note',text:`שנת לידה ${year} · לכל שם מוצג הדירוג בתוך הקבוצה שלו.`}),
  table('דירוג השמות שבחרת',['מקום','שם וקבוצה','מספר אנשים'],el('tbody',{},extra.map(({name,group,count,rank})=>
   el('tr',{},rank===null?el('td',{class:'missing',text:count===null?'לא פורסם':'ללא דירוג'}):cell(number(rank)),
    el('th',{scope:'row'},name,el('small',{class:'picked-rank-group',text:groupById(group).label})),countCell(count)))))):null;
 return el('div',{class:'table-area'},main,
  rows.length?el('p',{class:'rank-note',text:'לפי ספירות שפורסמו. שמות עם אותה ספירה חולקים מקום, כולל במקום העשירי.'}):null,selected);
}
function localitiesTable(rows){
 let page=0;const size=15,max=Math.ceil(rows.length/size);
 const body=el('tbody'), t=table('טבלת יישובים ומחוזות',['יישוב','מחוז'],body);
 const count=el('span',{class:'page-count','aria-live':'polite'});
 const prev=icoButton('chevron-right','העמוד הקודם',()=>{if(page>0){page--;draw();}});
 const next=icoButton('chevron-left','העמוד הבא',()=>{if(page+1<max){page++;draw();}});
 function draw(){
  body.replaceChildren(...rows.slice(page*size,(page+1)*size).map(r=>el('tr',{},el('th',{scope:'row',text:r.name}),r.district?cell(r.district):el('td',{class:'missing',text:'לא צוין'}))));
  prev.disabled=page===0;next.disabled=page+1>=max;count.textContent=`${page+1} מתוך ${max}`;t.scrollTop=0;
 }
 draw();return el('div',{class:'table-area'},t,max>1?el('div',{class:'pager'},prev,count,next):null);
}
const filterField=(label,control,options={})=>el('label',{class:`israel-field ${options.class||''}`},el('span',{class:'field-label',text:label}),el('span',{class:'field'},options.search?icon('search'):null,control));

const countGroups=(f,view)=>[...new Set([...(view==='rank'?[f.group]:[]),...f.names.map(n=>n.group)])].sort();

function indicatorDescriptor(config){
 const metric=f=>config.metrics.find(m=>m.id===f.metric).label;
 const digits=new Intl.NumberFormat('he-IL',{minimumFractionDigits:config.digits,maximumFractionDigits:config.digits});
 const display=v=>`${digits.format(v)} ${config.unit}`;
 function select(label,options,value,update){
  const input=el('select',{'aria-label':label},options.map(([id,text])=>el('option',{value:id,text})));
  input.value=value;input.addEventListener('change',()=>update(input.value));
  return filterField(label,input);
 }
 return {
  normalize:raw=>normalizeIndicator(raw,config),load:()=>load(config.url),
  summarize:f=>`${metric(f)} · ${rangeOptions[f.range]}`,
  controls(f,set){
   return {element:el('div',{class:'israel-filters locality-filters'},
    config.metrics.length>1?select('מדד לתצוגה',config.metrics.map(m=>[m.id,m.label]),f.metric,value=>set({metric:value})):null,
    select('תקופה',Object.entries({...rangeOptions,...config.rangeLabels}),f.range,value=>set({range:value})))};
  },
  result(snapshot,f){
   const rows=indicatorRows(snapshot,f,config);
   const count=config.reportCoverage?`${number(rows.filter(row=>row[1]!==null).length)} מתוך ${number(rows.length)} חודשים נמדדו`:`${number(rows.length)} תצפיות`;
   return {rows,label:metric(f),hasData:rows.length>0,count};
  },
  table({rows,label}){
   const body=el('tbody',{},[...rows].reverse().map(([period,v,days])=>el('tr',{},el('th',{scope:'row'},el('bdi',{text:period})),el('td',{},v===null?'לא נמדד':el('bdi',{text:display(v)})),config.measurementDays?cell(number(days)):null)));
   return el('div',{class:'table-area'},table(`טבלה: ${config.label}`,[config.periodLabel,label,...(config.measurementDays?['ימי מדידה']:[])],body));
  },
  noResults:'לא נמצאו נתונים בתקופה הזאת.',footer:`מקור: ${config.source} · ${config.footerNote||'ללא שינוי בערכים'}`,
  views:{chart(node,{rows,label},isActive){
   const canvas=el('canvas',{role:'img','aria-label':`גרף: ${config.label}. הנתונים זמינים גם בטבלה.`});
   node.append(el('div',{class:'chart'},canvas));
   return import('./chart.js').then(({createSeriesChart})=>isActive()&&canvas.isConnected?createSeriesChart(canvas,
    rows.map(r=>r[0]),[{label,data:rows.map(r=>r[1])}],{yLabel:config.unit,formatValue:display,pointsForIsolated:config.reportCoverage,tickPrecision:config.digits,xTickPadding:config.xTickPadding,beginAtZero:config.beginAtZero,tooltipDetails:config.measurementDays?i=>`ימי מדידה: ${number(rows[i][2])}`:undefined}):null);
  }}
 };
}
const descriptors={
 'knesset-factions':knessetFactionsDescriptor({load,table}),
 'knesset-laws-by-knesset':knessetLawsByTermDescriptor({load,table}),
 'rail-station-punctuality':railPunctualityDescriptor({load,table,filterField}),
 'ims-station-temperature':imsTemperatureDescriptor({load,table,filterField}),
 'coastal-lines':coastDescriptor({load,table,filterField}),
 ...Object.fromEntries(Object.entries(indicatorCatalog).map(([id,config])=>[id,indicatorDescriptor(config)])),
 names:{
  normalize:(raw,view)=>normalizeNames(view==='rank'&&raw&&!Array.isArray(raw.names)?{...raw,names:[]}:raw,groups,firstYear,lastYear),
  key:(f,view)=>JSON.stringify(countGroups(f,view)),
  async load(f,view){
   return new Map(await Promise.all(countGroups(f,view).map(async id=>[id,await load(namesAsset(groupById(id)))])));
  },
  summarize:(f,view)=>view==='rank'?`${groupById(f.group).label} · עשרת השמות הנפוצים · ${f.rankYear}`:[f.names.map(seriesLabel).join(' מול '),`${f.start}–${f.end}`].join(' · '),
  saveFilters(f,view){
   if(view==='rank')return {group:f.group,rankYear:f.rankYear,...(f.names.length?{names:f.names}:{})};
   const {start,end,names}=f,group=names[0]?.group;
   return group&&names.every(value=>value.group===group)?{group,start,end,names:names.map(value=>value.name)}:{start,end,names};
  },
  controls(state,set,get){
   const group=el('select',{},groups.map(g=>el('option',{value:g.id,text:g.label})));group.value=state.group;
   const year=(key,label)=>{
    const input=el('input',{type:'number',min:firstYear,max:lastYear,value:state[key],step:1,inputmode:'numeric'});
    input.addEventListener('change',()=>{
     const n=input.valueAsNumber;
     if(!Number.isInteger(n)){input.value=get()[key];return;}
     const bounded=Math.max(firstYear,Math.min(lastYear,n));
     const raw=key==='rankYear'?{rankYear:bounded}:key==='start'?{start:bounded,end:Math.max(get().end,bounded)}:{start:Math.min(get().start,bounded),end:bounded};
     set(raw);syncYears();
    });
    return {input,field:filterField(label,input,{class:key==='rankYear'?'rank-year':''})};
   };
   const start=year('start','משנה'),end=year('end','עד שנה'),ranking=year('rankYear','שנת לידה');
   const years=el('div',{class:'year-range compare-years'},start.field,end.field);
   const syncYears=()=>{for(const [key,control] of Object.entries({start,end,rankYear:ranking}))control.input.value=get()[key];};
   let index=null,indexState="idle";
   const input=el('input',{type:'search',placeholder:'הקלידו שם',autocomplete:'off',maxlength:120});
   const results=el('div',{class:'name-options',hidden:''});
   const selected=el('div',{class:'selected-names','aria-label':'שמות שנבחרו'});
   const hint=el('p',{class:'names-hint','aria-live':'polite'});
   const picker=el('div',{class:'name-picker'},selected,el('div',{class:'name-field'},filterField('הוספת שם',input,{search:true}),results),hint);
   const close=()=>{results.hidden=true;};
   function syncPicker(){
    const values=get().names;
    selected.hidden=!values.length;
    selected.replaceChildren(...values.map(value=>el('button',{type:'button',class:'name-chip','aria-label':`הסרת השם ${seriesLabel(value)}`,onClick:()=>{
     set({names:get().names.filter(other=>nameId(other)!==nameId(value))});syncPicker();input.focus();close();
    }},el('span',{text:seriesLabel(value)}),el('span',{'aria-hidden':'true',text:'×'}))));
    input.disabled=indexState!=='ready'||values.length>=MAX_NAMES;
    hint.textContent=indexState==='error'?'חיפוש השמות לא נטען. רעננו את העמוד כדי לנסות שוב.':indexState!=='ready'?'טוען את חיפוש השמות…':values.length===MAX_NAMES?'נבחרו חמישה שמות. הסירו שם כדי להוסיף אחר.':'חפשו שם ובחרו מהתוצאות. אפשר להוסיף עד חמישה שמות.';
   }
   async function loadIndex(){
    indexState='loading';syncPicker();
    try{
     index=(await import('virtual:data-games-names-index')).default.map(([name,mask])=>[name,mask,searchKey(name)]);
     indexState='ready';
    }catch{indexState='error';}
    syncPicker();
   }
   function suggestions(){
    if(!index||input.disabled){close();return;}
    const options=nameMatches(index,input.value,groups,get().names);
    results.replaceChildren(...options.map(value=>el('button',{type:'button','aria-label':seriesLabel(value),onClick:()=>{
     set({names:[...get().names,value]});input.value='';close();syncPicker();
     if(input.disabled)selected.lastElementChild?.focus();else input.focus();
    }},el('strong',{text:value.name}),el('span',{text:groupById(value.group).label}))));
    if(!options.length&&input.value.trim())results.append(el('p',{class:'name-search-empty',role:'status',text:'לא נמצאו שמות נוספים לחיפוש הזה.'}));
    results.hidden=results.childElementCount===0;
   }
   input.addEventListener('input',suggestions);
   input.addEventListener('focus',suggestions);
   input.addEventListener('keydown',e=>{
    if((e.key==='ArrowDown'||e.key==='Enter')&&!results.hidden){e.preventDefault();const first=results.querySelector('button');e.key==='Enter'?first?.click():first?.focus();}
    if(e.key==='Escape')close();
   });
   picker.addEventListener('focusout',e=>{if(!picker.contains(e.relatedTarget))close();});
   results.addEventListener('keydown',e=>{
    if(e.key==='Escape'){input.focus();close();}
    if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();(e.key==='ArrowDown'?e.target.nextElementSibling:e.target.previousElementSibling||input)?.focus();}
   });
   group.addEventListener('change',()=>set({group:group.value}));
   const groupField=filterField('מין וקבוצת אוכלוסייה',group,{class:'group-field'});
   syncPicker();
   return {element:el('div',{class:'israel-filters names-filters'},groupField,years,ranking.field,picker),
    onView(view){
     picker.hidden=years.hidden=view==='rank';ranking.field.hidden=groupField.hidden=view!=='rank';close();
     if(view!=='rank'&&indexState==='idle')loadIndex();
    }};
  },
  result(snapshot,filters,view){
   if(view==='rank'){
    const {group,rankYear:year,names}=filters;
    const rows=rankNames(snapshot.get(group),year,firstYear);
    const picked=selectedNameRanks(snapshot,names,year,firstYear);
    return {rows,picked,year,group,hasData:rows.length>0||picked.length>0,count:`${filters.rankYear} · ${number(rows.length)} שמות`};
   }
   const result=namesSeries(snapshot,filters,firstYear,seriesLabel);
   return {...result,hasData:result.series.length>0,count:`${number(result.labels.length)} שנות לידה · ${result.series.length===1?'שם אחד':`${number(result.series.length)} שמות`}`};
  },
  noResults:'הקלידו שם ובחרו אותו מההצעות.',rankEmpty:'לא נמצאו ספירות שפורסמו לקבוצה ולשנה שבחרתם.',table:countsTable,rank:rankingTable,
  footer:'ספירות מתוך לוח 1 של הלמ״ס',
  views:{chart(node,result,isActive){
   const canvas=el('canvas',{role:'img','aria-label':'גרף שמות לפי שנת לידה. הנתונים זמינים גם בטבלה.'});
   node.append(el('div',{class:'chart'},canvas));
   return import('./chart.js').then(({createSeriesChart})=>isActive()&&canvas.isConnected?createSeriesChart(canvas,result.labels,result.series,{pointsForIsolated:true,yLabel:'מספר אנשים'}):null);
  }}},
 localities:{
  normalize:normalizeLocalities,load:()=>load(localitiesURL),
  summarize:f=>[f.q,f.district===NO_DISTRICT?'מחוז לא צוין':f.district].filter(Boolean).join(' · ')||'כל היישובים במאגר',
  controls(state,set,get){
   const q=el('input',{type:'search',placeholder:'למשל: שחר',value:state.q,maxlength:120});
   const district=el('select',{},el('option',{value:'',text:'כל המחוזות'}));district.disabled=true;
   q.addEventListener('input',()=>set({q:q.value}));district.addEventListener('change',()=>set({district:district.value}));
   let populated=false;
   return {element:el('div',{class:'israel-filters locality-filters'},filterField('חיפוש יישוב',q,{search:true}),filterField('מחוז',district)),onData(rows){
    if(populated)return;
    const options=[...new Set(rows.map(r=>r.district).filter(Boolean))].sort(compare.compare);
    district.append(...options.map(name=>el('option',{value:name,text:name})),el('option',{value:NO_DISTRICT,text:'מחוז לא צוין'}));
    district.value=get().district;district.disabled=false;populated=true;
   }};
  },
  result(snapshot,filters){const rows=filterLocalities(snapshot,filters).sort((a,b)=>compare.compare(a.name,b.name)||a.id-b.id);return {rows,hasData:rows.length>0,count:rows.length===1?'יישוב אחד':`${number(rows.length)} יישובים`};},
  noResults:'נסו חיפוש אחר או בחרו מחוז אחר.',table:result=>localitiesTable(result.rows),footer:'מאגר המשרד להגנת הסביבה · לא מרשם רשמי',views:{}
 }
};

const viewText={chart:'גרף',map:'מפה',table:'טבלה',rank:'עשרת השמות הנפוצים'};
export function israelExplorer(kind,{initial,initialView,onSave,onRemove,compact=false}={}){
 const descriptor=descriptors[kind],source=sourceCatalog[kind];
 let view=source.views.includes(initialView)?initialView:source.views[0];
 let filters=descriptor.normalize(initial,view);
 let active=true,req=0,renderSeq=0,chart=null,data=null,snapshot=null,loadKey;
 const get=()=>filters;
 const refresh=()=>{
  const key=descriptor.key?.(filters,view);
  if(key!==loadKey||(!snapshot&&!loading)){update();return;}
  if(snapshot){data=descriptor.result(snapshot,filters,view);draw();}
 };
 const set=patch=>{
  const next=descriptor.normalize({...filters,...patch},view);
  if(JSON.stringify(next)===JSON.stringify(filters))return;
  filters=next;refresh();
 };
 const caption=el('span',{class:'caption','aria-live':'polite'});
 const output=el('div',{class:'output'});

 const controls=compact?null:descriptor.controls(filters,set,get);
 controls?.onView?.(view);
 const summary=compact?el('p',{class:'filter-summary',text:descriptor.summarize(filters,view)}):null;
 const chooseView=next=>{if(view!==next){view=next;if(summary)summary.textContent=descriptor.summarize(filters,view);controls?.onView?.(view);refresh();}};
 const availableViews=compact?source.views.filter(mode=>(mode==='rank')===(initialView==='rank')):source.views;
 const modes=availableViews.length>1?el('div',{class:'view-modes','aria-label':'סוג תצוגה'},availableViews.map(mode=>el('button',{type:'button','data-mode':mode,text:viewText[mode],onClick:()=>chooseView(mode)}))):null;
 const save=onSave?icoButton('bookmark','שמירת תצוגה בלוח',()=>{if(data?.hasData)onSave(kind,structuredClone(descriptor.saveFilters?.(filters,view)||filters),view);},{class:'save-view'}):null;
 const remove=onRemove?icoButton('trash-2','הסרת תצוגה מהלוח',onRemove):null;
 const surface=el('article',{class:`surface israel-surface${compact?' compact':''}`},
  el('div',{class:'card-head'},el('div',{},el(compact?'h3':'h2',{text:source.label}),israelSource(kind)),el('div',{class:'card-actions'},save,remove)),
  summary||controls.element,
  source.visibleNote?el('p',{class:'israel-message'},source.visibleNote.split(/(\d{4}-\d{2}-\d{2})/).map((t,i)=>i%2?el('bdi',{dir:'ltr',class:'indicator-date',text:t}):t)):null,
  el('div',{class:'israel-view-bar'},el('span',{text:'תצוגה'}),modes||el('strong',{text:viewText[view]})),output,
  el('div',{class:'view-foot'},caption,el('span',{text:descriptor.footer})));
 let loading=false;
 function draw(){
  const token=++renderSeq;
  chart?.destroy();chart=null;output.replaceChildren();
  for(const button of modes?.children||[])button.setAttribute('aria-pressed',String(button.dataset.mode===view));
  if(save)save.disabled=!data?.hasData;
  if(!data)return;
  caption.textContent=data.hasData?data.count:'אין תוצאות';
  if(!data.hasData){output.append(empty('אין תוצאות',view==='rank'?descriptor.rankEmpty:descriptor.noResults));return;}
  if(view==='table')output.append(descriptor.table(data));
  else if(view==='rank')output.append(descriptor.rank(data));
  else descriptor.views[view](output,data,()=>active&&token===renderSeq).then(item=>{if(active&&token===renderSeq)chart=item;else item?.destroy();})
   .catch(()=>{if(active&&token===renderSeq)output.replaceChildren(empty(view==='map'?'המפה לא נטענה':'הגרף לא נטען','אפשר לעבור לטבלה.'));});
  icons();
 }
 async function update(){
  const id=++req;loadKey=descriptor.key?.(filters,view);loading=true;data=null;snapshot=null;draw();output.append(pending());caption.textContent='טוען נתונים';
  try{
   const value=await descriptor.load(filters,view);
   if(!active||id!==req)return;
   snapshot=value;controls?.onData?.(value);data=descriptor.result(value,filters,view);draw();
  }catch(e){
   if(!active||id!==req)return;
   console.warn('Snapshot load:',e);caption.textContent='הטעינה נכשלה';
   output.replaceChildren(el('div',{class:'empty'},el('strong',{text:'לא הצלחנו לטעון את הנתונים'}),icoButton('refresh-cw','טעינה מחדש',update)));icons();
  }finally{if(id===req)loading=false;}
 }
 update();
 return {element:surface,destroy(){active=false;chart?.destroy();}};
}

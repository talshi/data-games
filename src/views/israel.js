import {israelCatalog,groups,firstYear,lastYear,namesAsset,localitiesURL} from '../catalog/israel.js';
import {normalizeNames,nameMatches,namesSeries,rankNames,MAX_NAMES,normalizeLocalities,filterLocalities,NO_DISTRICT} from '../query/israel.js';
import {el,icon,icoButton,icons,number,empty,pending} from './dom.js';

const compare=new Intl.Collator('he');
const cache=new Map();
const groupById=id=>groups.find(g=>g.id===id);
function load(url){
 if(!cache.has(url))cache.set(url,fetch(url,{credentials:'same-origin'}).then(r=>{
  if(!r.ok)throw Error(`Data HTTP ${r.status}`);
  return r.json();
 }).catch(e=>{cache.delete(url);throw e;}));
 return cache.get(url);
}
const anchor=(href,text)=>el('a',{href,text,target:'_blank',rel:'noreferrer'});
export function israelSource(kind){
 const source=israelCatalog[kind];
 const note=el('div',{class:'source-note israel-source-note',hidden:''},el('p',{text:source.note}),
  el('p',{},'גרסת נתונים מקומית · הורדה: ',el('bdi',{text:source.retrievedOn})),
  el('p',{},anchor(source.license,'רישיון שימוש'),source.about?' · ':null,source.about?anchor(source.about,'הסברי המקור'):null));
 const reveal=icoButton('info','פרטי המקור',()=>{note.hidden=!note.hidden;reveal.setAttribute('aria-expanded',String(!note.hidden));},{class:'source-help',attrs:{'aria-expanded':'false'}});
 return el('div',{},el('div',{class:'source-meta'},anchor(source.href,source.source),el('span',{class:'dot',text:'·'}),el('bdi',{text:source.period}),reveal),note);
}
const table=(label,columns,body)=>el('div',{class:'table-wrap',tabindex:'0','aria-label':label},el('table',{},el('thead',{},el('tr',{},columns.map((text,i)=>el('th',{scope:'col',class:i===0?'row-header':null,text})))),body));
const cell=text=>el('td',{text});
function countsTable({labels,series}){
 const body=el('tbody',{},labels.map((year,i)=>el('tr',{},el('th',{scope:'row',text:year}),series.map(({data})=>data[i]===null?el('td',{class:'missing',text:'לא פורסם'}):cell(number(data[i]))))).reverse());
 return table('טבלת שמות לפי שנת לידה',['שנת לידה',...series.map(s=>s.label)],body);
}
function rankingTable({rows}){
 const label='עשרת השמות הנפוצים';
 return el('div',{class:'table-area'},table(label,['מקום','שם','מספר אנשים'],el('tbody',{},rows.map(({rank,name,count})=>
  el('tr',{},cell(number(rank)),el('th',{scope:'row',text:name}),cell(number(count)))))),
  el('p',{class:'rank-note',text:'לפי ספירות שפורסמו. שמות עם אותה ספירה חולקים מקום, כולל במקום העשירי.'}));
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

const descriptors={
 names:{
  normalize:raw=>normalizeNames(raw,groups,firstYear,lastYear),
  load:f=>load(namesAsset(groupById(f.group))),
  summarize:(f,view)=>[groupById(f.group).label,view==='rank'?`עשרת השמות הנפוצים · ${f.rankYear}`:f.names.join(' מול '),view==='rank'?'':`${f.start}–${f.end}`].filter(Boolean).join(' · '),
  saveFilters:(f,view)=>view==='rank'?{group:f.group,rankYear:f.rankYear}:{group:f.group,start:f.start,end:f.end,names:f.names},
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
   let available=[];
   const input=el('input',{type:'search',placeholder:'הקלידו שם',autocomplete:'off',maxlength:120});
   const results=el('div',{class:'name-options',hidden:''});
   const selected=el('div',{class:'selected-names','aria-label':'שמות שנבחרו'});
   const hint=el('p',{class:'names-hint','aria-live':'polite'});
   const picker=el('div',{class:'name-picker'},selected,el('div',{class:'name-field'},filterField('הוספת שם',input,{search:true}),results),hint);
   const close=()=>{results.hidden=true;};
   function syncPicker(){
    const values=get().names;
    selected.hidden=!values.length;
    selected.replaceChildren(...values.map(name=>el('button',{type:'button',class:'name-chip','aria-label':`הסרת השם ${name}`,onClick:()=>{
     set({names:get().names.filter(value=>value!==name)});syncPicker();input.focus();close();
    }},el('span',{text:name}),el('span',{'aria-hidden':'true',text:'×'}))));
    input.disabled=!available.length||values.length>=MAX_NAMES;
    hint.textContent=values.length===MAX_NAMES?'נבחרו חמישה שמות. הסירו שם כדי להוסיף אחר.':'אפשר לבחור שם אחד או להשוות עד חמישה שמות.';
   }
   function suggestions(){
    const values=get().names;
    const options=nameMatches(available.filter(name=>!values.includes(name)),input.value);
    results.replaceChildren(...options.map(name=>el('button',{type:'button',text:name,onClick:()=>{
     set({names:[...get().names,name]});input.value='';close();syncPicker();
     if(input.disabled)selected.lastElementChild?.focus();else input.focus();
    }})));
    results.hidden=options.length===0;
   }
   input.addEventListener('input',suggestions);
   input.addEventListener('focus',suggestions);
   input.addEventListener('keydown',e=>{
    if((e.key==='ArrowDown'||e.key==='Enter')&&!results.hidden){e.preventDefault();const first=results.firstElementChild;e.key==='Enter'?first?.click():first?.focus();}
    if(e.key==='Escape')close();
   });
   picker.addEventListener('focusout',e=>{if(!picker.contains(e.relatedTarget))close();});
   results.addEventListener('keydown',e=>{
    if(e.key==='Escape'){input.focus();close();}
    if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();(e.key==='ArrowDown'?e.target.nextElementSibling:e.target.previousElementSibling||input)?.focus();}
   });
   group.addEventListener('change',()=>{available=[];input.value='';close();set({group:group.value,names:[]});syncPicker();});
   syncPicker();
   return {element:el('div',{class:'israel-filters names-filters'},filterField('מין וקבוצת אוכלוסייה',group,{class:'group-field'}),years,ranking.field,picker),
    onView(view){picker.hidden=years.hidden=view==='rank';ranking.field.hidden=view!=='rank';close();},
    onData(snapshot){available=Object.keys(snapshot);syncPicker();if(document.activeElement===input)suggestions();}};
  },
  result(snapshot,filters,view){
   if(view==='rank'){
    const rows=rankNames(snapshot,filters.rankYear,firstYear);
    return {rows,hasData:rows.length>0,count:`${filters.rankYear} · ${number(rows.length)} שמות`};
   }
   const result=namesSeries(snapshot,filters,firstYear);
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

const viewText={chart:'גרף',table:'טבלה',rank:'עשרת השמות הנפוצים'};
export function israelExplorer(kind,{initial,initialView,onSave,onRemove,compact=false}={}){
 const descriptor=descriptors[kind],source=israelCatalog[kind];
 let filters=descriptor.normalize(initial),view=source.views.includes(initialView)?initialView:source.views[0];
 let active=true,req=0,renderSeq=0,chart=null,data=null,snapshot=null;
 const get=()=>filters;
 const set=patch=>{
  const next=descriptor.normalize({...filters,...patch});
  if(JSON.stringify(next)===JSON.stringify(filters))return;
  const changedGroup=next.group!==filters.group;filters=next;
  if(snapshot&&!changedGroup){data=descriptor.result(snapshot,filters,view);draw();}else if(!snapshot&&!changedGroup&&loading){return;}else update();
 };
 const caption=el('span',{class:'caption','aria-live':'polite'});
 const output=el('div',{class:'output'});

 const controls=compact?null:descriptor.controls(filters,set,get);
 controls?.onView?.(view);
 const summary=compact?el('p',{class:'filter-summary',text:descriptor.summarize(filters,view)}):null;
 const chooseView=next=>{if(view!==next){view=next;if(summary)summary.textContent=descriptor.summarize(filters,view);controls?.onView?.(view);if(snapshot){data=descriptor.result(snapshot,filters,view);draw();}}};
 const availableViews=compact?source.views.filter(mode=>(mode==='rank')===(initialView==='rank')):source.views;
 const modes=availableViews.length>1?el('div',{class:'view-modes','aria-label':'סוג תצוגה'},availableViews.map(mode=>el('button',{type:'button','data-mode':mode,text:viewText[mode],onClick:()=>chooseView(mode)}))):null;
 const save=onSave?icoButton('bookmark','שמירת תצוגה בלוח',()=>{if(data?.hasData)onSave(kind,structuredClone(descriptor.saveFilters?.(filters,view)||filters),view);},{class:'save-view'}):null;
 const remove=onRemove?icoButton('trash-2','הסרת תצוגה מהלוח',onRemove):null;
 const surface=el('article',{class:`surface israel-surface${compact?' compact':''}`},
  el('div',{class:'card-head'},el('div',{},el(compact?'h3':'h2',{text:source.label}),israelSource(kind)),el('div',{class:'card-actions'},save,remove)),
  summary||controls.element,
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
   .catch(()=>{if(active&&token===renderSeq)output.replaceChildren(empty('הגרף לא נטען','אפשר לעבור לטבלה.'));});
  icons();
 }
 async function update(){
  const id=++req;loading=true;data=null;snapshot=null;draw();output.append(pending());caption.textContent='טוען נתונים';
  try{
   const value=await descriptor.load(filters);
   if(!active||id!==req)return;
   snapshot=value;controls?.onData(value);data=descriptor.result(value,filters,view);draw();
  }catch(e){
   if(!active||id!==req)return;
   console.warn('Snapshot load:',e);caption.textContent='הטעינה נכשלה';
   output.replaceChildren(el('div',{class:'empty'},el('strong',{text:'לא הצלחנו לטעון את הנתונים'}),icoButton('refresh-cw','טעינה מחדש',update)));icons();
  }finally{if(id===req)loading=false;}
 }
 update();
 return {element:surface,destroy(){active=false;chart?.destroy();}};
}

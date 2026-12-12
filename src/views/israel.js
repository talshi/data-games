import {israelCatalog,groups,firstYear,lastYear,namesAsset,localitiesURL} from '../catalog/israel.js';
import {normalizeNames,nameMatches,namesSeries,normalizeLocalities,filterLocalities,NO_DISTRICT} from '../query/israel.js';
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
  summarize:f=>[groupById(f.group).label,f.names.filter(Boolean).join(' מול '),`${f.start}–${f.end}`].filter(Boolean).join(' · '),
  controls(state,set,get){
   const group=el('select',{},groups.map(g=>el('option',{value:g.id,text:g.label})));group.value=state.group;
   const year=(key,label)=>{
    const input=el('input',{type:'number',min:firstYear,max:lastYear,value:state[key],step:1,inputmode:'numeric'});
    input.addEventListener('change',()=>{
     const n=input.valueAsNumber;
     if(!Number.isInteger(n)){input.value=get()[key];return;}
     const bounded=Math.max(firstYear,Math.min(lastYear,n));
     const raw=key==='start'?{start:bounded,end:Math.max(get().end,bounded)}:{start:Math.min(get().start,bounded),end:bounded};
     set(raw);syncYears();
    });
    return {input,field:filterField(label,input)};
   };
   const start=year('start','משנה'),end=year('end','עד שנה');
   const syncYears=()=>{start.input.value=get().start;end.input.value=get().end;};
   let available=[];
   const names=Array.from({length:2},(_,i)=>{
    const label=i===0?'שם ראשון':'שם להשוואה';
    const input=el('input',{type:'search',value:state.names[i],placeholder:'הקלידו שם',autocomplete:'off',maxlength:120});
    const results=el('div',{class:'name-options',hidden:''});
    const wrap=el('div',{class:'name-field'},filterField(label,input,{search:true}),results);
    const setName=(name,close)=>{
     const values=[...get().names];values[i]=name;set({names:values});if(close){input.value=name;results.hidden=true;}
    };
    const suggestions=()=>{
     const options=nameMatches(available,input.value);
     results.replaceChildren(...options.map(name=>el('button',{type:'button',text:name,onClick:()=>{input.focus();setName(name,true);}})));
     results.hidden=options.length===0 || (options.length===1&&options[0]===input.value);
    };
    input.addEventListener('input',()=>{setName(input.value,false);suggestions();});
    input.addEventListener('focus',suggestions);
    input.addEventListener('keydown',e=>{
     if(e.key==='ArrowDown'&&!results.hidden){e.preventDefault();results.querySelector('button')?.focus();}
     if(e.key==='Escape')results.hidden=true;
     if(e.key==='Enter'&&!results.hidden){e.preventDefault();results.querySelector('button')?.click();}
    });
    wrap.addEventListener('focusout',e=>{if(!wrap.contains(e.relatedTarget))results.hidden=true;});
    wrap.addEventListener('keydown',e=>{if(e.key==='Escape'&&e.target!==input){input.focus();results.hidden=true;}});
    return {input,wrap,suggestions,results};
   });
   group.addEventListener('change',()=>{available=[];set({group:group.value,names:['','']});for(const f of names){f.input.value='';f.results.hidden=true;}});
   return {element:el('div',{class:'israel-filters names-filters'},...names.map(n=>n.wrap),filterField('מין וקבוצת אוכלוסייה',group,{class:'group-field'}), el('div',{class:'year-range'},start.field,end.field)),
    onData(snapshot){available=Object.keys(snapshot);for(const f of names){if(document.activeElement===f.input)f.suggestions();}}};
  },
  result(snapshot,filters){
   const result=namesSeries(snapshot,filters,firstYear);
   return {...result,hasData:result.series.length>0,count:`${number(result.labels.length)} שנות לידה · ${number(result.series.length)} שמות`,
    unmatched:filters.names.filter(name=>name&&!Object.hasOwn(snapshot,name))};
  },
  noResults:'הקלידו שם ובחרו מההצעות. אפשר להשוות שני שמות מאותה קבוצה.',table:countsTable,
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

const viewText={chart:'גרף',table:'טבלה'};
export function israelExplorer(kind,{initial,initialView,onSave,onRemove,compact=false}={}){
 const descriptor=descriptors[kind],source=israelCatalog[kind];
 let filters=descriptor.normalize(initial),view=source.views.includes(initialView)?initialView:source.views[0];
 let active=true,req=0,renderSeq=0,chart=null,data=null,snapshot=null;
 const get=()=>filters;
 const set=patch=>{
  const next=descriptor.normalize({...filters,...patch});
  if(JSON.stringify(next)===JSON.stringify(filters))return;
  const changedGroup=next.group!==filters.group;filters=next;
  if(snapshot&&!changedGroup){data=descriptor.result(snapshot,filters);draw();}else if(!snapshot&&!changedGroup&&loading){return;}else update();
 };
 const caption=el('span',{class:'caption','aria-live':'polite'});
 const output=el('div',{class:'output'});
 const message=el('p',{class:'israel-message',hidden:''});
 const controls=compact?null:descriptor.controls(filters,set,get);
 const chooseView=next=>{if(view!==next){view=next;if(data)draw();}};
 const modes=source.views.length>1?el('div',{class:'view-modes','aria-label':'סוג תצוגה'},source.views.map(mode=>el('button',{type:'button','data-mode':mode,text:viewText[mode],onClick:()=>chooseView(mode)}))):null;
 const save=onSave?icoButton('bookmark','שמירת תצוגה בלוח',()=>{if(data?.hasData&&!data.unmatched?.length)onSave(kind,structuredClone(filters),view);},{class:'save-view'}):null;
 const remove=onRemove?icoButton('trash-2','הסרת תצוגה מהלוח',onRemove):null;
 const surface=el('article',{class:`surface israel-surface${compact?' compact':''}`},
  el('div',{class:'card-head'},el('div',{},el(compact?'h3':'h2',{text:source.label}),israelSource(kind)),el('div',{class:'card-actions'},save,remove)),
  compact?el('p',{class:'filter-summary',text:descriptor.summarize(filters)}):controls.element,
  el('div',{class:'israel-view-bar'},el('span',{text:'תצוגה'}),modes||el('strong',{text:'טבלה'})),message,output,
  el('div',{class:'view-foot'},caption,el('span',{text:descriptor.footer})));
 let loading=false;
 function draw(){
  const token=++renderSeq;
  chart?.destroy();chart=null;output.replaceChildren();
  for(const button of modes?.children||[])button.setAttribute('aria-pressed',String(button.dataset.mode===view));
  if(save)save.disabled=!data?.hasData||Boolean(data?.unmatched?.length);
  message.hidden=true;
  if(!data)return;
  caption.textContent=data.hasData?data.count:'אין תוצאות';
  if(data.unmatched?.length){message.hidden=false;message.textContent='לא נמצא בקבוצה: '+data.unmatched.join(', ')+' · בחרו שם מההצעות.';}
  if(!data.hasData){output.append(empty('אין תוצאות',descriptor.noResults));return;}
  if(view==='table')output.append(descriptor.table(data));
  else descriptor.views[view](output,data,()=>active&&token===renderSeq).then(item=>{if(active&&token===renderSeq)chart=item;else item?.destroy();})
   .catch(()=>{if(active&&token===renderSeq)output.replaceChildren(empty('הגרף לא נטען','אפשר לעבור לטבלה.'));});
  icons();
 }
 async function update(){
  const id=++req;loading=true;data=null;snapshot=null;draw();output.append(pending());caption.textContent='טוען נתונים';
  try{
   const value=await descriptor.load(filters);
   if(!active||id!==req)return;
   snapshot=value;controls?.onData(value);data=descriptor.result(value,filters);draw();
  }catch(e){
   if(!active||id!==req)return;
   console.warn('Snapshot load:',e);caption.textContent='הטעינה נכשלה';
   output.replaceChildren(el('div',{class:'empty'},el('strong',{text:'לא הצלחנו לטעון את הנתונים'}),icoButton('refresh-cw','טעינה מחדש',update)));icons();
  }finally{if(id===req)loading=false;}
 }
 update();
 return {element:surface,destroy(){active=false;chart?.destroy();}};
}

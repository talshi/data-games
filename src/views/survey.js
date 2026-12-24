import {collection} from './survey-collection.js';
import {surveyCatalog} from '../catalog/survey.js';
import {roadAnnualConfig,roadZoneConfig} from '../catalog/survey-extra.js';
import {el,empty,icoButton,icons,number,pending} from './dom.js';
const cache=new Map();
const countryNames=new Intl.DisplayNames(['he'],{type:'region',fallback:'none'});
const knownNames={ISR:'ישראל',USA:'ארצות הברית',GBR:'הממלכה המאוחדת',DEU:'גרמניה',FRA:'צרפת',JPN:'יפן',CHN:'סין',EGY:'מצרים',JOR:'ירדן',TUR:'טורקיה'};
const groupLabel=(id,raw)=>knownNames[id]||(id.length===2?countryNames.of(id):null)||raw;
const link=(href,text)=>el('a',{href,text,target:'_blank',rel:'noreferrer'});
function load(url){
 if(!cache.has(url))cache.set(url,fetch(url,{credentials:'same-origin'}).then(r=>{if(!r.ok)throw Error('Data unavailable');return r.json();}).catch(err=>{cache.delete(url);throw err;}));
 return cache.get(url);
}
export function surveySource(id,c=surveyCatalog[id]){
 const note=el('div',{class:'source-note israel-source-note',hidden:''},el('p',{text:c.note}),el('p',{},'הורדת תמונת המצב: ',el('bdi',{text:c.retrievedOn})),el('p',{},c.license?link(c.license,c.licenseLabel||'תנאי שימוש'):null,c.about&&c.license?' · ':null,c.about?link(c.about,c.aboutLabel||'קישור לפרסום או לקובץ'):null,c.download&&(c.license||c.about)?' · ':null,c.download?el('a',{href:c.url,download:c===roadAnnualConfig?'road-accident-locality-years.json':`${id}.json`,text:'הורדת תצוגת הנתונים (JSON)'}):null));
 const button=icoButton('info','פרטי המקור',()=>{note.hidden=!note.hidden;button.setAttribute('aria-expanded',String(!note.hidden));},{class:'source-help',attrs:{'aria-expanded':'false'}});
 return el('div',{},el('div',{class:'source-meta'},c.href?link(c.href,c.source):el('span',{text:c.source}),' · ',el('bdi',{text:c.period}),button),note);
}
const show=value=>value==null?'לא פורסם':typeof value==='number'?number(value):String(value);
function table(label,columns,rows,format=show){
 const body=el('tbody');let page=0;const size=18;
 const wrap=el('div',{class:'table-wrap',tabindex:'0',role:'region','aria-label':label},el('table',{},el('thead',{},el('tr',{},columns.map(text=>el('th',{scope:'col',text})))),body));
 const max=Math.ceil(rows.length/size),counter=el('span',{'aria-live':'polite'});
 const previous=icoButton('chevron-right','העמוד הקודם',()=>{page--;draw();});
 const next=icoButton('chevron-left','העמוד הבא',()=>{page++;draw();});
 function draw(){
  body.replaceChildren(...rows.slice(page*size,(page+1)*size).map(row=>el('tr',{},row.map((v,i)=>el(i?'td':'th',i?{}:{scope:'row'},el('bdi',{text:format(v)}))))));
  counter.textContent=`${page+1} מתוך ${max}`;previous.disabled=page===0;next.disabled=page+1>=max;wrap.scrollTop=0;
 }
 draw();return el('div',{class:'table-area'},wrap,max>1?el('div',{class:'pager'},previous,counter,next):null);
}
function field(label,choices,initial,onChange){
 const select=el('select',{},choices.map(([value,text])=>el('option',{value,text})));select.value=initial;
 select.addEventListener('change',()=>onChange(select.value));
 return el('label',{class:'israel-field'},el('span',{class:'field-label',text:label}),el('span',{class:'field'},select));
}
function fillSeries(rows){
 const byKey=new Map(rows.map(r=>[r[0],r]));
 const start=rows[0][0],end=rows.at(-1)[0],monthly=start.length===7;
 const index=s=>monthly?Number(s.slice(0,4))*12+Number(s.slice(5))-1:Number(s);
 const actual=i=>monthly?`${Math.floor(i/12)}-${String(i%12+1).padStart(2,'0')}`:String(i);
 return Array.from({length:index(end)-index(start)+1},(_,i)=>{const key=actual(index(start)+i);return byKey.get(key)||[key];});
}
export function surveyExplorer(id,options={}){
 if(id!=='road-accidents')return surveyView(id,options);
 const wrapper=el('div'),compact=options.compact===true;
 const alternatives={zones:roadZoneConfig,annual:roadAnnualConfig};
 let mode=Object.hasOwn(alternatives,options.initial?.sourceMode)?options.initial.sourceMode:'municipal',active;
 const selector=compact?null:field('מקור הנתונים',[
  ['municipal','לפי רשות מקומית'],['zones','לפי אזור תנועה'],['annual','לפי יישוב ושנה']
 ],mode,next=>{mode=next;open();selector.querySelector('select').focus({preventScroll:true});});
 const selectorBox=selector?el('div',{class:'israel-filters locality-filters'},selector):null;
 function open(initial){
  active?.destroy();
  active=surveyView(id,{...options,initial,sourceSelector:selectorBox,config:alternatives[mode],
   onSave:(id,filters,view)=>options.onSave?.(id,mode==='municipal'?filters:{...filters,sourceMode:mode},view)});
  wrapper.replaceChildren(active.element);
 }
 open(options.initial);
 return {element:wrapper,destroy(){active.destroy();}};
}
function surveyView(id,{initial,initialView,onSave,onRemove,compact=false,sourceSelector=null,config}={}){
 const c=config||surveyCatalog[id],visual=c.matrix||c.records||c.gallery?'table':c.map?'map':'chart';
 const output=el('div',{class:'output'},pending()),controls=el('div',{class:`israel-filters locality-filters${c.stackFilters?' survey-stack-filters':''}`}),status=el('div',{class:'view-foot','aria-live':'polite'}),bar=el('div',{class:'israel-view-bar'});
 let dead=false,token=0,presentation,raw,f,view=initialView==='table'?'table':visual;
 const groupMap=new Map();
 const action=compact?icoButton('trash-2','הסרה מהלוח',()=>onRemove?.()):icoButton('bookmark','שמירת תצוגה בלוח',()=>{if(f)onSave?.(id,{...f},view);},{class:'save-view',attrs:{disabled:''}});
 const article=el('article',{class:`surface israel-surface${compact?' compact':''}${c===roadZoneConfig?' road-zone-surface':c===roadAnnualConfig?' road-annual-surface':''}`},el('div',{class:'card-head'},el('div',{},el('h2',{text:c.label}),surveySource(id,c)),action),sourceSelector,controls,c.visibleNote?el('p',{class:'israel-message',text:c.visibleNote}):null,bar,output,status);
 function update(patch){Object.assign(f,patch);render();}
 const labelFor=(group,label)=>c.groupNames?.[group]||groupLabel(group,label);
 function render(){
  const current=++token;presentation?.destroy();presentation=null;if(!compact)action.disabled=false;
  if(c.matrix){
   const {columns,rows}=raw.matrix;
   output.replaceChildren(el('p',{class:'survey-scroll-tip',text:'אפשר לגלול את הטבלה לרוחב לצפייה בכל השנים.'}),table(c.label,columns,rows,String));
   output.classList.add('survey-matrix');
   status.replaceChildren(el('span',{class:'caption',text:'12 חודשים × 6 שנים'}),el('span',{text:c.unit}));
   icons();return;
  }
  if(c.gallery||c.records){
   let rows=c.gallery?raw.items:raw.rows;
   const term=(f.q||'').trim().normalize('NFKC').toLocaleLowerCase('he');
   if(c.gallery){
    rows=rows.filter(item=>(!f.kind||item.type===f.kind)&&(!term||[item.title,item.date,item.material].some(v=>v?.normalize('NFKC').toLocaleLowerCase('he').includes(term))));
   }else{
    rows=rows.filter(row=>(!f.kind||row[c.datasetGroup]===f.kind)&&(!term||(c.searchColumns||[0]).some(i=>row[i]?.normalize('NFKC').toLocaleLowerCase('he').includes(term))));
    if(f.sort)rows.sort((a,b)=>b[Number(f.sort)]-a[Number(f.sort)]||a[0].localeCompare(b[0],'he'));
   }
   status.replaceChildren(el('span',{class:'caption',text:`${number(rows.length)} ${c.gallery?'פריטים':rows.length===1&&c.recordSingular?c.recordSingular:'רשומות'}`}),el(c===roadAnnualConfig?'bdi':'span',{text:c.period}));
   output.replaceChildren(rows.length?(c.gallery?collection(rows):table(c.label,c.columns,rows)):empty('לא נמצאו תוצאות',c.emptyNote||'שנו את החיפוש או את הסינון.'));
   if(c.tableTip&&rows.length)output.prepend(el('p',{class:'survey-scroll-tip',text:c.tableTip}));
   icons();return;
  }
  const modes=el('div',{class:'view-modes'},[[visual,c.map?'מפה':'גרף'],['table','טבלה']].map(([key,text])=>el('button',{type:'button',text,'aria-pressed':String(view===key),onClick:()=>{view=key;render();bar.querySelector(`[aria-pressed=true]`)?.focus();}})));
  bar.replaceChildren(modes);
  let rows;
  if(c.map){
   rows=c.osm?raw.rows.filter(r=>!f.kind||r[2]===f.kind):raw.rows.filter(r=>Number(r[0].slice(0,4))>=Number(f.from)&&r[2]>=Number(f.mag));
  }else{
   const group=groupMap.get(f.group);
   rows=f.span==='all'?group[2]:group[2].slice(-Number(f.span));
  }
  status.replaceChildren(el('span',{class:'caption',text:`${number(rows.length)} ${c.osm?'ישויות':c.map?'אירועים':'תצפיות'}`}),el('span',{text:c.osm?'ישויות ממופות · לא ספירת מתחמים':c.map?'תאריכים ב־UTC · לא מפת סיכון':(c.footerNote||c.unit)}));
  output.replaceChildren();
  if(!rows.length)output.append(empty('לא נמצאו תוצאות','בחרו תקופה או מסנן אחרים.'));
  else if(view==='table')output.append(c.osm?table(c.label,['שם במקור','סוג','קו רוחב','קו אורך'],rows.map(r=>[r[0],r[1],r[4],r[5]])):c.map?table(c.label,['תאריך','מקום','מגניטודה','עומק (ק״מ)'],rows.map(r=>r.slice(0,4))):table(c.label,[c.periodLabel,...(c.tableMetrics||c.metrics)],[...rows].reverse()));
  else if(c.map){
   const node=el('div',{class:'map','aria-label':`מפה: ${c.label}. הנתונים זמינים גם בטבלה.`});output.append(node);
   import('./survey-map.js').then(({surveyMap})=>{if(!dead&&current===token)presentation=surveyMap(node,rows,c.osm?raw:null);}).catch(()=>failVisual(current));
  }else{
   const canvas=el('canvas',{role:'img','aria-label':`גרף: ${c.label}. הערכים זמינים גם בטבלה.`});
   output.append(el('div',{class:'chart'},canvas));
   const full=c.categorical?rows:fillSeries(rows);
   const formatValue=value=>`${new Intl.NumberFormat('he-IL',{maximumFractionDigits:c.digits}).format(value)} ${c.unit}`;
   import('./chart.js').then(({createSeriesChart})=>{if(!dead&&current===token)presentation=createSeriesChart(canvas,full.map(r=>r[0]),c.metrics.map((label,i)=>({label,data:full.map(r=>r[i+1]??null)})),{pointsForIsolated:true,yLabel:c.unit,formatValue,tickPrecision:c.digits,bars:c.bars,xTickPadding:c.xTickPadding});}).catch(()=>failVisual(current));
  }
  icons();
 }
 function failVisual(current){if(!dead&&current===token)output.replaceChildren(empty('התצוגה לא נטענה','אפשר לעבור לטבלה.'));}
 load(c.url).then(result=>{
  if(dead)return;if(result.schema!==1)throw Error('Unsupported data format');raw=result;
  if(c.matrix){
   f={};controls.hidden=true;bar.hidden=true;
  }else if(c.gallery||c.records){
   const kinds=[...new Set((c.gallery?raw.items.map(x=>x.type):raw.rows.map(x=>x[c.datasetGroup])).filter(Boolean))].sort((a,b)=>c.newestFirst?b.localeCompare(a,'he'):a.localeCompare(b,'he'));
   f={q:typeof initial?.q==='string'?initial.q.slice(0,100):'',kind:kinds.includes(initial?.kind)?initial.kind:'',sort:c.sorts?.some(([id])=>String(id)===initial?.sort)?initial.sort:''};
   if(!compact){
    const search=el('input',{type:'search',maxlength:'100',value:f.q,placeholder:c.searchPlaceholder||'',onInput:e=>update({q:e.target.value})});
    controls.append(el('label',{class:'israel-field'},el('span',{class:'field-label',text:'חיפוש'}),el('span',{class:'field'},search)));
    if(kinds.length>1)controls.append(field(c.groupTitle||'סוג פריט',[['','הכול'],...kinds.map(v=>[v,v])],f.kind,x=>update({kind:x})));
    if(c.sorts)controls.append(field('מיון',[['','לפי שם'],...c.sorts.map(([id,label])=>[String(id),label])],f.sort,x=>update({sort:x})));
   }
   bar.hidden=true;
  }else if(c.osm){
   f={kind:['node','way'].includes(initial?.kind)?initial.kind:''};
   controls.append(field('סוג מיפוי',[['','הכול'],['node','נקודה'],['way','שטח']],f.kind,x=>update({kind:x})));
  }else if(c.map){
   f={from:['2000','2010','2020'].includes(initial?.from)?initial.from:'2000',mag:['4','4.5','5','5.5'].includes(initial?.mag)?initial.mag:'4'};
   controls.append(field('משנה', ['2000','2010','2020'].map(x=>[x,x]),f.from,x=>update({from:x})),field('מגניטודה מזערית',['4','4.5','5','5.5'].map(x=>[x,x]),f.mag,x=>update({mag:x})));
  }else{
   raw.groups.forEach(group=>groupMap.set(group[0],group));
   const monthly=c.periodLabel==='חודש', spans=c.spans||(c.categorical?[['all','כל התקופה']]:monthly?[['all','כל התקופה'],['120','עד 120 תצפיות אחרונות'],['60','עד 60 תצפיות אחרונות']]:[['all','כל התקופה'],['20','עד 20 תצפיות אחרונות'],['10','עד 10 תצפיות אחרונות']]);
   f={group:groupMap.has(initial?.group)?initial.group:c.defaultGroup,span:spans.some(([id])=>id===initial?.span)?initial.span:String(c.defaultSpan||'all')};
   if(c.group){const choices=raw.groups.map(([id,label])=>[id,labelFor(id,label)]).sort((a,b)=>a[1].localeCompare(b[1],'he'));controls.append(field(c.group,choices,f.group,x=>update({group:x})));}
   if(spans.length>1)controls.append(field('טווח תצוגה',spans,f.span,x=>update({span:x})));
  }
  if(compact){
   controls.hidden=true;
   const g=groupMap.get(f.group);
   if(g||(c.map&&!c.osm))controls.before(el('p',{class:'filter-summary',text:g?`${labelFor(g[0],g[1])}${f.span==='all'?' · כל התקופה':` · עד ${f.span} תצפיות אחרונות`}`:`משנת ${f.from} · מגניטודה ${f.mag} ומעלה`}));
  }
  render();
 }).catch(()=>{if(!dead)output.replaceChildren(empty('לא ניתן לטעון את הנתונים','נסו שוב מאוחר יותר.'));});
 return {element:article,destroy(){dead=true;presentation?.destroy();}};
}

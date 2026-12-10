import {articles,catalog,manifest} from '../catalog/index.js';
import * as engine from '../query/engine.js';
import {normalizePlaces,normalizeWiki,oldestAge} from '../query/filters.js';
import {el, icon, icoButton, icons, number, dateText, empty, pending} from './dom.js';
const articleIds=articles.map(a=>a.id);
const title=id=>articles.find(a=>a.id===id)?.title||id;
const defaultState=kind=>kind==='wiki'?normalizeWiki(null,manifest.wiki,articleIds):normalizePlaces(null);
export function sourceMeta(kind){
 const c=catalog[kind], m=manifest[kind==='places'?'natural':'wiki'];
 const latest=kind==='places'? `גרסה ${m.version}` : `עד ${dateText(m.latestCommon)}`;
 const note=el('p',{class:'source-note',hidden:'',text:c.note});
 const hint=icoButton('info','פרטי המקור',()=>{note.hidden=!note.hidden;hint.setAttribute('aria-expanded',String(!note.hidden));},{class:'source-help',attrs:{'aria-expanded':'false'}});
 return el('div',{},el('div',{class:'source-meta'},el('a',{href:c.href,target:'_blank',rel:'noreferrer',text:c.source}),el('span',{class:'dot',text:'·'}),el('bdi',{text:latest}),hint),note);
}
function table(cols){return el('table',{},el('thead',{},el('tr',{},cols.map(c=>el('th',{scope:'col',text:c})))));}
function placesTable(rows,focus){
 const dest=el('div',{class:'table-wrap',tabindex:'0','aria-label':'טבלת יישובים'});
 const t=table(['יישוב','מדינה','קואורדינטות']);
 const body=el('tbody');t.append(body);dest.append(t);
 let page=0;const max=Math.ceil(rows.length/20),pageText=el('span',{class:'page-count'});
 const prev=icoButton('chevron-right','העמוד הקודם',()=>{page--;draw();});
 const next=icoButton('chevron-left','העמוד הבא',()=>{page++;draw();});
 function draw(){
  body.replaceChildren(...rows.slice(page*20,(page+1)*20).map(r=>el('tr',{'data-id':r.id},el('td',{},el('button',{type:'button',class:'place-row',onClick:()=>focus(r),text:r.name_he||r.name})),el('td',{text:r.country}),el('td',{class:'coords'},el('bdi',{text:`${r.lat.toFixed(2)}, ${r.lon.toFixed(2)}`})))));
  prev.disabled=page===0;next.disabled=page>=max-1;pageText.textContent=`${page+1} מתוך ${max}`;dest.scrollTop=0;icons();
 }
 draw();return el('div',{class:'table-area'},dest,el('div',{class:'pager'},prev,pageText,next));
}
function wikiTable(rows,filters){
 const dest=el('div',{class:'table-wrap',tabindex:'0','aria-label':'טבלת צפיות יומיות'});
 const t=table(['תאריך',...filters.ids.map(title)]);
 const indexed=new Map();
 for(const r of rows){if(!indexed.has(r.day))indexed.set(r.day,new Map()); indexed.get(r.day).set(r.article_id,r.views);}
 t.append(el('tbody',{},[...indexed].reverse().map(([day,data])=>el('tr',{},el('td',{},el('bdi',{text:dateText(day)})),filters.ids.map(id=>{const v=data.get(id);return el('td',v==null?{'aria-label':'חסר',class:'missing',text:'חסר'}:{text:number(v)});})))));dest.append(t);return dest;
}
export function explorer(kind,{initial,onSave,onRemove,compact=false}={}){
 const config=catalog[kind];
 let filters=initial?(kind==='places'?normalizePlaces(initial):normalizeWiki(initial,manifest.wiki,articleIds)):defaultState(kind);
 let rows=[],active=true,request=0,disposable,timer,tableMode=false,lastState='idle';
 const surface=el('article',{class:`surface ${compact?'compact':''}`});
 const caption=el('span',{class:'caption','aria-live':'polite'});
 const output=el('div',{class:'output'});
 const details=el('div',{class:'notice',hidden:''});
 const meta=sourceMeta(kind);
 const controls=el('div',{class:'filters'});
 const actions=el('div',{class:'card-actions'});
 let saveButton;
 const standard=kind==='places'?'מפה':'גרף';
 const viewButton=icoButton('table-2','הצגת טבלה',()=>{tableMode=!tableMode;viewButton.setAttribute('aria-pressed',String(tableMode));viewButton.title=tableMode?'הצגת '+standard:'הצגת טבלה';viewButton.setAttribute('aria-label',viewButton.title);viewButton.replaceChildren(icon(tableMode?(kind==='places'?'map':'chart-no-axes-combined'):'table-2'));show();icons();},{attrs:{'aria-pressed':'false'}});
 actions.append(viewButton);
 if(onSave){saveButton=icoButton('bookmark','שמירת תצוגה בלוח',()=>{if(lastState==='ready'&&rows.length)onSave(kind,structuredClone(filters));},{class:'save-view'});actions.append(saveButton);}
 if(onRemove)actions.append(icoButton('trash-2','הסרת תצוגה מהלוח',onRemove));
 if(compact){
  const description=kind==='places'?[filters.country,filters.q].filter(Boolean).join(' · '):[filters.ids.map(title).join(' · '), `${dateText(filters.start)} עד ${dateText(filters.end)}`].join(' · ');
  if(description)controls.append(el('p',{class:'filter-summary',text:description}));
 }else if(kind==='places'){
  const country=el('select',{'aria-label':'מדינה'},el('option',{value:'',text:'כל המדינות'}));
  engine.listCountries().then(a=>{if(active){country.append(...a.map(x=>el('option',{value:x.country,text:x.country})));country.value=filters.country;}}).catch(()=>{});
  const search=el('input',{type:'search',placeholder:'חיפוש יישוב',value:filters.q,'aria-label':'חיפוש יישוב'});
  search.addEventListener('input',()=>{filters={...filters,q:search.value.trim()};if(saveButton)saveButton.disabled=true;clearTimeout(timer);timer=setTimeout(update,170);});
  country.addEventListener('change',()=>{filters={...filters,country:country.value};clearTimeout(timer);update();});
  controls.append(el('label',{class:'field search'},el('span',{class:'sr',text:'חיפוש יישוב'}),icon('search'),search),el('label',{class:'field'},el('span',{class:'sr',text:'סינון מדינה'}),country));
 }else{
  const chipList=el('fieldset',{class:'chips'},el('legend',{text:'ערכים להשוואה · עד שלושה'}));
  const inputs=articles.map(a=>{
   const checkbox=el('input',{type:'checkbox',value:a.id});checkbox.checked=filters.ids.includes(a.id);
   checkbox.addEventListener('change',()=>{filters={...filters,ids:articles.filter((_,i)=>inputs[i].checked).map(a=>a.id).slice(0,3)};limit();update();});
   chipList.append(el('label',{},checkbox,el('span',{text:a.title})));return checkbox;
  });
  function limit(){for(const input of inputs)input.disabled=!input.checked&&filters.ids.length>=3;}
  limit();
  const dateField=(key,desc)=>{const i=el('input',{type:'date',min:manifest.wiki.start,max:manifest.wiki.end,value:filters[key],required:''});i.addEventListener('change',()=>{if(i.value){filters=normalizeWiki({...filters,[key]:i.value},manifest.wiki,articleIds);i.value=filters[key];update();}});return el('label',{class:'date-field'},el('span',{text:desc}),i);};
  controls.append(chipList,el('div',{class:'dates'},dateField('start','מתאריך'),dateField('end','עד תאריך')));
 }
 if(kind==='wiki'&&oldestAge(manifest.wiki.latestCommon)>4){details.hidden=false;details.textContent='נתוני הצפיות לא התעדכנו לאחרונה. מוצגת הגרסה התקינה האחרונה.';}
 const cardTitle=el(compact?'h3':'h2',{text:config.label});
 surface.append(el('div',{class:'card-head'},el('div',{},cardTitle,meta),actions),controls,details,output,el('div',{class:'view-foot'},caption,el('span',{text:kind==='wiki'?'ימים לפי UTC':'כיסוי עולמי'})));
 function show(){
  disposable?.destroy();disposable=null;output.replaceChildren();
  if(saveButton)saveButton.disabled=lastState!=='ready'||!rows.length;
  if(lastState!=='ready'){
   if(lastState==='loading')output.append(pending());
   if(lastState==='failed')output.append(el('div',{class:'empty'},el('strong',{text:'לא הצלחנו לטעון את הנתונים'}),el('p',{text:'נסה לטעון שוב. לא השתנה שום דבר בתצוגה ששמרת.'}),icoButton('refresh-cw','טעינה מחדש',update)));
   return;
  }
  if(!rows.length){output.append(empty('אין תוצאות',kind==='places'?'נסה חיפוש אחר או שנה את סינון המדינה.':!filters.ids.length?'בחר לפחות ערך אחד.':'בדוק את טווח התאריכים.'));return;}
  if(tableMode){output.append(kind==='places'?placesTable(rows,focusMap):wikiTable(rows,filters));return;}
  if(kind==='places'){
   const canvas=el('div',{class:'map','aria-label':'מפת יישובים'}); output.append(canvas);
   import('./map.js').then(({createMap})=>{
     if(!active||!canvas.isConnected)return;
     const map=createMap(canvas,r=>{caption.textContent=`${r.name_he||r.name} · ${r.country}`;});map.setRows(rows);disposable=map;
     if(focusPending){map.focus(focusPending);focusPending=null;}
   }).catch(()=>{if(canvas.isConnected)canvas.replaceChildren(empty('המפה לא נטענה','אפשר לעבור לטבלה.'));});
  }else{
   const graph=el('canvas',{role:'img','aria-label':'גרף צפיות יומיות. המספרים זמינים גם בטבלה.'});
   output.append(el('div',{class:'chart'},graph));
   import('./chart.js').then(({createChart})=>{if(active&&graph.isConnected)disposable=createChart(graph,rows,filters);}).catch(()=>{if(graph.isConnected)output.replaceChildren(empty('הגרף לא נטען','אפשר לעבור לטבלה.'));});
  }
 }
 let focusPending=null;
 function focusMap(row){focusPending=row;viewButton.click();}
 async function update(){
  const marker=++request, state=structuredClone(filters);
  lastState='loading'; caption.textContent='טוען נתונים';show();
  try{
   const result=await engine[kind](state);
   if(!active||marker!==request)return;
   rows=result;lastState='ready';caption.textContent=kind==='places'?rows.length===1?'יישוב אחד':`${number(rows.length)} יישובים`:`${number(new Set(rows.map(r=>r.day)).size)} ימים · ${number(state.ids.length)} ערכים`;
  }catch(e){if(!active||marker!==request)return;console.warn('Data query:',e);lastState='failed';caption.textContent='הטעינה נכשלה';}
  show();icons();
 }
 update();
 return {element:surface,destroy(){active=false;clearTimeout(timer);disposable?.destroy();}};
}

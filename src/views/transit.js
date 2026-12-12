import {transitCatalog as source} from '../catalog/transit.js';
import {filterTransit,indexTransit,normalizeTransit,transitModes} from '../query/transit.js';
import {el,empty,icoButton,icons,number,pending} from './dom.js';

let cached;
function load(){
 cached??=fetch(source.url,{credentials:'same-origin'}).then(response=>{
  if(!response.ok)throw Error(`Transit snapshot HTTP ${response.status}`);
  return response.json();
 }).then(indexTransit).catch(error=>{cached=null;throw error;});
 return cached;
}
const anchor=(href,text)=>el('a',{href,text,target:'_blank',rel:'noreferrer'});
const modes={map:'מפה',table:'טבלה'};
export function transitSource(version){
 const date=el('bdi',{text:version??source.period});
 const notes=el('div',{class:'source-note israel-source-note',hidden:''},
  el('p',{text:'היישוב וסוג התחבורה מבוססים על התוויות במאגר. הרקע להמחשה, ללא רחובות. זו אינה מפת שירות או מקור ללוחות זמנים.'}),
  el('p',{},anchor(source.license,'תנאי שימוש'),' · ',anchor(source.metadata,'הסברי המקור')));
 const reveal=icoButton('info','פרטי המקור',()=>{notes.hidden=!notes.hidden;reveal.setAttribute('aria-expanded',String(!notes.hidden));},{class:'source-help',attrs:{'aria-expanded':'false'}});
 return {date,element:el('div',{},el('div',{class:'source-meta'},anchor(source.href,source.source),el('span',{class:'dot',text:'·'}),date,reveal),notes)};
}
function field(label,control){
 return el('label',{class:'israel-field'},el('span',{class:'field-label',text:label}),el('span',{class:'field'},control));
}
function transitTable(rows,snapshot){
 const size=15,total=Math.ceil(rows.length/size);
 let page=0;
 const body=el('tbody');
 const headings=['מזהה תחנה','יישוב לפי המקור','סוג תחבורה'];
 const wrapper=el('div',{class:'table-wrap',tabindex:'0','aria-label':'טבלת תחנות תחבורה'},
  el('table',{},el('thead',{},el('tr',{},headings.map(text=>el('th',{scope:'col',text})))),body));
 const counter=el('span',{class:'page-count','aria-live':'polite'});
 const prev=icoButton('chevron-right','העמוד הקודם',()=>{if(page>0){page--;update();}});
 const next=icoButton('chevron-left','העמוד הבא',()=>{if(page+1<total){page++;update();}});
 function update(){
  body.replaceChildren(...rows.slice(page*size,(page+1)*size).map(row=>el('tr',{},el('th',{scope:'row',text:row.id}),
   el('td',{text:snapshot.cities[row.city]}),el('td',{text:snapshot.modes[row.mode]}))));
  counter.textContent=`${number(page+1)} מתוך ${number(total)}`;
  prev.disabled=page===0;next.disabled=page+1>=total;wrapper.scrollTop=0;
 }
 update();
 return el('div',{class:'table-area'},wrapper,total>1?el('div',{class:'pager'},prev,counter,next):null);
}

export function transitExplorer({initial,initialView,onSave,onRemove,compact=false}={}){
 let filters=normalizeTransit(initial),view=Object.hasOwn(modes,initialView)?initialView:'map';
 let snapshot,rows=[],map,token=0,timer,active=true;
 const provenance=transitSource();
 const search=el('input',{type:'search',value:filters.q,placeholder:'למשל: אבו גוש',maxlength:180});
 const mode=el('select',{},el('option',{value:'',text:'כל הסוגים'}));mode.disabled=true;
 const caption=el('p',{class:'transit-count','aria-live':'polite'});
 const output=el('div',{class:'output'});
 const tabs=Object.entries(modes).map(([id,text])=>el('button',{type:'button',text,'data-mode':id,onClick:()=>{
  if(view===id)return;
  view=id;
  if(snapshot)refresh();else syncTabs();
 }}));
 const save=onSave?icoButton('bookmark','שמירת תצוגה בלוח',()=>{if(rows.length)onSave('transit',{...filters},view);},{class:'save-view'}):null;
 if(save)save.disabled=true;
 const remove=onRemove?icoButton('trash-2','הסרת תצוגה מהלוח',onRemove):null;
 const surface=el('article',{class:`surface israel-surface transit-surface${compact?' compact':''}`},
  el('div',{class:'card-head'},el('div',{},el(compact?'h3':'h2',{text:source.label}),provenance.element),el('div',{class:'card-actions'},save,remove)),
  el('p',{class:'secondary transit-note',text:'מיקומי תחנות לפי המאגר, בלי קווים, לוחות זמנים או מידע בזמן אמת.'}),
  compact?el('p',{class:'filter-summary',text:[filters.q,filters.mode].filter(Boolean).join(' · ')||'כל התחנות במאגר'}):
   el('div',{class:'israel-filters transit-filters'},field('חיפוש ביישוב',search),field('סוג תחבורה',mode)),
  el('div',{class:'transit-bar'},el('div',{class:'view-modes','aria-label':'סוג תצוגה'},tabs),caption),output);
 const syncTabs=()=>tabs.forEach(tab=>tab.setAttribute('aria-pressed',String(tab.dataset.mode===view)));
 function refresh(){
  clearTimeout(timer);
  if(!compact)filters=normalizeTransit({q:search.value,mode:mode.value});
  const current=++token;
  map?.destroy();map=null;
  syncTabs();
  rows=filterTransit(snapshot,filters);
  caption.textContent=rows.length===1?'רשומה אחת':`${number(rows.length)} רשומות`;
  if(save)save.disabled=!rows.length;
  if(!rows.length){output.replaceChildren(empty('אין תוצאות','נסו חיפוש אחר ביישוב או שנו את סוג התחבורה.'));return;}
  if(view==='table'){output.replaceChildren(transitTable(rows,snapshot));icons();return;}
  const node=el('div',{class:'map transit-map',role:'region','aria-label':'מפת תחנות תחבורה ציבורית'});
  output.replaceChildren(node);
  import('./transit-map.js').then(({createTransitMap})=>{
   if(active&&current===token)map=createTransitMap(node,rows,snapshot);
  }).catch(()=>{if(active&&current===token)output.replaceChildren(empty('המפה לא נטענה','אפשר לעבור לטבלה.'));});
 }
 search.addEventListener('input',()=>{
  if(!snapshot)return;
  clearTimeout(timer);
  if(save)save.disabled=true;
  timer=setTimeout(refresh,190);
 });
 mode.addEventListener('change',refresh);
 async function update(){
  output.replaceChildren(pending());caption.textContent='טוען נתונים';
  try {
   const value=await load();
   if(!active)return;
   snapshot=value;
   provenance.date.textContent=new Intl.DateTimeFormat('he-IL',{dateStyle:'medium',timeZone:'UTC'}).format(new Date(value.sourceVersion.slice(0,10)));
   provenance.date.title=`עותק מקומי · הורדה: ${value.retrievedOn}`;
   mode.append(...transitModes(value).map(text=>el('option',{value:text,text:text==='מפעילי אוטובוסים'?'אוטובוסים':text})));
   if(filters.mode&&!value.modes.includes(filters.mode))mode.append(el('option',{value:filters.mode,text:filters.mode}));
   mode.value=filters.mode;mode.disabled=false;
   refresh();
  }catch(error){
   if(!active)return;
   console.warn('Transit snapshot load:',error);
   caption.textContent='הטעינה נכשלה';
   output.replaceChildren(el('div',{class:'empty'},el('strong',{text:'לא הצלחנו לטעון את הנתונים'}),icoButton('refresh-cw','טעינה מחדש',update)));icons();
  }
 }
 syncTabs();update();
 return {element:surface,destroy(){active=false;clearTimeout(timer);map?.destroy();}};
}

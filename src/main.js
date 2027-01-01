import './style.css';
import {el,icon,icons,icoButton,empty} from './views/dom.js';
import {explorer} from './views/explorer.js';
import {busComparisonConfig,busComparisonSource,busComparisonView} from './views/bus-comparison.js';
import {compareConfig} from './catalog/compare.js';
import {compareSource,compareView} from './views/compare.js';
import {israelExplorer,israelSource} from './views/israel.js';
import {topicNavigation} from './views/topics.js';
import {surveyCatalog} from './catalog/survey.js';
import {surveyExplorer,surveySource} from './views/survey.js';
import {coastCatalog} from './catalog/coast.js';
import {knessetFactionsCatalog} from './catalog/knesset-factions.js';
import {knessetLawsByTermCatalog} from './catalog/knesset-laws-by-knesset.js';
import {railPunctualityCatalog} from './catalog/rail-punctuality.js';
import {imsTemperatureCatalog} from './catalog/ims-temperature.js';
import {indicatorCatalog} from './catalog/indicators.js';
import {israelCatalog} from './catalog/israel.js';
import {transitCatalog} from './catalog/transit.js';
import {transitExplorer,transitSource} from './views/transit.js';
import {catalog,manifest} from './catalog/index.js';
import {version} from '../package.json';
import {addSaved,readSaved,writeSaved} from './dashboard/store.js';
const localCatalog={...israelCatalog,'ims-station-temperature':imsTemperatureCatalog,transit:transitCatalog,'rail-station-punctuality':railPunctualityCatalog,cpi:indicatorCatalog.cpi,'reported-sulfur-oxides':indicatorCatalog['reported-sulfur-oxides'],'aliyah-monthly':indicatorCatalog['aliyah-monthly'],'kinneret-level':indicatorCatalog['kinneret-level'],'dead-sea-level':indicatorCatalog['dead-sea-level'],'jerusalem-rainfall':indicatorCatalog['jerusalem-rainfall'],'planned-bus-trips':indicatorCatalog['planned-bus-trips'],'coastal-lines':coastCatalog,'knesset-plenum':indicatorCatalog['knesset-plenum'],'knesset-laws':indicatorCatalog['knesset-laws'],'knesset-committees':indicatorCatalog['knesset-committees'],'knesset-laws-by-knesset':knessetLawsByTermCatalog,'knesset-factions':knessetFactionsCatalog,'tel-aviv-wind':indicatorCatalog['tel-aviv-wind']};
const surveyLocal=['bus-validations','station-rainfall','road-accidents','customs-release-times','historical-public-libraries','osm-playgrounds','historical-maps','wildlife-observations'];
const addedCatalog={...localCatalog,...indicatorCatalog,...surveyCatalog,'bus-comparison':busComparisonConfig,compare:compareConfig};
const routes={catalog:{label:'קטלוג נתונים',icon:'database'},...Object.fromEntries(Object.entries(addedCatalog).map(([key,config])=>[key,{label:config.short,icon:config.icon}])),places:{label:'יישובים בעולם',icon:'map'},wiki:{label:'צפיות בוויקיפדיה',icon:'chart-no-axes-combined'},board:{label:'הלוח שלי',icon:'layout-dashboard'}};
const app=document.querySelector('#app');
const main=el('main',{id:'main',tabindex:'-1'});
const toasts=el('div',{class:'toast-space',role:'status','aria-live':'polite'});
const sidebar=el('aside',{id:'sidebar',class:'sidebar','aria-label':'ניווט'});
const nav=el('nav',{'aria-label':'תצוגות'});
let active=[],chosen,toastTimer;
let saved=readSaved();
const brand=()=>el('a',{class:'brand',href:'#catalog'},el('span',{class:'brand-mark'},icon('database')),el('span',{text:'משחקי הדאטה'}));
const menu=icoButton('menu','פתיחת תפריט',()=>setMenu(!app.classList.contains('menu-open')),{attrs:{'aria-controls':'sidebar','aria-expanded':'false'}});
const header=el('header',{class:'mobile-bar'},brand(),menu);
const shade=el('button',{class:'shade',type:'button','aria-label':'סגירת תפריט',onClick:()=>setMenu(false)});
const versionLabel=`גרסה ${version}`;
function release(){
 const dialog=el('dialog',{class:'release'},el('div',{class:'card-head'},el('h2',{text:versionLabel}),icoButton('x','סגירה',()=>dialog.close())),el('ul',{},['נוספה סדרה חודשית של מהירות רוח מקסימלית באזור תל אביב, ממודל ERA5 של Copernicus.','נוספה סקירה של מספר הסיעות בכל כהונת כנסת.','נוספה השוואה של מספר החוקים שפורסמו בכל כהונת כנסת.','נוספה סדרה שנתית של ישיבות ועדה שתועדו במאגר הכנסת.','נוספה סדרה שנתית של חוקים שפורסמו בספר החוקים מאז 1949.','נוספו ספירות חודשיות של עמידה בזמנים לפי תחנת רכבת ולפי סיווג משרד התחבורה.','נוספו ממוצעי טמפרטורה שנתיים מ־34 תחנות היסטוריות של השירות המטאורולוגי הישראלי.','נוסף בורר שמציג בנפרד נתוני תאונות לפי רשות מקומית או לפי אזור תנועה.','נוספו סיכומים שנתיים של פליטות תחמוצות גופרית שדווחו למרשם הפליטות.','נוספה רשימה היסטורית של ספריות ציבוריות מנובמבר 2019.','נוספו זמני שחרור מהמכס בשלושה בתי מכס, באותה קטגוריה של יבוא מסחרי.','נוספה סדרה חודשית ארצית של רשומות העלייה שפרסם משרד העלייה והקליטה לשנים 2015–2025.','נוספו נתוני ביקורים חודשיים בארבעה מוסדות וקבוצות מוזיאונים באנגליה.','נוסף מפלס ים המלח, עם גרף וטבלה המשאירים חודשים ללא מדידה חסרים.','נוספו מדידות חודשיות של מפלס הכנרת, עם מספר ימי מדידה וטווח ערכים נמדד.','נוספה השוואת מגמות חודשית של נסיעות אוטובוס שאושרו מול תיקופים ב־20 מפעילים משותפים.','נוספו שמונה מאגרים נוספים לחקירה עצמאית, כולל גשם נמדד, מגוון ביולוגי, אסטרונומיה, בטיחות וארכיונים.','תפריט הצד מקבץ מאגרים לפי נושא. הקטלוג והלוח נשארים גלויים תמיד.','נוספו חמישה מאגרים לחקירה: תמהיל חשמל, אוכלוסיית מדינות, רעידות אדמה, פחמן דו־חמצני ותיקופי אוטובוסים.','נוספה סדרה שנתית של ישיבות מליאה עם שעת סיום מתועדת במאגר הכנסת.','נוספה מפה לימודית של קווי שמירת הסביבה בחוף הים התיכון מתוך נתוני מפ״י.','נוסף מאגר חודשי של נסיעות אוטובוס שאושרו לתכנון, על בסיס נתוני משרד התחבורה.','נוספה סדרת המשקעים החודשיים באזור ירושלים ממודל NASA POWER, עם גרף וטבלה.','נוספו מדד המחירים לצרכן בישראל וסדרת הטמפרטורה העולמית של NASA GISS, עם גרף, טבלה ושמירה בלוח.','נוספה מפת תחנות תחבורה ציבורית עם טבלה תואמת. אפשר לסנן לפי יישוב וסוג תחבורה ולשמור כל תצוגה בלוח. המאגר אינו כולל לוחות זמנים או מידע בזמן אמת.','במאגר השמות אפשר להציג שם אחד, להשוות עד חמישה שמות או לראות את דירוג עשרת השמות הנפוצים לפי שנה וקבוצה.','נוסף קטלוג נתונים עם שמות פרטיים מהלמ״ס ויישובים ומחוזות מהמשרד להגנת הסביבה. אפשר לשמור תצוגות משני המקורות ללוח המקומי.'].map(text=>el('li',{text}))));
 dialog.addEventListener('close',()=>dialog.remove());document.body.append(dialog);icons();dialog.showModal();
}
sidebar.append(brand(),nav,el('button',{class:'version',type:'button',onClick:release,text:versionLabel}));
app.append(sidebar,header,shade,main,toasts);
const updateNavigation=topicNavigation(nav,routes,()=>setMenu(false));
function setMenu(open){app.classList.toggle('menu-open',open);menu.setAttribute('aria-expanded',String(open));menu.setAttribute('aria-label',open?'סגירת תפריט':'פתיחת תפריט');}
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&app.classList.contains('menu-open')){setMenu(false);menu.focus();}});
function toast(text){clearTimeout(toastTimer);toasts.replaceChildren(el('div',{class:'toast',text}));toastTimer=setTimeout(()=>toasts.replaceChildren(),3300);}
function save(kind,filters,view){
 try{
  const result=addSaved(saved,kind,filters,undefined,view);
  if(result.status!=='saved'){toast(result.status==='duplicate'?'התצוגה כבר נמצאת בלוח':'הלוח מלא');return;}
  writeSaved(result.items);saved=result.items;toast('התצוגה נוספה ללוח');
 }catch{toast('לא ניתן לשמור בדפדפן הזה');}
}
function remove(id){try{const list=saved.filter(x=>x.id!==id);writeSaved(list);saved=list;render();toast('התצוגה הוסרה מהלוח');}catch{toast('לא ניתן לעדכן את הלוח');}}
function render(){
 const hash=location.hash.slice(1),cut=hash.indexOf('?'),hashRoute=cut<0?hash:hash.slice(0,cut),hashQuery=cut<0?'':hash.slice(cut+1);
 chosen=Object.hasOwn(routes,hashRoute)?hashRoute:'catalog';
 document.title=`${routes[chosen].label} | משחקי הדאטה`;
 updateNavigation(chosen);
 setMenu(false); active.forEach(v=>v.destroy());active=[];main.replaceChildren();
 const head=el('div',{class:'screen-head'},el('span',{class:'section-label'},icon(chosen==='board'?'layout-dashboard':'compass'),chosen==='board'?'תצוגות שמורות':'מקורות נתונים'),el('h1',{text:routes[chosen].label}));
 main.append(head);
 if(chosen==='catalog'){
  head.append(el('p',{class:'secondary',text:'פתחו מאגר או השוואה. במאגרים אפשר גם לשמור תצוגות ללוח.'}));
  main.append(catalogSection('השוואות',['bus-comparison','compare']),catalogSection('מקורות ישראליים',[...Object.keys(localCatalog),...surveyLocal]),catalogSection('מקורות נוספים',['places','wiki','global-temperature',...Object.keys(surveyCatalog).filter(id=>!surveyLocal.includes(id))]));
 }else if(chosen==='board'){
  head.append(el('p',{class:'secondary',text:'התצוגות נשמרות רק בדפדפן הזה. כל תצוגה משתמשת במקור שלה.'}));
  if(!saved.length)main.append(el('article',{class:'surface'},empty('אין עדיין תצוגות שמורות','פתח מקור נתונים ושמור תצוגה מהכפתור עם סימן הסימנייה.')));
  else {const board=el('div',{class:'board'});for(const item of saved){const v=openExplorer(item.kind,{initial:item.filters,initialView:item.view,compact:true,onRemove:()=>remove(item.id)});active.push(v);board.append(v.element);}main.append(board);}
 }else if(chosen==='compare'){
  head.querySelector('h1').textContent=compareConfig.label;
  head.append(el('p',{class:'secondary',text:'שני מקורות מהאתר על גרף אחד. כל מקור מתחיל ב־100 בתקופה המשותפת הראשונה.'}));
  const v=compareView({query:hashQuery});active.push(v);main.append(v.element);
 }else if(chosen==='bus-comparison'){
  head.querySelector('h1').textContent=busComparisonConfig.label;
  head.append(el('p',{class:'secondary',text:'אותם 20 מפעילי אוטובוס בשני המאגרים, מינואר 2023 עד דצמבר 2025. כל קו מתחיל ב־100 בינואר 2023.'}));
  const v=busComparisonView();active.push(v);main.append(v.element);
 }else {const v=openExplorer(chosen,{onSave:save});active.push(v);main.append(v.element);}
 icons();
}
function openExplorer(id,options){if(Object.hasOwn(surveyCatalog,id))return surveyExplorer(id,options);if(id==='transit')return transitExplorer(options);return Object.hasOwn(addedCatalog,id)?israelExplorer(id,options):explorer(id,options);}
function catalogSection(label,ids){
 const cards=ids.map(id=>{
  const added=addedCatalog[id],config=added||catalog[id];
  const period=added?.period||(id==='places'?`גרסה ${manifest.natural.version}`:`עד ${manifest.wiki.latestCommon}`);
  const summary=added?.summary||(id==='places'?'מצאו יישובים בעולם במפה או בטבלה.':'השוו צפיות יומיות בערכים בוויקיפדיה בעברית.');
  const source=id==='compare'?compareSource():id==='bus-comparison'?busComparisonSource():id==='transit'?transitSource().element:Object.hasOwn(surveyCatalog,id)?surveySource(id):added?israelSource(id):el('div',{class:'source-meta'},el('a',{href:config.href,target:'_blank',rel:'noreferrer',text:config.source}),'·',el('bdi',{text:period}));
  return el('article',{class:'surface catalog-card'},el('div',{class:'catalog-top'},el('span',{class:'catalog-icon'},icon(routes[id].icon)),el('h3',{text:config.label})),el('p',{class:'catalog-summary',text:summary}),source,el('a',{class:'catalog-open',href:'#'+id,'aria-label':'פתיחת '+config.label},(id==='bus-comparison'||id==='compare')?'פתיחת ההשוואה':'פתיחת המאגר',icon('chevron-left')));
 });
 return el('section',{class:'catalog-section'},el('h2',{text:label}),el('div',{class:'catalog-grid'},cards));
}
window.addEventListener('hashchange',()=>{render();window.scrollTo(0,0);});render();

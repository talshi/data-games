import './style.css';
import {el,icon,icons,icoButton,empty} from './views/dom.js';
import {explorer} from './views/explorer.js';
import {addSaved,readSaved,writeSaved} from './dashboard/store.js';
const routes={places:{label:'יישובים בעולם',icon:'map'},wiki:{label:'צפיות בוויקיפדיה',icon:'chart-no-axes-combined'},board:{label:'הלוח שלי',icon:'layout-dashboard'}};
const app=document.querySelector('#app');
const main=el('main',{id:'main',tabindex:'-1'});
const toasts=el('div',{class:'toast-space',role:'status','aria-live':'polite'});
const sidebar=el('aside',{id:'sidebar',class:'sidebar','aria-label':'ניווט'});
const nav=el('nav',{'aria-label':'תצוגות'});
let active=[],chosen,toastTimer;
let saved=readSaved();
const brand=()=>el('a',{class:'brand',href:'#places'},el('span',{class:'brand-mark'},icon('database')),el('span',{text:'משחקי הדאטה'}));
const menu=icoButton('menu','פתיחת תפריט',()=>setMenu(!app.classList.contains('menu-open')),{attrs:{'aria-controls':'sidebar','aria-expanded':'false'}});
const header=el('header',{class:'mobile-bar'},brand(),menu);
const shade=el('button',{class:'shade',type:'button','aria-label':'סגירת תפריט',onClick:()=>setMenu(false)});
const versionLabel='גרסה 0.1.3';
function release(){
 const dialog=el('dialog',{class:'release'},el('div',{class:'card-head'},el('h2',{text:versionLabel}),icoButton('x','סגירה',()=>dialog.close())),el('ul',{},['נוספו קובצי נתונים למשחקי גאוגרפיה: יישובים ובירות עם שמות בעברית, וצורות של מדינות.'].map(text=>el('li',{text}))));
 dialog.addEventListener('close',()=>dialog.remove());document.body.append(dialog);icons();dialog.showModal();
}
sidebar.append(brand(),nav,el('button',{class:'version',type:'button',onClick:release,text:versionLabel}));
app.append(sidebar,header,shade,main,toasts);
function setMenu(open){app.classList.toggle('menu-open',open);menu.setAttribute('aria-expanded',String(open));menu.setAttribute('aria-label',open?'סגירת תפריט':'פתיחת תפריט');}
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&app.classList.contains('menu-open')){setMenu(false);menu.focus();}});
function toast(text){clearTimeout(toastTimer);toasts.replaceChildren(el('div',{class:'toast',text}));toastTimer=setTimeout(()=>toasts.replaceChildren(),3300);}
function save(kind,filters){
 try{
  const result=addSaved(saved,kind,filters);
  if(result.status!=='saved'){toast(result.status==='duplicate'?'התצוגה כבר נמצאת בלוח':'הלוח מלא');return;}
  writeSaved(result.items);saved=result.items;toast('התצוגה נוספה ללוח');
 }catch{toast('לא ניתן לשמור בדפדפן הזה');}
}
function remove(id){try{const list=saved.filter(x=>x.id!==id);writeSaved(list);saved=list;render();toast('התצוגה הוסרה מהלוח');}catch{toast('לא ניתן לעדכן את הלוח');}}
function render(){
 chosen=Object.hasOwn(routes,location.hash.slice(1))?location.hash.slice(1):'places';
 document.title=`${routes[chosen].label} | משחקי הדאטה`;
 nav.replaceChildren(...Object.entries(routes).map(([id,item])=>el('a',{class:'nav-item',href:'#'+id,'aria-current':chosen===id?'page':null,onClick:()=>setMenu(false)},icon(item.icon),el('span',{text:item.label}))));
 setMenu(false); active.forEach(v=>v.destroy());active=[];main.replaceChildren();
 const head=el('div',{class:'screen-head'},el('span',{class:'section-label'},icon(chosen==='board'?'layout-dashboard':'compass'),chosen==='board'?'תצוגות שמורות':'מקורות נתונים'),el('h1',{text:routes[chosen].label}));
 main.append(head);
 if(chosen==='board'){
  head.append(el('p',{class:'secondary',text:'התצוגות נשמרות רק בדפדפן הזה. כל תצוגה משתמשת במקור שלה.'}));
  if(!saved.length)main.append(el('article',{class:'surface'},empty('אין עדיין תצוגות שמורות','פתח מקור נתונים ושמור תצוגה מהכפתור עם סימן הסימנייה.')));
  else {const board=el('div',{class:'board'});for(const item of saved){const v=explorer(item.kind,{initial:item.filters,compact:true,onRemove:()=>remove(item.id)});active.push(v);board.append(v.element);}main.append(board);}
 }else {const v=explorer(chosen,{onSave:save});active.push(v);main.append(v.element);}
 icons();
}
window.addEventListener('hashchange',()=>{render();window.scrollTo(0,0);});render();

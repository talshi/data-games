import {topics} from '../catalog/topics.js';
import {el,icon,icons,number} from './dom.js';
export function topicNavigation(nav,routes,closeMenu){
 const mobile=matchMedia('(max-width:680px)');
 const desktopOpen=new Set();let mobileOpen=null,chosen;
 const groups=topics.map(t=>({...t,ids:t.ids.filter(id=>Object.hasOwn(routes,id))}));
 const state=new Map();
 function link(id){const r=routes[id];return el('a',{class:'nav-item',href:'#'+id,onClick:closeMenu},icon(r.icon),el('span',{text:r.label}));}
 const pinned=el('div',{class:'nav-fixed'},['catalog','board'].map(link));
 const list=el('div',{class:'nav-topics'},groups.map(t=>{
  const panel=el('div',{class:'nav-topic-items',id:`nav-topic-${t.id}`},t.ids.map(link));
  const button=el('button',{type:'button',class:'nav-topic-toggle','aria-controls':panel.id,onClick:()=>{
   if(mobile.matches)mobileOpen=mobileOpen===t.id?null:t.id;
   else if(desktopOpen.has(t.id))desktopOpen.delete(t.id);else desktopOpen.add(t.id);
   sync();
  }},el('span',{class:'nav-topic-label',text:t.label}),el('span',{class:'nav-topic-count',text:number(t.ids.length)}),icon('chevron-left'));
  const item=el('section',{class:'nav-topic'},button,panel);state.set(t.id,{button,panel,item});return item;
 }));
 nav.replaceChildren(pinned,list);
 function sync(){
  for(const t of groups){
   const {button,panel,item}=state.get(t.id),open=mobile.matches?mobileOpen===t.id:desktopOpen.has(t.id);
   button.setAttribute('aria-expanded',String(open));panel.hidden=!open;
   item.classList.toggle('has-active-route',t.ids.includes(chosen));
  }
  for(const a of nav.querySelectorAll('a')){
   if(a.getAttribute('href')==='#'+chosen){
    a.setAttribute('aria-current','page');
    const panel=a.closest('.nav-topic-items');
    if(mobile.matches&&panel&&!panel.hidden&&panel.clientHeight){
     const offset=a.getBoundingClientRect().top-panel.getBoundingClientRect().top;
     if(offset<0||offset+a.offsetHeight>panel.clientHeight)panel.scrollTop+=offset;
    }
   }else a.removeAttribute('aria-current');
  }
 }
 mobile.addEventListener('change',sync);
 icons();
 return (next)=>{
  if(next!==chosen){
   chosen=next;
   const heading=groups.find(t=>t.ids.includes(next));
   if(heading){mobileOpen=heading.id;desktopOpen.add(heading.id);}
   sync();
  }
 };
}

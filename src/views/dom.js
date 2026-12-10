import {createIcons, Database, Map, ChartNoAxesCombined, LayoutDashboard, Menu, Bookmark, CircleHelp, Table2, X, ExternalLink, Search, ChevronLeft, ChevronRight, RefreshCw, Trash2, MapPin, Info, PanelRightClose, Compass, ArrowUpRight} from 'lucide';
export function icons(){createIcons({icons:{Database,Map,ChartNoAxesCombined,LayoutDashboard,Menu,Bookmark,CircleHelp,Table2,X,ExternalLink,Search,ChevronLeft,ChevronRight,RefreshCw,Trash2,MapPin,Info,PanelRightClose,Compass,ArrowUpRight}});}
export function el(tag,attrs={},...children){
  const node=document.createElement(tag);
  for(const [k,v] of Object.entries(attrs)) if(v!==null && v!==undefined) {
    if(k.startsWith('on') && typeof v==='function')node.addEventListener(k.slice(2).toLowerCase(),v);
    else if(k==='text')node.textContent=v;
    else node.setAttribute(k,v);
  }
  for(const child of children.flat(Infinity)) if(child!==undefined && child!==null)node.append(child);
  return node;
}
export const icon=(name)=>el('i',{'data-lucide':name,'aria-hidden':'true'});
export const icoButton=(name,label,cb,opts={})=>el('button',{type:'button',class:'icon-btn '+(opts.class||''),title:label,'aria-label':label,onClick:cb,...(opts.attrs||{})},icon(name));
export const number=(v)=>new Intl.NumberFormat('he-IL').format(v);
export const dateText=(day)=>day.split('-').reverse().join('/').replace(/\/(\d{2})(\d{2})$/,'/$2');
export function empty(title,body) {return el('div',{class:'empty'},el('strong',{text:title}),el('p',{text:body}));}
export function pending(){return el('div',{class:'skeleton',role:'status'},el('span',{class:'sr',text:'טוען נתונים'}));}

import './bus-comparison.css';
import snapshot from '../../data/derived/bus-comparison.json';
import {el} from './dom.js';
export const busComparisonConfig={
 label:'נסיעות אוטובוס שאושרו מול תיקופים',short:'תכנון אוטובוסים מול תיקופים',icon:'chart-no-axes-combined',
 source:'משרד התחבורה',period:'2023-01 עד 2025-12',
 summary:'השוו בין שתי המגמות על ציר אחד, באותם 20 מפעילי אוטובוס.'
};
const sources=[['תכנון וביצוע אוטובוסים','https://data.gov.il/api/3/action/package_show?id=e4a5e2d7-6668-42d0-b6c8-4a64f246242a'],['תיקופי מסלקה בתחבורה ציבורית','https://data.gov.il/api/3/action/package_show?id=ab746a13-c7e9-442d-a524-e4ffd1a041b0']];
const sourceLink=([text,href])=>el('a',{text,href,target:'_blank',rel:'noreferrer'});
export function busComparisonSource(){return el('div',{class:'source-meta'},'משרד התחבורה · ',el('bdi',{text:busComparisonConfig.period}));}
const legend=(type,text)=>el('li',{},el('span',{class:'bus-comp-key '+type,'aria-hidden':'true'}),text);
const metric=(type,text)=>el('div',{class:'bus-comp-metric'},el('strong',{text}),el('div',{class:'bus-comp-measure','data-value':type},el('bdi')),el('div',{class:'bus-comp-sub','data-index':type}));
export function busComparisonView(){
 const data=snapshot.rows;
 const plot=document.createElementNS('http://www.w3.org/2000/svg','svg');
 plot.setAttribute('role','img');plot.setAttribute('aria-label','שני קווים על ציר מדד אחד. קו התיקופים נקטע בדצמבר 2023, שבו נתוני התיקופים חלקיים.');
 const panel=el('section',{class:'surface bus-comparison','aria-labelledby':'bus-comparison-heading'},
  el('div',{class:'bus-comp-charthead'},el('h2',{id:'bus-comparison-heading',text:'מדד חודשי · ינואר 2023 = 100'}),el('ul',{class:'bus-comp-legend'},legend('','נסיעות שאושרו'),legend('bus-comp-valid','תיקופים שנרשמו'))),
  el('div',{class:'bus-comp-chart'},plot),
  el('p',{class:'bus-comp-plot-note'},el('span',{class:'bus-comp-symbol','aria-hidden':'true',text:'ⓘ'}),el('span',{},el('strong',{text:'דצמבר 2023: '}),'נתוני התיקופים במאגר חסרים בחלק מהחודש. נקודת התיקופים לא מוצגת.')),
  el('div',{class:'bus-comp-readout'},el('div',{class:'bus-comp-pick'},el('label',{for:'bus-comparison-month',text:'חודש להשוואה'}),el('select',{id:'bus-comparison-month'})),metric('plan','נסיעות שאושרו'),metric('validation','תיקופים שנרשמו')),
  el('div',{class:'bus-comp-foot'},el('p',{text:'ההשוואה כוללת את אותם 20 המפעילים לאורך כל התקופה. שבעת המפעילים הנפרדים במזרח ירושלים אינם בקבוצה הזו; היא אינה מייצגת את כלל השירות בארץ.'}),
   el('p',{text:'נסיעות שאושרו אינן נסיעות שבוצעו בפועל. תיקוף אינו נוסע ייחודי; הגרף לא מודד תפוסה או יחס בין המדדים.'}),
   el('p',{},'מקור: משרד התחבורה, ',sourceLink(sources[0]),' ו',sourceLink(sources[1]),'.')));
 const months=new Intl.DateTimeFormat('he-IL',{year:'numeric',month:'long',timeZone:'UTC'});const n=new Intl.NumberFormat('he-IL');const f=new Intl.NumberFormat('he-IL',{minimumFractionDigits:1,maximumFractionDigits:1});
 const missing=data.findIndex(r=>r.v===null);
 const names=data.map(r=>months.format(new Date(r.date+'-01T00:00:00Z')));
 const sel=panel.querySelector('#bus-comparison-month');const svg=panel.querySelector('svg');const ns='http://www.w3.org/2000/svg';const base=data[0];let selected=data.length-1;let layout=null;let selection=null;
 for(const [i,d] of names.entries())sel.append(new Option(d,String(i)));
 const plan='#08786d', valid='#7547af';function element(type,attrs,text){const e=document.createElementNS(ns,type);for(const [k,v] of Object.entries(attrs))e.setAttribute(k,v);if(text!==undefined)e.textContent=text;return e;}
 const index=(r,k)=>r[k]===null?null:100*r[k]/base[k];
 function show(i){selected=Math.max(0,Math.min(data.length-1,i));sel.value=String(selected);const d=data[selected];for(const [k,prefix] of [['p','plan'],['v','validation']]){let box=panel.querySelector('[data-value='+prefix+']');let line=panel.querySelector('[data-index='+prefix+']');const v=index(d,k);box.classList.toggle('bus-comp-unavailable',v===null);box.firstChild.textContent=v===null?'נתונים חסרים':n.format(d[k]);line.replaceChildren();if(v!==null){const amount=document.createElement('bdi');amount.textContent=f.format(v);const delta=document.createElement('bdi');delta.dir='ltr';delta.textContent=(v>100?'+':'')+f.format(v-100)+'%';line.append('מדד ',amount,' · ',delta,' מהבסיס');}} updateSelection();}
 function updateSelection(){if(!layout||!selection)return;const {x,y,top,bottom}=layout;const xx=x(selected);const g=selection;g.replaceChildren(element('line',{x1:xx,x2:xx,y1:top,y2:bottom,stroke:'#50736c','stroke-width':1,'stroke-opacity':.7,'stroke-dasharray':'3 4'}));const d=data[selected];for(const [k,color] of [['p',plan],['v',valid]]){let v=index(d,k);if(v!==null)g.append(element('circle',{cx:xx,cy:y(v),r:4.7,fill:color,stroke:'#fff','stroke-width':1.6}));}}
 function render(){const w=svg.clientWidth,h=svg.clientHeight;if(!w||!h)return;svg.setAttribute('viewBox',`0 0 ${w} ${h}`);const left=w<430?32:41,right=w-18,top=14,bottom=h-32,step=(right-left)/(data.length-1),x=i=>left+i*step,y=v=>bottom-(v-40)*(bottom-top)/100;layout={x,y,left,step,top,bottom};svg.replaceChildren();const group=element('g',{'aria-hidden':'true'});svg.append(group);group.append(element('rect',{class:'bus-comp-plot-missing',x:x(missing)-step*.48,y:top,width:step*.96,height:bottom-top,rx:2}));for(const v of [40,60,80,100,120,140]){group.append(element('line',{x1:left,x2:right,y1:y(v),y2:y(v),stroke:v===100?'#b5cfc2':'#e0ebe6','stroke-width':v===100?1.4:1}));group.append(element('text',{x:left-7,y:y(v)+4,'text-anchor':'end',direction:'ltr'},String(v)));}for(const i of (w<460?[0,12,24,35]:[0,6,12,18,24,30,35])){const d=data[i].date;group.append(element('text',{x:x(i),y:bottom+20,'text-anchor':i===35?'end':'middle',direction:'ltr'},d.slice(5)+'/'+d.slice(2,4)));}
 for(const [k,color,dash] of [['p',plan,''],['v',valid,'6 4']]){let path='',last=false;for(const [i,r] of data.entries()){let v=index(r,k);if(v!==null){path+=`${last?'L':'M'}${x(i).toFixed(2)} ${y(v).toFixed(2)} `;last=true}else{last=false}}
 const line=element('path',{class:k==='p'?'planning-series':'validation-series',d:path,fill:'none',stroke:color,'stroke-width':w<450?2.25:2.7,'stroke-linejoin':'round','stroke-linecap':'round'});if(dash)line.setAttribute('stroke-dasharray',dash);group.append(line);}
 selection=element('g',{});group.append(selection);updateSelection();}
 function choose(e){if(!layout)return;const box=svg.getBoundingClientRect();const xx=e.clientX-box.left;if(xx>=layout.left-6&&xx<=layout.x(data.length-1)+6)show(Math.round((xx-layout.left)/layout.step));}
 svg.addEventListener('pointermove',e=>{if(e.pointerType==='mouse')choose(e)});svg.addEventListener('pointerup',choose);sel.addEventListener('input',()=>show(Number(sel.value)));const resize=new ResizeObserver(render);resize.observe(svg);show(selected);
 return {element:panel,destroy:()=>resize.disconnect()};
}

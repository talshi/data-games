import {Chart, LineController, LineElement, PointElement, LinearScale, CategoryScale, Legend, Tooltip} from 'chart.js';
import {articles} from '../catalog/index.js';
import {dateText,number} from './dom.js';
Chart.register(LineController,LineElement,PointElement,LinearScale,CategoryScale,Legend,Tooltip);
const COLORS=['#08786d','#7547af','#b34d24'];
const title=(id)=>articles.find(a=>a.id===id)?.title||id;
export function createChart(canvas,rows,filters){
  const days=[...new Set(rows.map(r=>r.day))];
  const lookup=new Map(rows.map(r=>[`${r.article_id}/${r.day}`,r.views]));
  const datasets=filters.ids.map((id,i)=>({label:title(id),data:days.map(d=>lookup.get(`${id}/${d}`)??null),borderColor:COLORS[i],backgroundColor:COLORS[i],borderDash:[[],[6,4],[2,4]][i],spanGaps:false,tension:.12,pointRadius:days.length<10?3:0,pointHoverRadius:4,pointHitRadius:11,borderWidth:2}));
  return new Chart(canvas,{type:'line',data:{labels:days.map(dateText),datasets},options:{responsive:true,maintainAspectRatio:false,animation:false,interaction:{mode:'index',intersect:false},plugins:{legend:{position:'bottom',rtl:true,labels:{usePointStyle:true,boxWidth:9,padding:16}},tooltip:{rtl:true,callbacks:{label:c=>`${c.dataset.label}: ${number(c.parsed.y)}`}}},scales:{x:{ticks:{maxTicksLimit:6,maxRotation:0},grid:{display:false}},y:{beginAtZero:true,ticks:{precision:0,maxTicksLimit:6},grid:{color:'#e4edea'}}}}});
}

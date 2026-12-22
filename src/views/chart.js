import {Chart, BarController, BarElement, LineController, LineElement, PointElement, LinearScale, CategoryScale, Legend, Tooltip} from 'chart.js';
import {articles} from '../catalog/index.js';
import {dateText,number} from './dom.js';
Chart.register(BarController,BarElement,LineController,LineElement,PointElement,LinearScale,CategoryScale,Legend,Tooltip);
const COLORS=['#08786d','#7547af','#b34d24','#1f64aa','#a22760'];
const DASHES=[[],[6,4],[2,4],[9,4,2,4],[8,5]];
const title=(id)=>articles.find(a=>a.id===id)?.title||id;
export function createSeriesChart(canvas,labels,series,{pointsForIsolated=false,yLabel,formatValue=number,tickPrecision=0,xTickPadding=3,bars=false,beginAtZero=true,tooltipDetails}={}){
 const datasets=series.map((s,i)=>({...s,borderColor:COLORS[i],backgroundColor:COLORS[i],borderDash:DASHES[i],spanGaps:false,tension:0,
  pointRadius:context=>labels.length<10?3:pointsForIsolated&&context.raw!=null&&s.data[context.dataIndex-1]==null&&s.data[context.dataIndex+1]==null?2:0,
  pointHoverRadius:4,pointHitRadius:11,borderWidth:2}));
 return new Chart(canvas,{type:bars?'bar':'line',data:{labels,datasets},options:{responsive:true,maintainAspectRatio:false,animation:false,interaction:{mode:'index',intersect:false},plugins:{legend:{position:'bottom',rtl:true,labels:{usePointStyle:true,boxWidth:9,padding:16}},tooltip:{rtl:true,callbacks:{label:c=>`${c.dataset.label}: ${formatValue(c.parsed.y)}`,...(tooltipDetails?{afterLabel:c=>tooltipDetails(c.dataIndex)}:{})}}},scales:{x:{ticks:{maxTicksLimit:6,maxRotation:0,autoSkipPadding:xTickPadding},grid:{display:false}},y:{beginAtZero,title:{display:Boolean(yLabel),text:yLabel},ticks:{precision:tickPrecision,maxTicksLimit:6},grid:{color:'#e4edea'}}}}});
}
export function createChart(canvas,rows,filters){
 const days=[...new Set(rows.map(r=>r.day))];
 const lookup=new Map(rows.map(r=>[`${r.article_id}/${r.day}`,r.views]));
 return createSeriesChart(canvas,days.map(dateText),filters.ids.map(id=>({label:title(id),data:days.map(d=>lookup.get(`${id}/${d}`)??null)})));
}

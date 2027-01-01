export const compareRanges={all:'כל התקופה המשותפת','5':'5 השנים האחרונות','10':'10 השנים האחרונות'};
const shape={month:/^\d{4}-(0[1-9]|1[0-2])$/,year:/^\d{4}$/};
export function normalizeCompare(raw,series){
 const options=series.filter(item=>item.period==='month');
 const pick=(value,fallback)=>series.some(item=>item.id===value)?value:fallback;
 const a=pick(raw?.a,pick('jerusalem-rainfall',options[0]?.id||series[0]?.id));
 const kind=series.find(item=>item.id===a).period;
 const b=pick(raw?.b,(options.find(item=>item.id!==a)||series.find(item=>item.id!==a&&item.period===kind)).id);
 const bItem=series.find(item=>item.id===b);
 return {a,b: bItem.period===kind?b:series.find(item=>item.period===kind&&item.id!==a).id,
   range:Object.hasOwn(compareRanges,raw?.range)?String(raw.range):'10'};
}
export function seriesValues(snapshot,item){
 const rows=snapshot?.rows;
 if(snapshot?.schema!==1||!Array.isArray(rows)||!rows.length)throw Error('Invalid compare snapshot');
 const values=new Map();
 let previous='';
 for(const row of rows){
  if(!Array.isArray(row)||row.length<2)throw Error('Invalid compare row');
  const [period,value]=row;
  if(!shape[item.period].test(period)||period<=previous||!Number.isFinite(value)||value<0)
   throw Error('Invalid compare observation');
  previous=period;
  values.set(period,value);
 }
 return values;
}
export function compareSeriesValues(snapshotA,itemA,snapshotB,itemB,filters){
 if(itemA.period!==itemB.period||itemA.id===itemB.id)throw Error('Incompatible compare pair');
 const a=seriesValues(snapshotA,itemA),b=seriesValues(snapshotB,itemB);
 let periods=[...a.keys()].filter(period=>b.has(period)).sort();
 if(periods.length<3)throw Error('Too few shared periods');
 if(filters.range!=='all'){
  const lastYear=Number(periods.at(-1).slice(0,4));
  const lower=lastYear-Number(filters.range)+1;
  periods=periods.filter(period=>Number(period.slice(0,4))>=lower);
 }
 if(periods.length<3)throw Error('Too few shared periods in range');
 const base=periods[0],baseA=a.get(base),baseB=b.get(base);
 if(!(baseA>0)||!(baseB>0))throw Error('The shared base period has no positive value');
 const indexA=value=>Math.round(value/baseA*1000)/10;
 const indexB=value=>Math.round(value/baseB*1000)/10;
 return {periods,base,baseA,baseB,rows:periods.map(period=>[period,a.get(period),indexA(a.get(period)),
   b.get(period),indexB(b.get(period))])};
}

export function compareCorrelation(rows){
 const xs=rows.map(row=>row[2]),ys=rows.map(row=>row[4]);
 const count=xs.length;
 if(count<3)return null;
 const meanX=xs.reduce((sum,value)=>sum+value,0)/count,meanY=ys.reduce((sum,value)=>sum+value,0)/count;
 let sxy=0,sxx=0,syy=0;
 for(let i=0;i<count;i++){const dx=xs[i]-meanX,dy=ys[i]-meanY;sxy+=dx*dy;sxx+=dx*dx;syy+=dy*dy;}
 if(!(sxx>0)||!(syy>0))return null;
 return Math.round(sxy/Math.sqrt(sxx*syy)*100)/100;
}

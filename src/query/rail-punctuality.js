export const railStatuses=['בזמן','איחור','הקדמה ביציאה'];
export const railRanges={latest:'12 חודשים',recent:'2023–2026',historical:'2015–2019'};
const periods={latest:['2025-12','2026-11'],recent:['2023-01','2026-11'],historical:['2015-01','2019-12']};
const dateCode=/^20\d{2}-(?:0[1-9]|1[0-2])$/;
export const normalizeRailPunctuality=(raw,names)=>({
 station:names.includes(raw?.station)?raw.station:'השלום',
 range:Object.hasOwn(railRanges,raw?.range)?raw.range:'latest'
});
const monthIndex=period=>Number(period.slice(0,4))*12+Number(period.slice(5,7))-1;
const monthLabel=i=>`${Math.floor(i/12)}-${String(i%12+1).padStart(2,'0')}`;
export function railRows(snapshot,filters){
 if(snapshot?.schema!==1||snapshot.first!=='2015-01'||snapshot.last!=='2026-11'||
   JSON.stringify(snapshot.statuses)!==JSON.stringify(railStatuses)||!Object.hasOwn(snapshot.stations||{},filters.station)||
   !Object.hasOwn(periods,filters.range))throw Error('Invalid rail snapshot');
 const rows=snapshot.stations[filters.station];
 if(!Array.isArray(rows)||!rows.length)throw Error('Invalid rail station series');
 const dates=new Map();let previous='';
 for(const row of rows){
  if(!Array.isArray(row)||row.length!==4)throw Error('Invalid rail station row');
  const [p,...counts]=row;
  if(!dateCode.test(p)||p<snapshot.first||p>snapshot.last||p<=previous||(p>='2020-01'&&p<'2023-01')||
    (p>='2023-01'&&counts[2]!==null)||counts.every(v=>v===null)||
    counts.some(v=>v!==null&&(!Number.isSafeInteger(v)||v<0)))throw Error('Invalid rail date or count');
  previous=p;dates.set(p,row);
 }
 const [first,last]=periods[filters.range],ret=[];
 for(let i=monthIndex(first);i<=monthIndex(last);i++){
  const m=monthLabel(i);ret.push(dates.get(m)??[m,null,null,null]);
 }
 return ret;
}

export const imsRanges={all:'כל התקופה',10:'10 שנים',20:'20 שנה'};
export const imsFirst=1950, imsLast=2017;
export const imsHigh='ממוצע הטמפרטורות המרביות', imsLow='ממוצע הטמפרטורות המזעריות';
export const normalizeImsTemperature=(raw,stations)=>({
 station:Object.hasOwn(stations,raw?.station)?raw.station:'JERUSALEM_CENTRE',
 range:Object.hasOwn(imsRanges,raw?.range)?String(raw.range):'all'
});
const daysInYear=y=>365+Number(y%4===0&&(y%100!==0||y%400===0));
export function imsRows(snapshot,filters,stations){
 const rows=snapshot?.stations?.[filters.station];
 if(snapshot?.schema!==1||snapshot.first!==imsFirst||snapshot.last!==imsLast||!Object.hasOwn(stations,filters.station)||
   !Array.isArray(rows)||rows.length!==imsLast-imsFirst+1)throw Error('Invalid IMS snapshot');
 for(const [i,row] of rows.entries()){
  const year=imsFirst+i, expected=daysInYear(year);
  if(!Array.isArray(row)||row.length!==4)throw Error('Invalid IMS annual row');
  const [label,high,low,days]=row;
  if(label!==String(year)||!Number.isInteger(days)||days<0||days>expected||
    (days===expected?!Number.isFinite(high)||!Number.isFinite(low)||low< -20||high>60||low>high:high!==null||low!==null))
   throw Error('Invalid IMS annual coverage');
 }
 const first=rows.findIndex(row=>row[1]!==null);
 if(first===-1)throw Error('IMS station has no complete years');
 return rows.slice(Math.max(first,filters.range==='all'?0:rows.length-Number(filters.range)));
}

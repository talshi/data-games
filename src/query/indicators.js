export const rangeOptions={
 '5':'5 השנים הקלנדריות האחרונות',
 '10':'10 השנים הקלנדריות האחרונות',
 all:'כל התקופה'
};
export function normalizeIndicator(raw,config){
 return {
  metric:config.metrics.some(m=>m.id===raw?.metric)?raw.metric:config.metrics[0].id,
  range:Object.hasOwn(rangeOptions,raw?.range)?raw.range:config.defaultRange
 };
}
export function indicatorRows(snapshot,filters,config){
 const lastYear=Number(config.last.slice(0,4));
 const lower=filters.range==='all'?config.firstYear:Math.max(config.firstYear,lastYear-Number(filters.range)+1);
 const index=config.metrics.findIndex(m=>m.id===filters.metric)+1;
 const format=config.periodLabel==='חודש'?/^\d{4}-(0[1-9]|1[0-2])$/:/^\d{4}$/;
 const records=snapshot.rows;
 if(snapshot.schema!==1||snapshot.last!==config.last||!Array.isArray(records)||records.at(-1)?.[0]!==config.last||records[0]?.[0]?.slice(0,4)!==String(config.firstYear))throw Error('Invalid indicator snapshot');
 let previous='';
 const filtered=[];
 for(const row of records){
  const period=row?.[0];
  if(!Array.isArray(row)||row.length!==config.metrics.length+(config.measurementDays?2:1)||!format.test(period)||period<=previous)throw Error('Invalid indicator observation');
  if(config.measurementDays){
   const [,avg,min,max,days]=row;
   if(!Number.isInteger(days)||days<0||days>31||(days===0?[avg,min,max].some(v=>v!==null):[avg,min,max].some(v=>!Number.isFinite(v))||min>avg||avg>max))throw Error('Invalid measurement summary');
  }else if(row.slice(1).some(v=>!Number.isFinite(v)))throw Error('Invalid indicator observation');
  previous=period;
  if(Number(period.slice(0,4))>=lower)filtered.push(config.measurementDays?[period,row[index],row.at(-1)]:[period,row[index]]);
 }
 return filtered;
}

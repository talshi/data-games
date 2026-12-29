export const knessetTermLabel=number=>`הכנסת ה-${number}`;
export function knessetLawsRows(snapshot){
 if(snapshot?.schema!==1||!Array.isArray(snapshot.rows)||snapshot.rows.length!==snapshot.last-snapshot.first+1)
  throw Error('Invalid Knesset term snapshot');
 let sum=0;
 for(const [i,row] of snapshot.rows.entries()){
  if(!Array.isArray(row)||row.length!==2)throw Error('Invalid Knesset term row');
  const [term,count]=row;
  if(term!==snapshot.first+i||!Number.isInteger(count)||count<0||count>1200)
   throw Error('Invalid Knesset term row');
  sum+=count;
 }
 if(sum!==snapshot.total)throw Error('Knesset term counts do not reconcile');
 if(snapshot.currentTerm!==snapshot.last+1)throw Error('Invalid current Knesset term');
 return snapshot.rows;
}

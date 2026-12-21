export const coastLayers={
 reference:{label:'קו ייחוס חופי',detail:'קו המבוסס על גובה 0.75 מטר מעל מפלס הייחוס, לא מרחק מהחוף.',count:7,color:'#244551',dash:null},
 '100m':{label:'קו 100 מטר',detail:'קו במרחק 100 מטר לתוך היבשה, כפי שמופיע בקובץ של מפ״י.',count:1,color:'#1762a1',dash:'2 5'},
 '300m':{label:'קו 300 מטר',detail:'קו במרחק 300 מטר לתוך היבשה, כפי שמופיע בקובץ של מפ״י.',count:3,color:'#ab4c18',dash:'8 5'}
};
export const coastRegions={'tel-aviv':'חוף תל אביב-יפו',overview:'החוף במבט רחב'};
export const coastLayerOptions={all:'כל הקווים',...Object.fromEntries(Object.entries(coastLayers).map(([k,v])=>[k,v.label]))};
export function normalizeCoast(raw){
 return {layer:Object.hasOwn(coastLayerOptions,raw?.layer)?raw.layer:'all',region:Object.hasOwn(coastRegions,raw?.region)?raw.region:'tel-aviv'};
}
export function validateCoast(snapshot){
 if(snapshot?.schema!==1||snapshot.type!=='FeatureCollection'||!Array.isArray(snapshot.features))throw Error('Invalid coast snapshot');
 const counts={reference:0,'100m':0,'300m':0},ids=new Set();
 for(const f of snapshot.features){
  const layer=f?.properties?.layer,id=f?.properties?.id,coords=f?.geometry?.coordinates;
  if(!Object.hasOwn(counts,layer)||typeof id!=='string'||ids.has(id)||f.type!=='Feature'||f.geometry?.type!=='LineString'
    ||!Array.isArray(coords)||coords.length<2||coords.some(p=>!Array.isArray(p)||p.length!==2||p.some(v=>!Number.isFinite(v))
      ||p[0]<34.45||p[0]>35.18||p[1]<31.55||p[1]>33.13))throw Error('Invalid coast line');
  counts[layer]++;ids.add(id);
 }
 if(Object.entries(counts).some(([layer,n])=>n!==coastLayers[layer].count))throw Error('Missing coast line');
 return snapshot.features;
}

import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {landURL} from '../catalog/index.js';
import {coastLayers} from '../query/coast.js';
import {el} from './dom.js';

let cachedLand;
function loadLand(){
 if(!cachedLand)cachedLand=fetch(landURL,{credentials:'same-origin'}).then(r=>{
  if(!r.ok)throw Error('Land snapshot unavailable');return r.json();
 }).catch(e=>{cachedLand=null;throw e;});
 return cachedLand;
}
export function createCoastMap(node,features,region){
 let active=true;
 const map=L.map(node,{minZoom:6,maxZoom:17,zoomControl:false,scrollWheelZoom:false,keyboard:true});
 L.control.zoom({position:'topleft',zoomInTitle:'התקרבות',zoomOutTitle:'התרחקות'}).addTo(map);
 L.control.scale({position:'bottomleft',maxWidth:95,imperial:false}).addTo(map);
 map.attributionControl.setPrefix(false);
 const background=map.createPane('coast-land');background.style.zIndex='210';background.style.pointerEvents='none';
 const lines=L.geoJSON(features,{interactive:false,style:f=>{
  const {color,dash}=coastLayers[f.properties.layer];
  return {className:`coast-line coast-${f.properties.layer}`,color,dashArray:dash,weight:3,opacity:.95,lineCap:'round'};
 }}).addTo(map);
 if(region==='overview')map.fitBounds(lines.getBounds(),{padding:[20,20],maxZoom:10,animate:false});
 else map.setView([32.08194,34.76807],14,{animate:false}); // Natural Earth point used by the app's place snapshot.
 const sync=()=>node.classList.toggle('coast-detail',map.getZoom()>=10);
 map.on('zoomend',sync);sync();
 loadLand().then(land=>{
  if(!active)return;
  L.geoJSON(land,{pane:'coast-land',interactive:false,style:{color:'#a6b9b3',weight:1,fillColor:'#edf1e9',fillOpacity:1}}).addTo(map);
  map.attributionControl.addAttribution('<a href="https://www.naturalearthdata.com/" target="_blank" rel="noreferrer">Natural Earth</a>');
 }).catch(()=>{if(active)node.append(el('span',{class:'map-note',text:'רקע המפה לא נטען. הקווים זמינים.'}));});
 const resize=new ResizeObserver(()=>map.invalidateSize({pan:false,animate:false}));resize.observe(node);
 return {destroy(){active=false;resize.disconnect();map.remove();}};
}

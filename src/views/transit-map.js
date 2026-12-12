import L from 'leaflet';
import {MarkerClusterGroup} from 'leaflet.markercluster';
import 'leaflet/dist/leaflet.css';
import {landURL,bordersURL} from '../catalog/index.js';
import {el} from './dom.js';

const layers=new Map();
function readLayer(url){
 if(!layers.has(url))layers.set(url,fetch(url).then(r=>{if(!r.ok)throw Error('Map HTTP '+r.status);return r.json();}).catch(e=>{layers.delete(url);throw e;}));
 return layers.get(url);
}
export function createTransitMap(node,rows,snapshot){
 const map=L.map(node,{minZoom:5,maxZoom:17,zoomControl:false,scrollWheelZoom:false,keyboard:true,preferCanvas:true});
 const zoom=L.control.zoom({position:'topleft',zoomInTitle:'התקרבות',zoomOutTitle:'התרחקות'});
 zoom.addTo(map);
 map.attributionControl.setPrefix(false).addAttribution('<a href="https://www.naturalearthdata.com/" target="_blank" rel="noreferrer">Natural Earth</a>');
 const bounds=L.latLngBounds(rows.map(r=>[r.lat,r.lon]));
 const fit=()=>map.fitBounds(bounds,{padding:[26,26],maxZoom:14,animate:false});
 fit();
 const resize=new ResizeObserver(()=>map.invalidateSize({pan:false,animate:false}));
 resize.observe(node);
 let active=true;
 const pane=map.createPane('transit-basemap');
 pane.style.zIndex='210';pane.style.pointerEvents='none';
 const style={pane:'transit-basemap',interactive:false};
 const syncBackground=()=>node.classList.toggle('transit-detail',map.getZoom()>=10);
 map.on('zoomend',syncBackground);syncBackground();
 Promise.all([readLayer(landURL),readLayer(bordersURL)]).then(([land,borders])=>{
  if(!active)return;
  L.geoJSON(land,{...style,style:{color:'#9eb4ac',weight:1,fillColor:'#eef1e6',fillOpacity:1}}).addTo(map);
  L.geoJSON(borders,{...style,style:feature=>({color:'#5d756f',weight:1.1,opacity:.9,dashArray:feature.properties.uncertain?'4 3':null})}).addTo(map);
 }).catch(()=>{if(active)node.append(el('span',{class:'map-note',text:'רקע המפה לא נטען'}));});
 const progress=el('span',{role:'status',class:'cluster-hint',text:'טוען נקודות'});
 node.append(progress,el('span',{class:'transit-map-scale',text:'רקע להמחשה · ללא רחובות'}));
 let loaded=false;
 const syncHint=()=>{if(loaded&&active){progress.hidden=!node.querySelector('.map-cluster');progress.textContent='לחצו על קבוצה כדי להתקרב';}};
 map.on('moveend zoomend',syncHint);
 const group=new MarkerClusterGroup({showCoverageOnHover:false,zoomToBoundsOnClick:true,spiderfyOnMaxZoom:true,
  animate:false,chunkedLoading:true,chunkInterval:32,chunkDelay:16,maxClusterRadius:44,
  chunkProgress(done,total){if(active&&done>=total){loaded=true;queueMicrotask(syncHint);}},
  clusterLabel:cluster=>`${cluster.getChildCount()} רשומות. לחצו להתקרבות`,
  iconCreateFunction(cluster){
   const count=cluster.getChildCount();
   const size=count>=10000?48:count>=100?42:34;
   return L.divIcon({className:'map-cluster',iconSize:[size,size],html:new Intl.NumberFormat('he-IL').format(count)});
  },
 }).addTo(map);
 const dot=L.divIcon({className:'place-dot transit-dot',iconSize:[24,24]});
 const markers=rows.map(r=>{
  const title=`תחנה ${r.id}`;
  return L.marker([r.lat,r.lon],{title,alt:title,icon:dot}).bindPopup(()=>el('div',{dir:'rtl',class:'map-popup'},
   el('strong',{text:title}),el('div',{text:snapshot.cities[r.city]}),el('div',{text:snapshot.modes[r.mode]})),{autoPanPadding:[18,24]});
 });
 group.addLayers(markers);
 return {destroy(){active=false;resize.disconnect();group.clearLayers();map.remove();}};
}

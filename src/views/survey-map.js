import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {landURL} from '../catalog/index.js';
import {el,number} from './dom.js';
let land;
export function surveyMap(node,rows,osm=null){
 let active=true;
 const map=L.map(node,{scrollWheelZoom:false,zoomControl:false,minZoom:osm?12:5,maxZoom:osm?17:12});
 L.control.zoom({position:'topleft',zoomInTitle:'התקרבות',zoomOutTitle:'התרחקות'}).addTo(map);
 map.fitBounds(osm?.bbox||[[29,32],[35,37]],{animate:false,padding:[12,12]});
 map.attributionControl.setPrefix(false);
 const pane=map.createPane('survey-land');pane.style.zIndex='210';pane.style.pointerEvents='none';
 if(osm){
  for(const points of osm.context)L.polyline(points,{pane:'survey-land',color:'#81938d',weight:1.3,interactive:false}).addTo(map);
  map.attributionControl.addAttribution('<a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">© OpenStreetMap contributors</a>');
  for(const [name,type,kind,,lat,lon] of rows){
   const marker=L.circleMarker([lat,lon],{radius:kind==='node'?5:8,color:'#18483e',fillColor:'#31a281',fillOpacity:.76,weight:1.7}).addTo(map);
   marker.bindPopup(el('div',{class:'map-popup',dir:'rtl'},el('strong',{text:name}),el('p',{text:type})));
  }
 }else{
  for(const [day,place,magnitude,depth,lat,lon] of rows){
   const marker=L.circleMarker([lat,lon],{radius:4+(magnitude-4)*2,color:'#621d36',fillColor:'#ae3755',fillOpacity:.75,weight:1.4}).addTo(map);
   marker.bindPopup(el('div',{class:'map-popup',dir:'rtl'},el('strong',{text:place}),el('p',{text:`${day} · מגניטודה ${number(magnitude)} · עומק ${number(depth)} ק״מ`})));
  }
  land ||= fetch(landURL,{credentials:'same-origin'}).then(r=>{
   if(!r.ok)throw Error('Map backdrop unavailable');return r.json();
  }).catch(err=>{land=null;throw err;});
  land.then(data=>{
   if(!active)return;
   L.geoJSON(data,{pane:'survey-land',interactive:false,style:{weight:1,color:'#93aaa1',fillColor:'#f6f0df',fillOpacity:1}}).addTo(map);
   map.attributionControl.addAttribution('<a href="https://www.naturalearthdata.com/" target="_blank" rel="noreferrer">Natural Earth</a>');
  }).catch(()=>{if(active)node.append(el('span',{class:'map-note',text:'רקע המפה לא נטען. נקודות האירועים זמינות.'}));});
 }
 const observer=new ResizeObserver(()=>map.invalidateSize({animate:false,pan:false}));observer.observe(node);
 return {destroy(){active=false;observer.disconnect();map.remove();}};
}

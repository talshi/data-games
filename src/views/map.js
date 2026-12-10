import L from 'leaflet';
import { MarkerClusterGroup } from 'leaflet.markercluster';
import 'leaflet/dist/leaflet.css';
import {landURL,bordersURL} from '../catalog/index.js';
import {el} from './dom.js';
const layers=new Map();
function readLayer(url){if(!layers.has(url))layers.set(url,fetch(url).then(r=>{if(!r.ok)throw Error('Map HTTP '+r.status);return r.json();}).catch(e=>{layers.delete(url);throw e;}));return layers.get(url);}
export function createMap(node, onPick=()=>{}){
  const map = L.map(node,{minZoom:0.5,maxZoom:11,zoomControl:false,scrollWheelZoom:true,touchZoom:true,worldCopyJump:false, attributionControl:true, zoomSnap:1}).setView([22,0],1);
  L.control.zoom({position:'topleft',zoomInTitle:'התקרבות',zoomOutTitle:'התרחקות'}).addTo(map);
  map.attributionControl.setPrefix(false).addAttribution('<a href="https://www.naturalearthdata.com/" target="_blank" rel="noreferrer">Natural Earth</a>');
  const land = L.geoJSON(null,{pane:'tilePane',interactive:false,style:{color:'#9eb4ac',weight:0.8,fillColor:'#d8e5dc',fillOpacity:1}}).addTo(map);
  const markers = new MarkerClusterGroup({
    showCoverageOnHover:false, zoomToBoundsOnClick:true, spiderfyOnMaxZoom:true, animate:false,
    maxClusterRadius:zoom=>zoom<=2?52:zoom<7?40:25,
    clusterLabel:cluster=>`${cluster.getChildCount()} יישובים. לחיצה להתקרבות`,
    iconCreateFunction:cluster=>L.divIcon({className:'map-cluster',iconSize:[34,34],html:String(cluster.getChildCount())})
  }).addTo(map);
  const byId=new Map();
  let displayRows=[];
  const world=()=>map.fitBounds([[-60,-174],[80,174]],{padding:[10,10],animate:false,maxZoom:1.5});
  let gone=false;
  let lastWidth=node.clientWidth;
  const ro=new ResizeObserver(()=>{map.invalidateSize({pan:true,animate:false});if(node.clientWidth!==lastWidth&&displayRows.length>=110)world();lastWidth=node.clientWidth;});ro.observe(node);
  const borders = L.geoJSON(null,{pane:'tilePane',interactive:false,style:feature=>({className:'country-border',color:'#5d756f',weight:1.15,opacity:.9,dashArray:feature.properties.uncertain?'4 3':null})}).addTo(map);
  readLayer(landURL).then(g=>{if(!gone){land.addData(g);land.bringToBack();}}).catch(()=>{if(!gone)node.append(el('span',{class:'map-note',text:'רקע המפה לא נטען'}));});
  readLayer(bordersURL).then(g=>{if(!gone)borders.addData(g);}).catch(()=>{if(!gone)node.append(el('span',{class:'map-note',text:'גבולות המדינות לא נטענו'}));});
  const hint=el('div',{class:'cluster-hint',text:'לחצו על מספר כדי להתקרב ליישובים'});
  node.append(hint);
  const updateHint=()=>{hint.hidden=!node.querySelector('.map-cluster');};
  map.on('moveend zoomend',updateHint);
  function setRows(rows){
    displayRows=rows;
    markers.clearLayers(); byId.clear();
    const fresh=[];
    for(const r of rows){
      const title=r.name_he||r.name;
      const label=el('div',{dir:'auto',class:'map-popup'},el('strong',{text:title}),el('div',{text:r.country}));
      const dot=L.marker([r.lat,r.lon],{title,alt:title,icon:L.divIcon({className:'place-dot',iconSize:[24,24]})})
        .bindPopup(label,{autoPanPadding:[18,24]});
      dot.on('click',()=>onPick(r)); byId.set(r.id,dot); fresh.push(dot);
    }
    markers.addLayers(fresh);
    updateHint();
    if(rows.length===1)map.setView([rows[0].lat,rows[0].lon],6,{animate:false});
    else if(rows.length && rows.length<110)map.fitBounds(rows.map(r=>[r.lat,r.lon]),{padding:[32,32],maxZoom:6,animate:false});
    else world();
  }
  return {setRows,focus(r){const dot=byId.get(r.id);if(dot)markers.zoomToShowLayer(dot,()=>dot.openPopup());},destroy(){gone=true;ro.disconnect();map.remove();}};
}

import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {landURL} from '../catalog/index.js';
import {el} from './dom.js';
let base;
const readLand = ()=>base ||= fetch(landURL).then(r=>{if(!r.ok)throw Error('Land HTTP '+r.status);return r.json();}).catch(e=>{base=null;throw e;});
export function createMap(node, onPick=()=>{}){
  const map = L.map(node,{minZoom:0.5,maxZoom:11,zoomControl:false,scrollWheelZoom:false,worldCopyJump:false, attributionControl:true, zoomSnap:0.5}).setView([22,0],1);
  L.control.zoom({position:'topleft',zoomInTitle:'התקרבות',zoomOutTitle:'התרחקות'}).addTo(map);
  map.attributionControl.setPrefix(false).addAttribution('<a href="https://www.naturalearthdata.com/" target="_blank" rel="noreferrer">Natural Earth</a>');
  const land = L.geoJSON(null,{pane:'tilePane',interactive:false,style:{color:'#9eb4ac',weight:0.8,fillColor:'#d8e5dc',fillOpacity:1}}).addTo(map);
  const markers = L.layerGroup().addTo(map);
  const byId=new Map();
  let displayRows=[];
  const world=()=>map.fitBounds([[-60,-174],[80,174]],{padding:[10,10],animate:false,maxZoom:1.5});
  let gone=false;
  let lastWidth=node.clientWidth;
  const ro=new ResizeObserver(()=>{map.invalidateSize({pan:true,animate:false});if(node.clientWidth!==lastWidth&&displayRows.length>=110)world();lastWidth=node.clientWidth;});ro.observe(node);
  readLand().then(g=>{if(!gone)land.addData(g);}).catch(()=>{if(!gone)node.append(el('span',{class:'map-note',text:'רקע המפה לא נטען'}));});
  function setRows(rows){
    displayRows=rows;
    markers.clearLayers(); byId.clear();
    for(const r of rows){
      const title=r.name_he||r.name;
      const label=el('div',{dir:'auto',class:'map-popup'},el('strong',{text:title}),el('div',{text:r.country}));
      const dot=L.circleMarker([r.lat,r.lon],{radius:rows.length>100?3:6,className:'place-dot',weight:1,color:'#fff',fillColor:'#076b62',fillOpacity:.9})
        .bindPopup(label,{autoPanPadding:[18,24]}).addTo(markers);
      dot.on('click',()=>onPick(r)); byId.set(r.id,dot);
    }
    if(rows.length===1)map.setView([rows[0].lat,rows[0].lon],6,{animate:false});
    else if(rows.length && rows.length<110)map.fitBounds(rows.map(r=>[r.lat,r.lon]),{padding:[32,32],maxZoom:6,animate:false});
    else world();
  }
  return {setRows,focus(r){map.setView([r.lat,r.lon],Math.max(map.getZoom(),5),{animate:false});byId.get(r.id)?.openPopup();},destroy(){gone=true;ro.disconnect();map.remove();}};
}

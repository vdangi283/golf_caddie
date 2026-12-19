import {distanceYards,interpolateGeo} from './distance.js';
import {recommendClub,pointInPolygon} from './caddie.js';
import {collectCoordinates,createProjection,renderGeoJSON,featureType,polygonRings} from './map.js';
const COURSE_URL='./course_data/cog_hill_18.json',TERRAIN_URL='./course_data/cog_hill_18_elevation.json',GEOJSON_URL='./course_data/cog_hill_course.geojson',HOLE=18;
let clubs=[{name:'Driver',carry:215,total:230},{name:'3-Wood',carry:195,total:210},{name:'5-Iron',carry:165,total:170},{name:'7-Iron',carry:145,total:150},{name:'9-Iron',carry:125,total:130},{name:'PW',carry:105,total:110},{name:'SW',carry:75,total:80}],course,geojson,holeGeoJSON,projection,tee,pin,ball,hazards=[],strokeCount=0,holed=false,history=[];const $=id=>document.getElementById(id);
const BAG_KEY='golf-caddie-bag-v1';
function loadBag(){try{const saved=JSON.parse(localStorage.getItem(BAG_KEY));if(!Array.isArray(saved))return;clubs=clubs.map(c=>{const v=saved.find(x=>x&&x.name===c.name);return v&&Number.isFinite(v.carry)&&Number.isFinite(v.total)&&v.carry>0&&v.total>=v.carry?{...c,carry:v.carry,total:v.total}:c})}catch(e){console.warn('Saved bag unavailable',e)}}
function saveBag(){if(!clubs.every(c=>Number.isFinite(c.carry)&&Number.isFinite(c.total)&&c.carry>0&&c.total>=c.carry))return;try{localStorage.setItem(BAG_KEY,JSON.stringify(clubs))}catch(e){console.warn('Bag could not be saved',e)}}

function centroid(r){const p=r.length>1?r.slice(0,-1):r;return{lng:p.reduce((s,x)=>s+x[0],0)/p.length,lat:p.reduce((s,x)=>s+x[1],0)/p.length}}function center(f){const r=polygonRings(f)[0];return r?.length?centroid(r):null}function holes(f){return Array.isArray(f?.properties?.holes)?f.properties.holes.map(Number):[]}function is18(f){return holes(f).includes(HOLE)}function type(f){return featureType(f)}function getFeatures(t,s=geojson){return(s.features||[]).filter(f=>type(f)===t)}function polyToScreen(r){return r.map(([lng,lat])=>{const p=projection.project({lat,lng});return[p.x,p.y]})}
// Use the explicitly course-numbered OSM playing line, not ambiguous hole tags.
function derive(){
  const all=geojson.features||[];
  const line=all.find(f=>f.properties?.ref==='18 No.4'&&f.geometry?.type==='LineString');
  if(!line)throw Error('Course-specific Hole 18 playing line missing');
  const route=line.geometry.coordinates.map(([lng,lat])=>({lng,lat}));
  tee=route[0];pin=route[route.length-1];
  const d=distanceYards(tee,pin);
  const routeYards=route.slice(1).reduce((sum,p,i)=>sum+distanceYards(route[i],p),0);
  const ids=new Set(['way/738410174','way/738410175','way/738410176','way/738410177','way/1240106557','way/35364655','way/1508018771','way/1508018772','way/1508018774','way/1508018775','way/1508018776','way/1508018777','relation/20618320']);
  // The approach fairway intersects the playing line but is tagged 11 in the export.
  // Include it provisionally; do not include the disconnected southern fairways.
  const features=all.filter(f=>ids.has(f.properties?.osm_id));
  return {features,d,routeYards,route};
}
function updateHazardDistances(){
  let box=$('hazardDistances');
  if(!box){box=document.createElement('p');box.id='hazardDistances';box.className='hint';box.setAttribute('aria-live','polite');$('holeMeta').after(box)}
  if(holed){box.textContent='Hole complete';return}
  const from=projection.project(ball);
  const rows=hazards.map(h=>{
    if(pointInPolygon(from,h.poly))return {name:h.name,yards:0};
    let yards=Infinity;
    for(let i=0;i<h.poly.length;i++){
      const a=h.poly[i],b=h.poly[(i+1)%h.poly.length];
      const dx=b[0]-a[0],dy=b[1]-a[1],len=dx*dx+dy*dy;
      const t=len?Math.max(0,Math.min(1,((from.x-a[0])*dx+(from.y-a[1])*dy)/len)):0;
      yards=Math.min(yards,distanceYards(ball,projection.unproject({x:a[0]+t*dx,y:a[1]+t*dy})));
    }
    return {name:h.name,yards};
  }).filter(h=>Number.isFinite(h.yards)).sort((a,b)=>a.yards-b.yards);
  box.textContent=['water','bunker'].map(name=>{const h=rows.find(r=>r.name===name);return h?`${name==='water'?'Water':'Bunker'}: ${Math.round(h.yards)} yd`:`${name==='water'?'Water':'Bunker'}: not mapped`}).join(' · ');
}
function remember(){history.push({ball:{...ball},strokeCount,holed});$('undoBtn').disabled=false}
function undo(){const previous=history.pop();if(!previous)return;({ball,strokeCount,holed}=previous);$('undoBtn').disabled=!history.length;if(holed){finishHole(strokeCount);return}updateStrokeUI();recommend()}
function updateStrokeUI(){$('strokeRow').textContent=`Shot ${strokeCount+1} · Par ${course.par}`;$('strokeInput').value=strokeCount}function drawTarget(target,from){const a=projection.project(from),b=projection.project(target);for(const[id,x]of[['shotLine',{x1:a.x,y1:a.y,x2:b.x,y2:b.y}],['targetDot',{cx:b.x,cy:b.y}],['ball',{cx:a.x,cy:a.y}]])for(const[k,v]of Object.entries(x))$(id).setAttribute(k,v)}function recommend(){if(holed)return;updateHazardDistances();const remaining=distanceYards(ball,pin),from=projection.project(ball),pinPx=projection.project(pin);$('remainYards').textContent=Math.round(remaining);$('statusLine').style.display='none';if(getFeatures('green',holeGeoJSON).some(f=>polygonRings(f).some(r=>pointInPolygon(from,polyToScreen(r))))){$('recClub').textContent='Putter';$('shotYards').textContent=Math.round(remaining*3);$('shotUnit').textContent=' foot putt (approx.)';drawTarget(pin,ball);return}$('shotUnit').textContent=' yard shot';const r=recommendClub({remainingYards:remaining,clubs,from,pin:pinPx,hazards,projectAlongShot:f=>projection.project(interpolateGeo(ball,pin,f))});$('recClub').textContent=r.club?r.club.name:'No club';$('shotYards').textContent=Math.round(distanceYards(ball,projection.unproject(r.target)));if(r.reason){$('statusLine').textContent=r.reason;$('statusLine').style.display='block'}drawTarget(projection.unproject(r.target),ball)}function renderClubInputs(){const c=$('clubInputs');c.innerHTML='<span></span><span class="club-head">Carry</span><span class="club-head">Total</span>';clubs.forEach((club,i)=>{const l=document.createElement('label');l.textContent=club.name;c.appendChild(l);for(const key of['carry','total']){const x=document.createElement('input');x.type='number';x.min='1';x.step='1';x.setAttribute('aria-label',club.name+' '+key+' yards');x.value=club[key];x.oninput=e=>{clubs[i][key]=e.target.valueAsNumber;saveBag();recommend()};c.appendChild(x)}})}function finishHole(n){holed=true;updateHazardDistances();strokeCount=n;$('strokeRow').textContent=`Holed in ${n}`;$('strokeInput').value=n;$('recClub').textContent='Holed out';$('shotYards').textContent=n;$('shotUnit').textContent=' total strokes';$('remainYards').textContent=0}function bind(){$('undoBtn').onclick=undo;const svg=$('hole');svg.onclick=e=>{if(holed)return;const p=svg.createSVGPoint();p.x=e.clientX;p.y=e.clientY;const q=p.matrixTransform(svg.getScreenCTM().inverse());if(q.x<0||q.x>300||q.y<0||q.y>500)return;remember();ball=projection.unproject({x:q.x,y:q.y});strokeCount++;if(distanceYards(ball,pin)<2)return finishHole(strokeCount);updateStrokeUI();recommend()};$('resetBtn').onclick=()=>{remember();ball={...tee};strokeCount=0;holed=false;updateStrokeUI();recommend()};$('holedBtn').onclick=()=>{if(!holed){remember();finishHole(Math.max(1,strokeCount+1))}};$('strokeInput').oninput=e=>{if(!holed){const next=Math.max(0,Math.floor(Number(e.target.value)||0));if(next!==strokeCount)remember();strokeCount=next;$('strokeRow').textContent=`Shot ${strokeCount+1} · Par ${course.par}`}}}
async function init(){course=await fetch(COURSE_URL).then(r=>r.json());const terrain=await fetch(TERRAIN_URL).then(r=>r.json());$('courseName').textContent=course.course;$('terrainStatus').textContent=terrain.samples.length?'Loaded':'Awaiting real elevation samples';geojson=await fetch(GEOJSON_URL).then(r=>r.json());const h=derive();holeGeoJSON={type:'FeatureCollection',features:h.features};const coords=[...collectCoordinates(holeGeoJSON),...h.route.map(p=>[p.lng,p.lat])];if(!coords.length)throw Error('No drawable Hole 18 geometry');projection=createProjection(coords);renderGeoJSON($('hole'),holeGeoJSON,projection);ball={...tee};hazards=[...getFeatures('water',holeGeoJSON),...getFeatures('bunker',holeGeoJSON)].flatMap(f=>polygonRings(f).map(r=>({name:type(f),poly:polyToScreen(r)}))).filter(x=>x.poly.length>=3);const t=projection.project(tee),g=projection.project(pin);for(const [id,p] of [['teeLabel',t],['pinLabel',g]]){$(id).setAttribute('x',p.x+8);$(id).setAttribute('y',p.y-9)}$('teeMarker').setAttribute('x',t.x-5);$('teeMarker').setAttribute('y',t.y-4);$('pin').setAttribute('cx',g.x);$('pin').setAttribute('cy',g.y);$('holeMeta').textContent=`Scorecard ${course.yardages.Black} yd · mapped route ${Math.round(h.routeYards)} yd · straight line ${Math.round(h.d)} yd · provisional geometry`;loadBag();renderClubInputs();updateStrokeUI();bind();recommend()}init().catch(e=>{$('statusLine').textContent=`Map data error: ${e.message}`;$('statusLine').style.display='block';console.error(e)});
import {defaults,simulateSpace,simulateAtObservatory} from '../particle/model.mjs'
import {drawAtmosphere,drawDetectors,drawSpace,stationLocation,drawProfile} from '../particle/views.mjs'
import {S,t,$,btn,icon,primary,fields,advanced,pair,stats,note,canvas,num,deg,site,ion,modal} from './controls.mjs'
import {globe} from './render.mjs'
export function config(){
 return {...defaults,...S,nucleus:ion(),height:site().altitude}
}
export function event(){
 const c=config(),space=simulateSpace(c)
 const pt=target(S.frame,space),o=array(),dir=pt&&localAt(o,S.utc,pt.ra,pt.dec)
 const result=simulateAtObservatory({config:{...c,az:dir?.az??0},space},o,dir?.theta<=80.000001?dir.theta:0)
 return {...result,dir,accessible:!!dir&&accepts(o,dir.theta)}
}
const names=['Astrophysical source|Астрофизический источник','Extragalactic propagation|Межгалактический путь','Milky Way|Млечный Путь','Solar neighbourhood|Окрестность Солнца','Earth approach|Подлёт к Земле','First interaction|Первое столкновение','Air shower|Атмосферный ливень','Ground stations|Наземные станции','Direction fit|Реконструкция','Event summary|Итог события']
const explanations=['An accelerated nucleus leaves its source. Its rigidity controls magnetic bending.|Ускоренное ядро покидает источник. Жёсткость определяет магнитное отклонение.','Independent magnetic domains change the direction. The displayed basic path is conditioned on arrival.|Независимые области поля меняют направление. Базовая траектория построена при условии попадания на Землю.','The final Galactic segment uses a separate field and a 50 pc coherence length.|На последнем галактическом участке заданы отдельное поле и длина когерентности 50 пк.','The last segment is magnified in time. No separate heliospheric field is imposed.|Последний участок замедлен. Отдельное поле гелиосферы не задано.','Drag to rotate Earth. Select a site to inspect the local direction and zenith cut.|Вращайте Землю мышью или пальцем. Выберите установку для проверки направления и зенитного отбора.','The first interaction is sampled in column depth, not in altitude.|Первое взаимодействие разыгрывается по пройденной толще вещества.','The profile peaks at Xmax. Turquoise branches represent the electromagnetic cascade, blue tracks represent muons.|Максимум профиля соответствует Xmax. Бирюзовые ветви обозначают электромагнитный каскад, синие — мюоны.','Select a station to inspect model counts and relative delay.|Выберите станцию для просмотра модельного сигнала и задержки.','Use relative arrival times at triggered stations to recover the incoming direction.|Время срабатывания станций позволяет оценить направление прихода.','Compare magnetic deflection and the ground response. All signals are illustrative.|Сравните магнитное отклонение и отклик на земле. Сигналы учебные.']
export const scale=['Mpc','Mpc','kpc','kpc','km','km','km','m','m','m']
import {planar,separation} from './timing.mjs'
import {target,selected as array,inputs,status} from "./sites.mjs"
import {localAt,accepts} from "./geometry.mjs"
let e,pos=4.52,speed=1,playing=false,frame,selected=1,cam,hits=[],camera='auto',last
const stage=()=>Math.min(9,Math.floor(pos))
const modes=['Automatic|Авто','Follow particle|За частицей','External observer|Со стороны','Earth orbit|Орбита','Ground observer|С поверхности','Detector view|Детекторы','Shower axis|Вдоль оси']
function center(){cam={zoom:1,lon:site().longitude+34,lat:site().latitude-12,lite:S.lite==='yes',symbol:ion().symbol+' · '+num(S.energy)+' EeV'}}
function pause(){playing=false;cancelAnimationFrame(frame)}
function show(){
 const i=stage(),o=site(),{space,shower,detector}=e
 $('stage-name').textContent=t(names[i]);$('step').textContent=`${String(i+1).padStart(2,'0')} / 10   ·   ${scale[i]}`
 $('caption').textContent=t('Schematic scales · Drag to rotate|Масштабы условны · Вращайте мышью') 
 $('scrub').value=pos;$('steps').value=i
 $('play').innerHTML=icon(playing?'pause':'play')+t(playing?'Pause|Пауза':'Play|Пуск')
 const fitted=i>=8&&e.accessible?planar(detector.stations.filter(x=>x.triggered).map(x=>({x:x.x*1000,y:x.y*1000,time:x.delay*1000}))):null
 const st=detector.stations[selected-1]||detector.stations[0]
 $('read').innerHTML='<h2>'+icon('read')+t('Event data|Данные события')+'</h2>'+stats([
 ['Rigidity|Жёсткость',num(S.energy/ion().z)+' EV'],['Deflection|Отклонение',deg(space.arrival===null?NaN:space.arrival*180/Math.PI)],
 ['Zenith|Зенит',deg(e.dir?.theta)],['Xₘₐₓ',e.accessible?num(shower.maximum,0)+' g/cm²':'—'],['Stations ≥ cut|Станции ≥ порога',e.accessible?detector.stations.filter(s=>s.triggered).length+' / '+o.count:"—"]
 ])+(e.accessible&&i>=7?stats([['ID',st.id],['μ / EM',st.mu+' / '+st.em],['Δt',num(st.delay)+' μs']]):'')+(i>=8&&e.accessible?(fitted?stats([['Plane θ|Плоскость θ',deg(fitted.theta)],['Δψ',deg(separation(fitted,e.dir))]]):note('No plane solution|Нет решения для плоскости')):'')+note(status(array(),e.dir))+note(explanations[i])+(!space.valid?'<p class="warn">'+t('Small-angle limit exceeded. No predicted arrival.|Превышен предел малых углов. Прогноза прихода нет.')+'</p>':'')
}
function draw(f){
 const i=stage(),v=pos-i,{ctx:c,width:w,height:h}=f
 const view=camera==='auto'?(i<4?2:i===4?3:i<7?4:5):+camera
 hits=[]
 c.save();if(view!==3){c.fillStyle='#061322';c.fillRect(0,0,w,h)}
 if(view>=4&&!e.accessible){globe(f,cam,[site()],site());c.fillStyle="#ffd78d";c.textAlign="center";c.fillText(t(status(array(),e.dir)),w/2,h*.75)}else if(view===3){
 hits=globe(f,cam,[site()],site(),true,i===4?v:1)
 }else{
 c.translate(w/2,h/2);c.scale(cam.zoom,cam.zoom);c.translate(-w/2,-h/2)
 if(view<=2){
 const cut=Math.min(.008,S.distance/4)/S.distance
 const fraction=[v*cut,cut+v*(1-2*cut),1-cut+.9*v*cut,1-cut*.1*(1-v)][i]??1
 if(view===1)c.translate((.5-fraction)*(w-78),0)
 drawSpace(f,e,fraction,cam.lon)
 }else if(view===4){
 const first=(e.shower.first?.s??e.shower.length)/e.shower.length
 drawAtmosphere(f,e,i===5?v*first:i===6?first+(1-first)*v:1)
 }else{
 drawDetectors(f,e,i===7?v:1,selected,view===6)
 hits=e.detector.stations.map(s=>{const [x,y]=stationLocation(w,h,s,e.detector,view===6);return {x:w/2+(x-w/2)*cam.zoom,y:h/2+(y-h/2)*cam.zoom,id:s.id}})
 }
 }
 c.restore()
 $('stage-name').parentElement.style.visibility=view===3?'visible':'hidden'
 $('caption').style.visibility=view===3?'visible':'hidden'
}
function mount({paint}){
 e=event();center();if(selected>e.detector.stations.length)selected=1
 $('controls').innerHTML='<h2>'+icon('settings')+t('Initial conditions|Параметры частицы')+'</h2>'+primary()+fields('distance','site')+inputs()+advanced(fields("frame","utc","sample","hostField",'extraField','galacticField','coherence','seed','threshold','lite'))
 $('stage').innerHTML=`<div class="scene">${canvas('Particle journey|Путь частицы')}<div class="floating"><div><small class="kicker" id="step"></small><b id="stage-name"></b></div><select id="camera" aria-label="${t('Camera|Камера')}">${modes.map((k,i)=>`<option value="${i||'auto'}">${t(k)}</option>`).join('')}</select></div><div class="zoom"><button data-do="plus" aria-label="${t('Zoom in|Приблизить')}">+</button><button data-do="minus" aria-label="${t('Zoom out|Отдалить')}">−</button></div><div class="caption" id="caption"></div></div>
 <div class="transport"><input id="scrub" aria-label="${t('Timeline|Шкала времени')}" type="range" min="0" max="10" step=".001"><div class="row"><button id="play" class="primary" data-do="play"></button>${['back','next','reset'].map((k,i)=>`<button data-do="${k}" aria-label="${t(['Previous|Назад','Next|Далее','Reset|Сброс'][i])}">${icon(k)}</button>`).join('')}<span class="spacer"></span><select id="steps" aria-label="${t('Stage|Этап')}">${names.map((n,i)=>`<option value="${i}">${i+1}. ${t(n)}</option>`).join('')}</select><select id="speed" aria-label="${t('Speed|Скорость')}">${[.25,.5,1,2,4,8].map(x=>`<option value="${x}">${x}×</option>`).join('')}</select></div></div>`
 $('camera').value=camera;$('speed').value=speed
 $('speed').onchange=ev=>speed=+ev.target.value
 $('camera').onchange=ev=>{camera=ev.target.value;center();paint()}
 function seek(v){pause();pos=Math.min(10,Math.max(0,v));show();paint()}
 $('steps').onchange=ev=>seek(+ev.target.value+.55)
 $('scrub').oninput=ev=>seek(+ev.target.value)
 function tick(now){
 const prev=stage()
 pos=Math.min(10,pos+Math.min(100,now-last)*speed/3600);last=now
 if(pos===10)pause()
 if(prev!==stage()||!playing)show()
 paint();if(playing)frame=requestAnimationFrame(tick)
 }
 show()
 return {draw,stop:pause,act(k){
 if(k==='play'){
 if(playing)pause()
 else{if(pos>=10||pos===4.52)pos=0;camera='auto';$('camera').value=camera;playing=true;last=performance.now();frame=requestAnimationFrame(tick)}show()
 }else if(k==='back')seek(stage()-1+.55)
 else if(k==='next')seek(stage()+1+.55)
 else if(k==='reset'){center();camera='auto';$('camera').value=camera;seek(0)}
 else if(['plus','minus'].includes(k)){cam.zoom=Math.max(.75,Math.min(2,cam.zoom*(k==='plus'?1.18:1/1.18)));paint()}
 },drag(x,y){cam.lon-=x*.45;cam.lat=Math.max(-89,Math.min(89,cam.lat+y*.4));paint()},
 click(x,y){const hit=hits.find(v=>Math.hypot(x-v.x,y-v.y)<15)
 if(hit?.id){selected=hit.id;show()}else{pause();show();modal(names[stage()],note(explanations[stage()])+`<a href="#${stage()>=7?'fit':stage()>=5?'shower':'sites'}" data-do="close">${t('Investigate|Исследовать')} →</a>`)}},
 data:()=>[['E_EeV','A','Z','theta_deg','Xmax_g_cm2','seed'],[S.energy,ion().a,ion().z,e.dir?.theta,e.accessible?e.shower.maximum:null,S.seed]]}
}
export default {title:'Particle journey|Путь частицы',desc:'Trace a cosmic ray from its source to an air shower and a detector array.|Проследите путь ядра от источника до ливня и наземных детекторов.',mount}

import {installPlayback, skyLights} from './playback.js'
import * as T from './three.js'
import {attachScene} from './controller.js'
const viewport=document.querySelector('main')
const $=s=>document.querySelector(s), PI=Math.PI, tau=2*PI,V=(...a)=>new T.Vector3(...a)
const scene=new T.Scene(), camera=new T.OrthographicCamera(-16,16,9,-9,.1,150)
const renderer=new T.WebGLRenderer({alpha:true,antialias:true,powerPreference:'high-performance'})
renderer.shadowMap.enabled=true
renderer.shadowMap.type=T.PCFSoftShadowMap
renderer.shadowMap.autoUpdate=false
renderer.shadowMap.needsUpdate=true
const canvas=renderer.domElement
viewport.prepend(canvas)
const hemi=new T.HemisphereLight(0xfffaff,0xbac8e0,1.85)
const sun=new T.DirectionalLight(0xfff0ce,2.28)
sun.position.set(-12,23,10)
sun.castShadow=true
Object.assign(sun.shadow.camera,{left:-15,right:15,top:15,bottom:-15,near:1,far:60})
sun.shadow.mapSize.set(2048,2048)
sun.shadow.bias=-.00024
sun.shadow.normalBias=.018
scene.add(hemi,sun)
let seed=129
function rand(){seed=(seed*16807)%2147483647;return seed/2147483647}
const pick=a=>a[Math.floor(rand()*a.length)]
const white=0xf7f6ec,wall=0xe5ebec,steel=0x8198a6,navy=0x274966,blue=0x328cb6,teal=0x109c9c,glass=0x376480,red=0xe34132,ochre=0xffa51f,concrete=0xc5ccc7,grass=0x87b559,asphalt=0x657888
const cache={},bucket=[],lit=[],windows=[]
const cube=new T.BoxGeometry(),ball=new T.IcosahedronGeometry(1,0)
const up=V(0,1,0)
function piece(geo,c,x,y,z,w=1,h=1,d=1,rot){
 let g=geo.index?geo.toNonIndexed():geo.clone()
 g.deleteAttribute('uv')
 g.scale(w,h,d)
 if(rot)g.applyQuaternion(rot.isQuaternion?rot:new T.Quaternion().setFromEuler(new T.Euler(...rot)))
 g.translate(x,y,z)
 const rgb=new T.Color(c),colors=new Float32Array(g.attributes.position.count*3)
 for(let i=0;i<colors.length;i+=3)rgb.toArray(colors,i)
 g.setAttribute('color',new T.BufferAttribute(colors,3))
 bucket.push(g)
}
const box=(x,y,z,w,h,d,c,rot)=>piece(cube,c,x,y,z,w,h,d,rot)
function cyl(x,y,z,r,h,c,rt=r,n=16,rot){
 const name=[rt/r,n].join()
 piece(cache[name]??=new T.CylinderGeometry(rt/r,1,1,n),c,x,y,z,r,h,r,rot)
}
function bar(a,b,w,c,d=w){
 const v=V(...b).sub(V(...a)),p=V(...a).addScaledVector(v,.5)
 box(p.x,p.y,p.z,w,v.length(),d,c,new T.Quaternion().setFromUnitVectors(up,v.normalize()))
}
function flush(parent=scene,material=new T.MeshLambertMaterial({vertexColors:true})){
 const m=new T.Mesh(T.mergeGeometries(bucket),material)
 m.castShadow=m.receiveShadow=true
 parent.add(m);bucket.length=0;return m
}
function slab(w,h,d,y,r,color){
 const s=new T.Shape(),a=w/2,b=d/2
 s.moveTo(-a+r,-b);s.lineTo(a-r,-b);s.quadraticCurveTo(a,-b,a,-b+r)
 s.lineTo(a,b-r);s.quadraticCurveTo(a,b,a-r,b);s.lineTo(-a+r,b);s.quadraticCurveTo(-a,b,-a,b-r)
 s.lineTo(-a,-b+r);s.quadraticCurveTo(-a,-b,-a+r,-b)
 piece(new T.ExtrudeGeometry(s,{depth:h,bevelThickness:.035,bevelSize:.034,bevelSegments:2,curveSegments:8}),color,0,y,-2.8,1,1,1,[-PI/2,0,0])
}
function texture(draw,w=512,h=128){
 const el=document.createElement('canvas');el.width=w;el.height=h
 draw(el.getContext('2d'),w,h)
 const tex=new T.CanvasTexture(el);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;return tex
}
function plane(x,y,z,w,h,map,flat=false){
 const m=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map,transparent:true,depthWrite:false}))
 if(flat)m.rotation.x=-PI/2
 m.position.set(x,y,z);scene.add(m);return m
}
const shadow=texture((ctx,w,h)=>{
 const g=ctx.createRadialGradient(w/2,h/2,1,w/2,h/2,w/2)
 g.addColorStop(0,'#0b344cd0');g.addColorStop(.64,'#15394c88');g.addColorStop(1,'#17385000')
 ctx.fillStyle=g;ctx.fillRect(0,0,w,h)
},128,128)
const baseShadow=plane(.4,-.88,-2.4,32,25,shadow,true)
baseShadow.material.opacity=.55
slab(22,.39,16.6,-.79,.75,0x133750)
slab(22.02,.055,16.62,-.38,.74,0xe2b364)
slab(22,.31,16.6,-.31,.73,0x167a9c)
slab(22,.106,16.6,-.098,.73,0x23a7bc)
// Turquoise shallows along the seawall, deeper blues toward the edge
const sea=texture((ctx,w,h)=>{
 const water=ctx.createLinearGradient(0,0,0,h)
 water.addColorStop(0,'#178e9e');water.addColorStop(.32,'#30bfc2');water.addColorStop(1,'#1785ab')
 ctx.fillStyle=water;ctx.fillRect(0,0,w,h)
 for(let j=0;j<650;j++){
  ctx.fillStyle=pick(['#c1fff933','#015b7720','#fff2bb18'])
  const x=w*rand(),y=h*rand()
  ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+32*rand(),y+1);ctx.lineTo(x+12*rand(),y+4);ctx.fill()
 }
},1536,256)
const water=plane(0,.041,0,1,1,sea,true)
water.position.set(-.08,.041,-8.48)
water.scale.set(21.1,5.16,1)
water.material.opacity=.64
seed=129;const Y=.5
box(-.52,.23,-1.19,20.6,.47,9.95,0x8299a0)
box(-.52,.46,-1.19,20.65,.08,9.96,0xdbe0d8)
box(-.52,.5,-1.19,20.34,.015,9.6,concrete)
for(let i=0;i<51;i++){
 const x=-10.5+i*.4
 box(x,.25,3.807,.026,.39,.025,steel)
 if(i%3===0){box(x,.29,3.86,.14,.38,.09,0x334557);box(x,.55,3.65,.18,.1,.12,ochre)}
}
for(let i=0;i<290;i++){
 let x=rand()*21-10.5,z=rand()*15.6-10.65
 if(x<9.9&&z>-6.2)continue
 box(x,.049,z,.11+.53*rand(),.009,.02+.055*rand(),pick([0x68d4d2,0x9ee0d8,0x44b9c7,0x238da6]),[0,rand()*.25,0])
}
function road(x,z,length,vertical=false,width=.65){
 const strip=(a,l,w,col,b=0)=>box(x+(vertical?b:a),col===asphalt?.518:.53,z+(vertical?a:b),vertical?w:l,.015,vertical?l:w,col)
 strip(0,length,width,asphalt)
 for(const side of [-1,1])strip(0,length,.025,white,side*(width*.5-.04))
 for(let i=.18;i<length;i+=.49)strip(i-length/2,.24,.027,0xffde77)
}
road(-.5,2.81,20,false,.72);road(-.5,-5.75,20)
road(-9.71,-1.52,8.8,true);road(7.37,-1.52,8.8,true)
road(-.7,-3.59,16.1)
const greens=[0x458855,0x639945,0x88b742,0x407e54,0xabc847,0x669e59]
function tree(x,z,s=1){
 cyl(x,Y+.21*s,z,.05*s,.39*s,0x7b6450,.036*s,6)
 const c=pick(greens)
 if(rand()<.34){
 cyl(x,Y+.53*s,z,.26*s,.63*s,c,.01,8)
 cyl(x,Y+.74*s,z,.19*s,.52*s,c,.01,8)
 }else piece(ball,c,x,Y+.57*s,z,.3*s,.38*s,.3*s,[0,rand()*3,0])
}
// Inland side: the canal wraps around the long turbine hall, with a tree-lined bank.
box(-.42,.21,4.94,20.28,.41,.82,0x919f82)
box(-.42,.436,4.94,20.31,.06,.85,grass)
box(-.4,.122,4.165,20.34,.025,.724,0x2b8993)
box(-.4,.436,4.55,20.34,.035,.09,concrete)
for(let i=0;i<53;i++){
 const x=-10.05+i*.378
 if(Math.abs(x+1.2)>.82)tree(x,4.96+rand()*.18,.42+rand()*.57)
}
box(-1.2,.514,4.21,1.11,.09,2.08,asphalt)
for(const i of [-1,1])box(-1.2+i*.53,.606,4.21,.049,.136,2.08,white)
for(let i=0;i<6;i++)box(-1.2,.567,3.42+i*.321,.035,.011,.172,ochre)
box(-.52,.53,-6.12,20.6,.14,.105,concrete)
for(let i=0;i<26;i++)tree(-10.38,-5.91+i*.37,.6+rand()*.65)
for(let i=0;i<33;i++){
 const x=-9.25+i*.55
 if(x>-1&&x<2||x<-6.2)continue
 box(x,.535,3.4,.56,.025,.39,grass);tree(x,3.4,.5+rand()*.34)
}
function car(x,z,c){
 box(x,.623,z,.47,.15,.235,c)
 box(x-.013,.72,z,.28,.1,.2,navy);box(x-.013,.77,z,.28,.025,.208,c)
 for(const i of [-.15,.15])for(const j of [-.115,.115])cyl(x+i,.594,z+j,.064,.044,0x173342,.064,8,[PI/2,0,0])
}
for(const x of [-8.4,-3.6,1.5,5.9])car(x,2.81+pick([-.14,.14]),pick([red,blue,ochre,white]))
car(-1,-5.61,red);car(4,-5.88,white)
function vents(x,y,z){
 box(x,y+.09,z,.44,.18,.37,steel)
 cyl(x,y+.19,z,.15,.035,navy)
 cyl(x,y+.22,z,.066,.025,concrete)
}
function hall(x,z,w,h,d,c){
 box(x,Y+h/2,z,w,h,d,wall)
 box(x,Y+.09,z,w+.04,.18,d+.04,steel)
 box(x,Y+h-.08,z,w+.04,.17,d+.06,c)
 box(x,Y+h+.03,z,w+.11,.076,d+.12,c)
 for(let i=0;i<w*3;i++)box(x-w/2+i*.33,Y+h+.08,z,.035,.035,d+.1,white)
 for(const side of [-1,1]){
  for(let k=.54;k<h-.22;k+=.37){
   if(side===1)for(let n=-w*.44;n<w*.46;n+=.44)if(Math.cos(n*324+k*452)>.05)windows.push([x+n,Y+k,z+d/2+.018])
   box(x,Y+k,z+side*d/2,w*.95,.155,.025,glass)
   box(x,Y+k-.066,z+side*d/2,w*.95,.03,.052,white)
  }
  for(let i=-w*.45;i<w*.46;i+=.44)box(x+i,Y+h*.46,z+side*d/2,.035,h*.77,.039,white)
 }
 for(let i=-d/2+.26;i<d/2;i+=.24)box(x+w/2,Y+h*.53,z+i,.036,h*.47,.12,glass)
}
function boiler(x,z,scale=1){
 const h=4.1*scale,w=2.07*scale,d=2*scale,f=z+d/2
 box(x,Y+h/2,z,w,h,d,white)
 box(x,Y+h-.25,z,w+.02,.5,d+.02,0x93c8d9)
 box(x,Y+h,z,w+.035,.065,d+.04,steel)
 box(x,Y+h*.63,f,1.58*scale,h*.64,.05,0x8ccddd)
 cyl(x,Y+h-.48*scale,f+.016,.75*scale,.038,teal,.75*scale,32,[PI/2,0,0])
 box(x,Y+h-.88*scale,f+.039,1.54*scale,.83*scale,.008,0x81c7d7)
 for(let i=0;i<6;i++)box(x,Y+h*(.39+i*.1),f+.05,1.62*scale,.043,.05,steel)
 for(let i=-2;i<=2;i++)box(x+i*.39*scale,Y+h*.64,f+.067,.047,h*.52,.064,white)
 for(let side of [-1,1]){
  box(x+side*w*.455,Y+h*.5,f+.05,.22,h,.18,white)
  box(x+side*w*.5,Y+h*.5,z+.42,.08,h,.095,steel)
  for(let j=0;j<5;j++)box(x+side*w*.5,Y+.28+j*.14,z-.32,.04,.061,.74,glass)
 }
 vents(x+.39,Y+h+.04,z-.32);vents(x-.32,Y+h+.04,z-.32)
 box(x,Y+h+.12,z+.43,1.36,.18,.34,wall)
 for(let k=0;k<3;k++)box(x-.46+k*.46,Y+h+.13,z+.615,.36,.092,.03,steel)
 box(x,Y+1.38,f+.15,w+.07,.44,.65,white)
 box(x,Y+1.62,f+.15,w+.13,.14,.7,blue)
}
function stack(x,z,h){
 // White paired-flue stacks and pale blue trim
 cyl(x,Y+h/2,z,.405,h,0xf2f3ef,.31,24)
 for(const a of [.11,.37,.65,.935,.983]){
 const r=.417-.095*a
 cyl(x,Y+h*a,z,r,a>.9?.108:.04,a>.9?0x66bad4:0xc2d0d1,r,24)
 }
 for(let i=0;i<4;i++){
  const a=i*PI/2
  bar([x+.4*Math.sin(a),Y,z+.4*Math.cos(a)],[x+.31*Math.sin(a),Y+h,z+.31*Math.cos(a)],.048,0x82c6d8)
 }
 for(const off of [-.135,.135]){
 cyl(x+off,Y+h+.06,z,.114,.16,steel)
 cyl(x+off,Y+h+.142,z,.095,.012,0x1b3441)
 }
 for(let i=0;i<4;i++)lit.push([x+.27*Math.sin(i*PI/2),Y+h+.045,z+.27*Math.cos(i*PI/2)])
}
for(let i=0;i<4;i++)boiler(-1.95+i*2.47,-.66)
hall(1.74,1.23,9.94,1.51,1.47,0x6cbdde)
for(let i=0;i<10;i++)box(-2.85+i*1.02,1.2,2,.14,1.36,.15,white)
box(1.74,1.71,2.02,10,.1,.11,blue)
const sign=texture((ctx,w,h)=>{
 ctx.fillStyle='#faf9ef';ctx.fillRect(0,0,w,h);ctx.fillStyle='#114769';ctx.font='bold 78px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText('당진발전본부',w/2,h/2)
},600,110)
plane(1.74,1.37,2.12,2.9,.53,sign)
for(let i=0;i<2;i++){
 const x=-7.9+i*2.38
 boiler(x,-.72,.84)
 hall(x,1.1,2.33,1.24,1.37,blue)
}
const stacks=[[-8.25,5.94],[-5.6,5.94],[-2.36,6.55],[1.62,6.55],[5.63,6.55]]
for(const [x,h] of stacks){
 stack(x,-2.85,h)
 box(x,1.2,-2.61,1.7,1.4,1.55,steel)
 for(let j=0;j<4;j++)cyl(x-.6+j*.38,2,-2.47,.105,1.3,concrete,.105,10,[PI/2,0,0])
}
// Seaward side: long parallel storage roofs to the west and a separate open yard.
for(let i=0;i<3;i++){
 const z=-5.19+i*.512
 box(-6.57,.87,z,5.67,.694,.502,wall)
 cyl(-6.57,1.21,z,.258,5.71,0xe2ebee,.258,18,[0,0,PI/2])
 for(let j=0;j<10;j++)cyl(-9.27+j*.598,1.21,z,.265,.047,0x8ca4b3,.265,16,[0,0,PI/2])
}
box(2.94,.56,-4.69,7.85,.1,1.59,0x43525b)
for(let j=0;j<2;j++)for(let i=0;i<17;i++){
 piece(ball,pick([0x384148,0x293841,0x495660]),-.62+i*.447,.61,-5.06+j*.764,.525,.358+rand()*.247,.396)
}
for(const z of [-5.49,-3.91])box(2.92,.72,z,7.86,.34,.057,steel)
// Twin trestles carry the road and the conveyor out to the offshore berths.
function conveyor(a,b,y,z){
 const w=b-a,x=(a+b)*.5
 for(const h of [0,.22])box(x,y+h,z,w,.043,.289,h?0xccdce2:steel)
 for(let i=a;i<b;i+=.395){
  if(i+.395<=b)for(const side of [-1,1])bar([i,y,z+side*.138],[i+.395,y+.22,z+side*.138],.028,steel)
 }
}
conveyor(-9.38,6.69,1.56,-4.66)
for(let i=-9.19;i<6.74;i+=1.27)cyl(i,1.044,-4.66,.055,1.04,steel)
for(const x of [-2.82,-1.73]){
 box(x,.548,-7.15,.53,.102,2.66,concrete)
 for(let i=0;i<5;i++){
  for(const a of [-1,1])cyl(x+.173*a,.285,-6.32-i*.408,.056,.53,steel)
  box(x,.611,-6.34-i*.428,.033,.014,.197,white)
 }
 for(const a of [-1,1])box(x+.238*a,.686,-7.15,.03,.065,2.66,ochre)
}
box(-2.82,1.5,-6.42,.38,.251,3.65,0xadc8d3)
for(let i=0;i<8;i++)for(const side of [-1,1]){
 const z=-4.7-i*.47
 box(-2.82+side*.154,.994,z,.042,.889,.041,steel)
 bar([-2.82+side*.154,.639,z],[-2.82+side*.154,1.361,z-.46],.038,steel)
}
for(const z of [-4.65,-8.14]){
 box(-2.82,1.16,z,.7,1.34,.72,wall)
 box(-2.82,1.85,z,.79,.065,.79,blue)
 box(-2.82,1.53,z+.365,.485,.14,.035,glass)
}
// Eastern arm of the T-shaped pier, kept separate from the active cargo berth.
box(1.07,.51,-8.32,6.18,.157,.711,concrete)
for(let i=0;i<15;i++){
 const x=-1.83+i*.42
 for(const a of [-1,1])cyl(x,.253,-8.32+.23*a,.063,.51,steel)
 box(x,.44,-8.697,.134,.33,.067,navy)
 if(i%2===0)cyl(x,.637,-8.56,.062,.121,ochre)
}
conveyor(-1.88,4.04,1.01,-8.11)
for(let i=0;i<9;i++)box(-1.82+.716*i,.79,-8.11,.07,.43,.17,steel)
function tank(x,z,r,h){
 cyl(x,Y+h/2,z,r,h,white,r,24)
 for(const a of [.1,.79,.97])cyl(x,Y+h*a,z,r+.015,.065,a===.79?teal:steel,r+.015,24)
 cyl(x,Y+h+.08,z,r,.16,0xe3e2d6,r*.2,24)
 cyl(x,Y+h+.17,z,.08,.1,navy)
}
for(const x of [8.23,9.17])for(const z of [-4.77,-3.67,-2.56])tank(x,z,.43,1.1)
tank(-4.15,-1.8,.44,1.6)
for(const z of [-.73,.57,1.9])tank(-4.12,z,.4,1.23)
hall(8.67,1.53,1.6,.79,1.03,teal)
for(let i=0;i<6;i++){
 const x=3+i*.48
 cyl(x,.73,2.28,.215,.44,white,.215,14,[PI/2,0,0])
 cyl(x,.73,2.52,.151,.04,glass,.151,14,[PI/2,0,0])
 box(x,.61,2.3,.43,.23,.45,white)
}
function pylon(x,z,h){
 function corner(t,i,j){return [x+i*(.48-.4*t),Y+h*t,z+j*(.39-.33*t)]}
 for(const i of [-1,1])for(const j of [-1,1]){
 bar(corner(0,i,j),corner(1,i,j),.061,steel)
 for(let k=0;k<5;k++){
  bar(corner(k/5,i,j),corner((k+1)/5,-i,j),.029,steel)
  bar(corner(k/5,i,j),corner((k+1)/5,i,-j),.029,steel)
 }
 }
 for(let k=0;k<3;k++){
 const y=Y+h*(.57+k*.18),l=.86-k*.07
 box(x,y,z,2*l,.06,.09,steel)
 for(const i of [-1,1]){
 bar([x,y+.3,z],[x+l*i,y,z],.04,steel)
 cyl(x+l*i,y-.12,z,.05,.22,0x197681)
 }
 }
}
pylon(8.69,-.67,3.45);pylon(-9.04,-4.63,3.13)
// Exhibition detailing, not an engineering survey.
function rail(x,y,z,w,color=ochre){
 for(const h of [.08,.16])box(x,y+h,z,w,.016,.016,color)
 const n=Math.ceil(w/.24)
 for(let i=0;i<=n;i++)box(x-w/2+w*i/n,y+.08,z,.016,.17,.016,color)
}
function piping(nodes,width,colour){
 for(let i=0;i<nodes.length;i++){
  const pt=nodes[i]
  if(i)bar(nodes[i-1],pt,width,colour)
  piece(ball,colour,...pt,width*.68,width*.68,width*.68)
 }
}
for(const [x,k] of [[-7.9,.84],[-5.52,.84],[-1.95,1],[.52,1],[2.99,1],[5.46,1]]){
 const y=Y+4.1*k,z=k===1?-.66:-.72
 rail(x,y+.04,z+.85*k,1.98*k,white)
 rail(x,y+.04,z-.88*k,1.98*k,steel)
 for(let j=0;j<3;j++){
  const zz=z-.65*k+j*.21
  piping([[x+.76*k,y+.06,zz],[x+1.12*k,y+.06,zz],[x+1.12*k,1.02,zz],[x+.72*k,1.02,zz]],.058,[0x97aeb8,0x6e9fac,0x9dabb5][j])
 }
 for(let level=0;level<3;level++){
  const yy=1.58+level*.83*k
  box(x,yy,z-1.06*k,1.97*k,.075,.28,steel)
  rail(x,yy+.04,z-1.186*k,1.97*k)
  for(let n=-3;n<=3;n++)box(x+n*.265*k,yy+.35,z-1.01*k,.19*k,.18,.05,glass)
 }
 for(const s of [-1,1])for(let j=0;j<11;j++){
  const face=x+s*1.049*k
  box(face,2.89*k,z-.855*k+j*.171*k,.022,2.21*k,.021,0xabc5d1)
 }
 for(let j=0;j<5;j++){
  box(x-.44+j*.218,2.02,2.082,.177,.086,.038,steel)
 }
}
for(const [x,h] of stacks){
 for(const ratio of [.39,.79,.946]){
  const r=.463-ratio*.066
  cyl(x,Y+h*ratio,-2.85,r+.022,.038,steel,r+.022,24)
  for(let j=0;j<18;j++){
   const pos=i=>[x+r*Math.cos(i*tau/18),Y+h*ratio+.127,-2.85+r*Math.sin(i*tau/18)]
   bar(pos(j),pos(j+1),.015,white)
   if(j%2===0)bar(pos(j),[pos(j)[0],Y+h*ratio,pos(j)[2]],.018,steel)
  }
 }
 for(let j=0;j<3;j++){
  const a=x-.51+j*.47
  piping([[a,1.83,-2.31],[a,2.42,-2.31],[a,2.42,-1.9],[a,1.61,-1.9]],.16,0xaab9c3)
 }
}
for(const x of [8.23,9.17])for(const z of [-4.77,-3.67,-2.56]){
 for(let k=0;k<9;k++)box(x+.428,.68+k*.115,z,.02,.017,.16,navy)
 for(const side of [-1,1])box(x+.428,1.14,z+side*.085,.022,1.25,.021,steel)
}
for(let i=0;i<19;i++){
 const x=-8.68+i*.83
 for(const z of [2.55,3.07])box(x,.533,z,.16,.015,.027,white)
}
for(const x of [-8.5,-1.17,7.38])for(let i=0;i<5;i++)box(x,.539,2.57+i*.127,.293,.011,.068,white)
for(let j=0;j<3;j++){
 const y=1.15+j*.15
 box(-5.89,y,-3.96,6.31,.088,.097,0xb1c6cc)
 for(let i=0;i<14;i++)box(-8.9+i*.456,y,-3.96,.052,.126,.119,steel)
}
for(let i=0;i<4;i++){
 const x=-.56+2.07*i
 for(const z of [-5.54,-3.85])box(x,.782,z,.095,.52,.093,blue)
 bar([x,.94,-5.54],[x,1.8,-4.69],.052,blue)
 bar([x,.94,-3.85],[x,1.8,-4.69],.052,blue)
}
for(let j=0;j<3;j++){
 const x=-9.86+j*.25
 for(let k=0;k<8;k++)piece(ball,pick([0x8f9b96,0xb6bcb7,0x738486]),x+rand()*.16,.14,-6.23-k*.084,.142,.16,.125)
}

flush()
// The cranes, holds and cables are authored together in pier coordinates.
const pier=new T.Group()
pier.position.set(1.74,0,-4)
pier.scale.z=-1
scene.add(pier)
const portX=x=>pier.position.x+x, portZ=z=>pier.position.z-z
// Pier, unloading cranes and mooring bollards
for(let i=0;i<18;i++){
 const x=-9.3+i*.46
 for(const z of [4.1,4.8])cyl(x,.25,z,.066,.51,steel)
 box(x,.31,4.87,.15,.4,.09,navy)
 box(x,.52,4.88,.36,.052,.05,i%2?navy:ochre)
}
box(-5.4,.461,4.33,8.36,.15,1.08,steel)
box(-5.4,.53,4.33,8.4,.06,1.07,0xdfd8c7)
for(let i=0;i<2;i++)box(-5.4,.58,4.04+i*.57,8.2,.035,.05,navy)
function crane(x,z){
 for(let i of [-1,1]){
 for(const j of [-1,1])bar([x+i*.36,.57,z+j*.32],[x+i*.23,1.57,z+j*.21],.102,ochre)
 box(x+i*.36,.655,z,.14,.15,.9,navy)
 bar([x+i*.36,.69,z-.32],[x-i*.25,1.57,z-.22],.043,ochre)
 }
 box(x,1.58,z,.83,.19,.78,ochre)
 box(x,1.84,z-.27,.68,.42,.67,ochre)
 box(x+.24,1.88,z+.21,.35,.31,.38,glass)
 box(x+.24,2.06,z+.21,.4,.08,.44,white)
 for(const i of [-1,1]){
 const a=x+i*.175
 bar([a,1.8,z],[a,2.99,z-.16],.085,ochre)
 bar([a,2.95,z-.16],[a,1.82,z-.64],.072,ochre)
 bar([a,2.93,z-.16],[a,2.77,z+1.95],.022,navy)
 bar([a,1.87,z],[a,2.67,z+2.03],.085,ochre)
 bar([a,2.08,z],[a,2.86,z+2.03],.054,ochre)
 for(let k=0;k<8;k++)bar([a,1.89+k*.1+.18*(k%2),z+k*.25],[a,1.99+k*.1+.18*((k+1)%2),z+(k+1)*.25],.036,ochre)
 }
}
crane(-6.63,4.32);crane(-3.92,4.32)
function hull(x,z,l,w,h,color){
 const s=new T.Shape()
 s.moveTo(-l*.5,-w*.34);s.lineTo(-l*.427,-w*.5);s.lineTo(l*.32,-w*.5);s.quadraticCurveTo(l*.48,-w*.45,l*.51,0)
 s.quadraticCurveTo(l*.48,w*.45,l*.32,w*.5);s.lineTo(-l*.427,w*.5);s.lineTo(-l*.5,w*.34);s.closePath()
 for(const [y,depth,c] of [[.04,h*.32,0xc44930],[h*.32+.04,h*.67,color],[h+.04,.038,0xd8cfb2]]){
 piece(new T.ExtrudeGeometry(s,{depth,bevelEnabled:false,curveSegments:6}),c,x,y,z,1,1,1,[-PI/2,0,0])
 }
}
hull(-5.46,6.23,7.72,1.52,.63,0x193850)
for(let i=0;i<4;i++){
 const x=-6.96+1.17*i
 box(x,.78,6.23,1.08,.17,1.13,0xb66236)
 box(x,.87,6.23,.95,.02,1.02,0x283439)
 for(let j=0;j<9;j++)piece(ball,pick([0x252e36,0x374050,0x192836]),x-.28+j%3*.29,.875,5.9+Math.floor(j/3)*.32,.242,.11+rand()*.12,.235)
}
for(let j=0;j<3;j++){
 box(-8.28,.85+j*.233,6.23,.82,.22,1.19,white)
 box(-8.28,.91+j*.233,6.23,.84,.074,1.205,glass)
}
box(-8.28,1.53,6.23,1,.12,1.33,white)
cyl(-8.19,1.91,6.23,.026,.72,navy)
box(-8.19,2.12,6.23,.042,.043,.49,white)
box(-8.88,1.13,6.23,.27,.9,.52,red)
box(-8.88,1.55,6.23,.3,.15,.54,navy)
cyl(-2.34,1.1,6.23,.03,.87,white)
box(-2.34,1.43,6.23,.044,.05,.45,white)
for(let i=0;i<10;i++)box(-8.73+.66*i,.64,6.99,.055,.076,.023,white)
for(let i=0;i<12;i++){
 const x=-8.65+i*.51
 box(x,.823,6.982,.034,.22,.034,white)
}
box(-5.84,.94,6.982,5.64,.032,.036,white)
for(const x of [-6.63,-3.92]){
 rail(x,1.586,4.715,.96,white)
 for(let i=0;i<9;i++)box(x-.37,.68+i*.113,4.61,.144,.015,.03,navy)
 for(const i of [-1,1]){
  box(x+i*.445,1.72,4.33,.033,.2,.77,ochre)
  for(let k=0;k<6;k++)box(x+i*.343,1.87,3.81+k*.039,.025,.205,.015,navy)
  for(let k=0;k<4;k++)cyl(x+i*.35,.648,4.02+k*.2,.078,.072,0x353f4b,.078,10,[0,0,PI/2])
 }
 box(x,2.078,4.08,.76,.025,.69,white)
}
for(const s of [-1,1]){
 const z=6.23+s*.676
 rail(-5.75,.71,z,5.98,white)
 for(let j=0;j<18;j++)box(-8.96+j*.35,.516,6.23+s*.762,.105,.03,.021,white)
 for(let j=0;j<5;j++)box(-8.68+.2*j,1.24,6.23+s*.615,.128,.103,.03,glass)
 box(-8.27,1.05,6.23+s*.593,.8,.075,.136,steel)
 for(let j=0;j<4;j++){
  const x=-6.95+1.17*j
  for(let k=0;k<5;k++)box(x-.457+.228*k,.781,6.23+s*.58,.065,.195,.063,0x914527)
 }
 for(const x of [-8.84,-2.44])cyl(x,.779,6.23+s*.364,.078,.166,ochre,.076,10)
 bar([-2.42,.83,6.23+s*.42],[-1.76,.82,6.23+s*.14],.025,white)
}
box(-8.19,2.282,6.23,.37,.083,.072,white)
cyl(-8.18,2.369,6.23,.032,.101,red)
for(const i of [-1,1])bar([-8.19,2.16,6.23],[-8.56,1.61,6.23+i*.54],.013,navy)
for(let i=0;i<8;i++){
 const x=-8.87+.974*i
 for(let j=0;j<4;j++)box(x+.038*j,.58,4.79,.033,.027,.178,j%2?navy:ochre)
}

flush(pier)
for(let j=0;j<14;j++){
 const x=-8.9+1.32*j
 cyl(x,.85,2.39,.018,.64,steel,.018,6)
 box(x,1.18,2.45,.05,.04,.18,steel)
 lit.push([x,1.17,2.54])
}
for(let i=0;i<8;i++){
 let x=-9.25+i*2.34
 for(const z of [2.36,-5.3])box(x,.549,z,.24,.045,.095,white)
}
flush()
for(const [x,y,z] of lit)cyl(x,y,z,.048,.078,0xff6d33,.048,8)
const lamps=flush(scene,new T.MeshBasicMaterial({color:0xff7530}))
lamps.castShadow=false
for(const [x,y,z] of windows)box(x,y,z,.27,.103,.01,white)
const glow=flush(scene,new T.MeshBasicMaterial({color:0xffdc8b}))
glow.visible=false;glow.castShadow=false
const tug=new T.Group()
hull(0,0,1.93,.73,.33,red)
box(-.18,.56,0,.72,.34,.58,white)
box(-.18,.64,0,.74,.14,.61,glass)
box(-.18,.765,0,.86,.076,.69,white)
cyl(-.28,.977,0,.023,.39,steel)
cyl(-.67,.63,0,.084,.54,ochre)
for(let i=-1;i<=1;i++)for(const j of [-1,1])cyl(i*.45,.32,j*.365,.107,.065,navy,.107,10,[PI/2,0,0])
flush(tug).castShadow=false
scene.add(tug)
for(const [x,z] of [[-.74,.4],[-.9,-.4],[-1.31,.31],[-1.62,-.25]])box(x,.046,z,.52,.017,.043,0xe4fbef,[0,z<0?-.17:.17,0])
flush(tug).castShadow=false
// Small harbor tug runs along the outside of the quay.
const pilot=tug.clone()
pilot.scale.setScalar(.69)
scene.add(pilot)
const hoists=[]
for(const x of [-6.63,-3.92]){
 box(0,0,0,.48,.21,.14,ochre)
 const trolley=flush(pier)
 cyl(0,-.5,0,.021,1,navy)
 const cable=flush(pier)
 cyl(0,0,0,.162,.22,0x374759,.071,8)
 const grab=flush(pier)
 for(const part of [trolley,cable,grab]){part.position.x=x;part.castShadow=false}
 // Three short showers of coal fall into the receiving hopper.
 const streams=[]
 for(let j=0;j<3;j++){
  for(let k=0;k<12;k++)piece(ball,k%2?0x303844:0x1f272f,rand()*.17-.085,-rand()*.16,rand()*.13-.065,.031,.039,.038)
  const stream=flush(pier)
  stream.castShadow=false
  streams.push(stream)
 }
 cyl(x,.834,4.64,.198,.465,navy,.319,8)
 cyl(x,1.071,4.64,.327,.045,ochre,.327,8)
 cyl(x,1.099,4.64,.289,.018,0x292f35,.289,8)
 flush(pier)
 hoists.push({trolley,cable,grab,streams})
}
// Feathered, drifting plumes. The transparent billboards never cast a shadow.
const haze=texture((ctx,w,h)=>{
 const g=ctx.createRadialGradient(w/2,h/2,0,w/2,h/2,w/2)
 g.addColorStop(0,'#fff');g.addColorStop(.44,'#ffffffe8');g.addColorStop(1,'#ffffff00')
 ctx.fillStyle=g;ctx.fillRect(0,0,w,h)
},64,64)
const plumes=[]
for(const [index,[x,h]] of stacks.entries()){
 for(let j=0;j<10;j++){
  const cloud=plane(x,h+Y,-2.85,1,1,haze)
  cloud.userData.keepColor=true;cloud.material.color.set(j%3?0xbbc4cc:0xf8f9f7)
  plumes.push({cloud,x,h,seed:index*.17+j*.1})
 }
}
const halos=[]
for(const [x,y,z] of lit){
 if(y>4&&x<0)continue
 const radius=y>4 ? .44 : .94
 const halo=plane(x,y,z,radius,radius,haze)
 halo.material.color.set(y>4?0xff713e:0xffb341)
 halo.material.blending=T.AdditiveBlending
 halo.material.opacity=.36
 halo.userData.keepColor=true;halos.push(halo)
}
for(const x of [-6.63,-3.92]){
 for(const z of [4.45,6.32]){
  box(portX(x),2.64,portZ(z),.288,.08,.158,white)
  const halo=plane(portX(x),2.59,portZ(z),1.62,1.62,haze)
  halo.material.color.set(0xffc361)
  halo.material.blending=T.AdditiveBlending
  halo.material.opacity=.49
  halo.userData.keepColor=true;halos.push(halo)
 }
}
for(let i=0;i<4;i++){
 const x=-1.95+i*2.47
 for(let j=0;j<4;j++)for(let k=0;k<3;k++){
  if((i+j+2*k)%3) box(x-.582+.39*j,2.32+k*.41,.423,.291,.26,.024,white)
 }
}
const worklights=flush(scene,new T.MeshBasicMaterial({color:0xffcd68}))
worklights.castShadow=false
let workTime=0, lastLift=-1, lastHarborFrame=null
document.addEventListener('visibilitychange',()=>{lastHarborFrame=null})
const unloading=$('#unload')
function activity(period){
 const active=period!==2
 worklights.visible=period===1
 for(const halo of halos)halo.visible=period===1
 for(const bird of birds)bird.visible=active
 for(const ship of [tug,pilot])ship.children[1].visible=active
 for(const {cloud} of plumes)cloud.visible=active
}
function harbor(period,now){
 // Use elapsed time for the machinery. Camera easing has a separate capped step.
 const dt=lastHarborFrame===null?0:now-lastHarborFrame
 lastHarborFrame=now
 const working=period!==2
 if(working)workTime+=dt*.001*(period===0?1.23:.89)
 const t=workTime
 // The grab leaves the ship at phase zero and empties halfway through a sweep.
 const lift=Math.floor(t*1.04/tau)
 const offset=(t*1.04%tau)/(1.04*1.23)
 if(period===0 && lift!==lastLift && !$('#music').paused && offset<1.85){
  lastLift=lift
  unloading.currentTime=offset
  unloading.play().catch(()=>{})
 }
 // No activity at night. Keep the vessels in place but remove their wakes.
 const a=t*.456
 tug.position.set(5.16+3.55*Math.sin(a),working ? .014*Math.sin(2*t):0,-9.78+.695*Math.cos(a))
 tug.rotation.y=Math.atan2(.695*Math.sin(a),3.55*Math.cos(a))
 tug.rotation.x=working ? .026*Math.sin(t*1.6):0
 const b=t*.416+.64
 pilot.position.set(10.37+.2*Math.cos(b),working ? .012*Math.cos(2*t):0,-1.29+4.63*Math.sin(b))
 pilot.rotation.y=Math.atan2(-4.63*Math.cos(b),-.2*Math.sin(b))
 for(const [i,{trolley,cable,grab,streams}] of hoists.entries()){
  const cycle=t*1.04+PI*i
  const away=.5-.5*Math.cos(cycle)
  const height=2.78-.656*away, z=6.32-1.638*away
  const length=.57+.97*Math.pow(Math.max(0,Math.cos(cycle)),3)
  trolley.position.set(trolley.position.x,height,z)
  cable.position.set(cable.position.x,height,z)
  cable.scale.y=length
  grab.position.set(grab.position.x,height-length,z)
  streams.forEach((stream,j)=>{
   const u=((cycle%tau)-2.78-j*.208)/.49
   stream.visible=working && u>=0 && u<1
   if(stream.visible)stream.position.set(grab.position.x,1.454-.35*u*u,z)
  })
 }
 if(!working)return
 for(const {cloud,x,h,seed} of plumes){
  const progress=(seed+.255*t)%1
  cloud.position.set(x+1.78*progress**1.55+.085*Math.sin(t*2+seed*9),h+Y+.175+progress*1.8,-2.85-progress*.228)
  cloud.quaternion.copy(camera.quaternion)
  cloud.scale.setScalar(.42+1.065*progress)
  cloud.material.opacity=.57*(1-progress**1.7)*Math.min(1,progress*17)*(period===1 ? .59:1)
 }
 for(const halo of halos)halo.quaternion.copy(camera.quaternion)
}

const birds=[]
for(let i=0;i<5;i++){
 const g=new T.Group()
 for(let j of [-1,1]){
 bar([0,0,0],[.03,.11,.18*j],.052,white,.095)
 bar([.03,.11,.18*j],[-.03,.058,.34*j],.042,0x556574,.063)
 }
 flush(g).castShadow=false;scene.add(g);birds.push(g)
}
const start={angle:.47,tilt:.61,zoom:.959,x:0,y:1.31,z:-2.5,pan:0}
const state={...start},goal={...start}
let spinning=false,focusPoint=null,last=0,orbitStart=start.angle
const dot=$('#point')
function resize(){
 renderer.setPixelRatio(Math.min(devicePixelRatio,1.75,2300/viewport.clientWidth))
 renderer.setSize(viewport.clientWidth,viewport.clientHeight)

}
new ResizeObserver(resize).observe(viewport);resize()
function spin(value){
 spinning=value;$('#spin').setAttribute('aria-pressed',String(value))
}
function home(){
 spin(true)
 focusPoint=null
 dot.hidden=true
 Object.assign(goal,start)
 goal.angle+=Math.round((state.angle-start.angle)/tau)*tau
 orbitStart=goal.angle
}
function focus([x,y,z,a,tilt,zoom]){
 spin(false)
 focusPoint=V(x,y,z)
 dot.hidden=false
 Object.assign(goal,{x,y,z,angle:a+Math.round((state.angle-a)/tau)*tau,tilt,zoom,pan:1})
}
const ui=attachScene({
 home,focus,
 orbit(fraction){goal.angle=orbitStart+tau*fraction},
 spin:()=>spin(!spinning),play:()=>{if($('#auto').getAttribute('aria-pressed')!=='true')$('#auto').click()},
 overview(){home();spin(false);Object.assign(goal,{tilt:1.07,angle:Math.round(state.angle/tau)*tau,zoom:1.06})}
})
spin(true)
const updatePlayback=installPlayback({
 activity, lighting:skyLights(T,{scene,renderer,sun,hemi,glow,water,lamps})
})
const clamp=(a,min,max)=>Math.max(min,Math.min(max,a))
function zoom(amount){spin(false);goal.zoom=clamp(goal.zoom*amount,.7,4.25);ui.cancelSpots()}
$('#plus').onclick=()=>zoom(1.24)
$('#minus').onclick=()=>zoom(1/1.24)
const touches=new Map()
canvas.onpointerdown=e=>{
 canvas.setPointerCapture(e.pointerId);touches.set(e.pointerId,e)
}
canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=e=>touches.delete(e.pointerId)
canvas.onpointermove=e=>{
 const p=touches.get(e.pointerId);if(!p)return

 if(touches.size===1 && Math.hypot(e.clientX-p.clientX,e.clientY-p.clientY)<3)return
 ui.cancelSpots();spin(false)
 if(touches.size===1){
  goal.angle-=(e.clientX-p.clientX)*.006
  goal.tilt=clamp(goal.tilt+(e.clientY-p.clientY)*.005,.13,1.42)
 }else{
  const b=Array.from(touches.values()).find(v=>v!==p)
  const dist=v=>Math.max(1,Math.hypot(v.clientX-b.clientX,v.clientY-b.clientY))
  zoom(dist(e)/dist(p))
 }
 touches.set(e.pointerId,e)
}
canvas.onwheel=e=>{e.preventDefault();zoom(Math.exp(-e.deltaY*.0012));}

function frame(now){
 requestAnimationFrame(frame)
 if(document.hidden || now-last<30)return
 const period=updatePlayback(now)
 const dt=Math.min(120,now-last);last=now
 if(spinning && !ui.guided())goal.angle+=dt*.000059

 const k=1-Math.exp(-dt/(touches.size?44:145))
 for(const key in state)state[key]+=(goal[key]-state[key])*k
 const {angle:a,tilt:b,zoom:scale,x,y,z,pan}=state
 const aspect=viewport.clientWidth/viewport.clientHeight
 const half=Math.max(11.1,15.5/aspect,3.65+12.7*Math.sin(b))/scale
 const portrait=matchMedia('(orientation: portrait)').matches
 const dx=portrait?0:-half*aspect*pan*.37,dy=portrait?-.43*half*pan:half*.015
 camera.left=-half*aspect+dx;camera.right=half*aspect+dx
 camera.top=half+dy;camera.bottom=-half+dy;camera.updateProjectionMatrix()
 camera.position.set(x+44*Math.sin(a)*Math.cos(b),y+44*Math.sin(b),z+44*Math.cos(a)*Math.cos(b))
 camera.lookAt(x,y,z);camera.updateMatrixWorld()
 if(!$('#spots').hidden){
  const buttons=$('#spots').children
  ui.places.forEach(([x,y,z],i)=>{
   const p=V(x,y,z).project(camera)
   buttons[i].style.left=(1+p.x)*50+'%'
   buttons[i].style.top=(1-p.y)*50+'%'
  })
 }
 if(focusPoint){
  const p=focusPoint.clone().project(camera)
  dot.style.left=(p.x+1)*50+'%';dot.style.top=(1-p.y)*50+'%'
 }
 const t=workTime
 water.material.map.offset.x=.005*Math.sin(.75*t)
 water.material.map.offset.y=.004*Math.cos(.47*t)
 harbor(period,now)
 birds.forEach((g,i)=>{
  const a=t*.135+i*.13
  g.position.set(6.5+3.25*Math.sin(a+i*.21),6.62+.34*Math.sin(t*.7+i),-3.75+1.45*Math.cos(a)+i*.46)
  g.rotation.y=a+.8;g.rotation.x=.34*Math.cos(a+i)
 })
 renderer.render(scene,camera)
 if(!$('#wait').hidden)$('#wait').hidden=true
}
requestAnimationFrame(frame)

import {installPlayback, skyLights} from '../ambience/playback.js'
import * as T from '../dangjin/three.js'
const $=s=>document.querySelector(s), PI=Math.PI, tau=2*PI,V=(...a)=>new T.Vector3(...a)
const scene=new T.Scene(), camera=new T.OrthographicCamera(-16,16,9,-9,.1,150)
const renderer=new T.WebGLRenderer({alpha:true,antialias:true,powerPreference:'high-performance'})
renderer.shadowMap.enabled=true
renderer.shadowMap.type=T.PCFSoftShadowMap
renderer.shadowMap.autoUpdate=false
renderer.shadowMap.needsUpdate=true
const canvas=renderer.domElement
document.body.prepend(canvas)
const hemi=new T.HemisphereLight(0xfffaff,0xbac8e0,1.85)
const sun=new T.DirectionalLight(0xfff1d7,2.28)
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
 piece(new T.ExtrudeGeometry(s,{depth:h,bevelThickness:.035,bevelSize:.034,bevelSegments:2,curveSegments:8}),color,0,y,0,1,1,1,[-PI/2,0,0])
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
const baseShadow=plane(.4,-.88,.45,32,22,shadow,true)
baseShadow.material.opacity=.55
// Miniature campus, oriented as seen from the main gate. Two play areas and
// the curved eastern paths follow the public aerial view. Equipment is illustrative.
// The grade change between the main building and playing field is compressed.
const gold=0xffb326,cream=0xfff2cb,roof=0x4fb19a,trim=0x187977,brick=0xb6664e
const dark=0x294448,pale=0xb9e0db,sand=0xe3bc80,leaf=0x53853e
const sphere=new T.SphereGeometry(1,10,8)
const oval=(x,y,z,w,h,d,c)=>piece(sphere,c,x,y,z,w,h,d)
const low=(x,y,z,w,h,d,c)=>piece(ball,c,x,y,z,w,h,d,[0,rand()*3,0])
const textSign=(text,color,bg,px=100)=>texture((ctx,w,h)=>{
 if(bg){ctx.fillStyle=bg;ctx.fillRect(0,0,w,h)}
 ctx.font='900 '+px+'px "Noto Sans CJK KR",sans-serif';ctx.textAlign='center';ctx.textBaseline='middle'
 ctx.fillStyle=color;ctx.fillText(text,w/2,h/2,w*.98)
},768,144)
function line(x,y,z,x2,z2,width=.03,c=white){bar([x,y,z],[x2,y,z2],width,c)}
function frameRect(x,z,w,d,y=.117,c=white){
 for(const a of [-1,1]){
  line(x-w/2,y,z+a*d/2,x+w/2,z+a*d/2,.032,c)
  line(x+a*w/2,y,z-d/2,x+a*w/2,z+d/2,.032,c)
 }
}
slab(22,.37,15,-.79,.62,0x335951)
slab(22.04,.05,15.04,-.39,.62,0xf1cb70)
slab(22,.23,15,-.31,.62,0xb08358)
slab(22,.11,15,-.06,.62,0x92bd59)
box(0,.087,6.58,21.91,.025,1.19,asphalt)
box(0,.094,5.8,21.94,.048,.43,concrete)
for(let i=-21;i<=21;i++){
 if(i<1||i>5)box(i*.5,.102,6.6,.31,.009,.037,0xffe391)
 box(i*.5,.12,5.999,.47,.047,.052,white)
}
for(let i=0;i<8;i++)box(.45+i*.321,.11,6.58,.183,.009,1.04,white)
box(1.48,.098,5.13,2.58,.035,1.04,0xe4d8bf)
box(.08,.24,-4.61,19.98,.36,5.19,0xb8906a)
box(.08,.416,-4.61,20.02,.073,5.19,grass)
box(.07,.46,-4.33,18.66,.065,3.56,concrete)
box(1.42,.085,1.43,15.88,.032,6.9,sand)
// Sand with tiny accents and field lines
for(let i=0;i<250;i++)box(rand()*15.6-6.42,.103,rand()*6.79-1.98,.03+rand()*.08,.002,.022,pick([0xeecf9d,0xcfa970,0xd5ac75]))
const cx=.84,cz=.71
frameRect(cx,cz,10.96,4.23)
line(cx,.115,cz-2.115,cx,cz+2.115)
function ring(x,z,r,c){
 for(let i=0;i<44;i++){
 const a=i*tau/44,b=(i+1)*tau/44
 line(x+r*Math.cos(a),.116,z+r*Math.sin(a),x+r*Math.cos(b),z+r*Math.sin(b),.03,c)
 }
}
ring(cx,cz,.94,white)
cyl(cx,.119,cz,.087,.012,white)
for(const a of [-1,1]){
 const x=cx+5.48*a
 frameRect(x-a*.59,cz,1.18,2.98)
 for(const j of [-1,1]){
  const z=cz+j*.89
  box(x,.59,z,.064,.97,.064,white)
  bar([x,.975,z],[x+a*.57,.12,z],.045,white)
  line(x,.13,z,x+a*.57,z,.042)
 }
 box(x,1.08,cz,.061,.064,1.85,white)
 box(x+a*.57,.135,cz,.035,.03,1.84,white)
 for(let i=0;i<13;i++){
  const z=cz-.867+i*.145
  bar([x,1.05,z],[x+a*.56,.14,z],.013,white)
 }
 for(let i=0;i<7;i++)box(x+a*.08*i,1.04-i*.13,cz,.015,.012,1.75,white)
}
// Classroom windows have individual frames, transoms, and alternating reflected panes.
function win(x,y,z,w,h,cols=4,side=1){
 box(x,y,z,w+.053,h+.05,.045,white)
 for(let j=0;j<cols;j++){
  const xx=x+w*((j+.5)/cols-.5)
  box(xx,y,z+.027*side,w/cols-.022,h-.025,.026,pick([0x34677e,0x427892,0x55879d,0x639caf]))
  if(rand()>.35)windows.push([xx,y,z+.042*side,w/cols-.025,h-.043])
 }
 box(x,y+.2*h,z+.054*side,w,.025,.035,white)
 box(x,y-h/2,z+.046*side,w+.089,.043,.094,cream)
}
const X=.33,F=-3.13
box(X,1.834,-4.24,17.02,2.67,2.21,cream)
box(X,.624,-4.24,17.11,.245,2.28,brick)
box(X,1.866,-4.24,17.12,.41,2.26,gold)
box(X,3.155,-4.24,17.24,.165,2.36,white)
box(X,3.25,-4.24,17.08,.055,2.19,roof)
for(let a of [-1,1]){
 box(X+8.51*a,3.29,-4.24,.1,.136,2.34,white)
 box(X,3.292,-4.24+a*1.13,17.12,.128,.075,white)
 for(let j=0;j<2;j++)for(let k=0;k<4;k++){
  const z=-4.88+k*.43
  box(X+a*8.53,1.18+j*1.22,z,.03,.66,.35,glass)
  box(X+a*8.55,1.33+j*1.22,z,.034,.037,.36,white)
 }
}
for(let i=-7;i<=7;i++){
 const x=X+i*1.113
 for(let j=0;j<2;j++){
  if(j||Math.abs(i)>1)win(x,1.212+j*1.213,F,.947,.746)
  win(x,1.26+j*1.139,-5.356,.883,.59,3,-1)
 }
 box(x-.547,1.83,F+.028,.08,2.46,.11,i%4===0?white:cream)
 box(x,2.978,F+.024,.99,.101,.075,gold)
}
for(let i=0;i<4;i++){
 const x=-6.6+i*4.54
 box(x,3.41,-4.79,1.15,.31,.52,white)
 box(x,3.586,-4.79,1.25,.05,.62,0x518f91)
 for(let k=0;k<6;k++)box(x-.44+k*.17,3.416,-4.513,.077,.175,.021,steel)
}
// Rear wing and connecting corridors
box(.84,1.66,-6.43,12.84,2.34,1.19,wall)
box(.84,2.87,-6.43,13.01,.155,1.27,roof)
for(let i=0;i<11;i++)for(const y of [1.15,2.25])win(-4.82+i*1.12,y,-7.04,.89,.51,3,-1)
for(const x of [-4.5,5.45]){
 box(x,1.91,-5.68,1.25,2.81,1.19,white)
 box(x,3.347,-5.68,1.4,.122,1.21,trim)
}
box(X,1.092,F+.05,2.94,1.166,.257,0x296466)
for(let i=-2;i<=2;i++)win(X+i*.51,1.104,F+.185,.441,1.064,2)
for(const i of [-1,1])box(X+1.425*i,1.19,-2.59,.158,1.37,.19,white)
box(X,1.824,-2.78,3.37,.138,.911,trim)
box(X,1.93,-2.78,3.43,.06,.969,roof)
box(X,3.368,F,3.53,.564,.185,white)
box(X,3.676,F,3.67,.071,.235,trim)
plane(X,3.373,F+.099,3.23,.567,textSign('삼 봉 초 등 학 교','#125459',null,102))
for(let i=0;i<4;i++)box(X,.15+i*.109,-1.44-i*.17,2.57,.117,.37,0xd9d5c4)
for(let a of [-1,1])for(let i=0;i<2;i++){
 const x=X+a*1.23
 cyl(x,.42+.29*i,-1.48-i*.49,.02,.49,steel)
 if(!i)bar([x,.66,-1.48],[x,.95,-1.97],.033,steel)
}
// National flag and gold finial
const pole=X-.94
cyl(pole,4.09,-3.69,.022,1.64,white)
oval(pole,4.93,-3.69,.052,.052,.052,ochre)
const flagMap=texture((ctx,w,h)=>{
 ctx.fillStyle='#fff';ctx.fillRect(0,0,w,h)
 ctx.translate(w*.5,h*.5);ctx.scale(h,h)
 const ang=Math.atan2(2,3)
 ctx.rotate(ang)
 ctx.beginPath();ctx.arc(0,0,.25,0,tau);ctx.fillStyle='#074691';ctx.fill()
 ctx.beginPath();ctx.arc(0,0,.25,PI,0);ctx.arc(.125,0,.125,0,PI,true);ctx.arc(-.125,0,.125,0,PI);ctx.fillStyle='#cf163a';ctx.fill()
 ctx.fillStyle='#10192a'
 for(let t=0;t<2;t++){
  for(const s of [-1,1])for(let i=-1;i<=1;i++){
   const x=s*(.455+i*.056)
   const broken=t===0?s>0:s>0?i!==0:i===0
   if(!broken)ctx.fillRect(x-.018,-.125,.036,.25)
   else for(let j of [-1,1])ctx.fillRect(x-.018,j*.069-.056,.036,.112)
  }
  ctx.rotate(-ang*2)
 }
},480,320)
const flag=new T.Mesh(new T.PlaneGeometry(.91,.608,18,3),new T.MeshBasicMaterial({map:flagMap,side:T.DoubleSide}))
flag.position.set(pole+.455,4.55,-3.68);scene.add(flag)
// The arched gym roof, pale green fascias and yellow side walls
const gym=-8.31
box(gym,1.344,.505,3.56,2.48,5.85,wall)
box(gym,.288,.505,3.62,.37,5.89,brick)
box(gym,1.86,.55,3.605,1.165,4.65,0xffbf24)
for(let j=0;j<2;j++)for(let i=0;i<5;i++){
 const z=-1.27+i*.925
 for(const side of [-1,1]){
  const x=gym+side*1.82
  box(x,.92+j*.96,z,.035,.498,.808,glass)
  for(const n of [-1,0,1])box(x+side*.025,.92+j*.96,z+n*.2,.024,.51,.024,white)
  box(x+side*.026,1+j*.96,z,.025,.035,.81,white)
 }
}
for(const z of [-2.41,3.44]){
 box(gym,1.3,z,1.78,2.34,.109,white)
 win(gym,1.7,z+.07,1.68,.49,6)
 win(gym,.684,z+.07,1.41,1.08,4)
}
const arch=new T.Shape()
arch.moveTo(-1.88,0);arch.quadraticCurveTo(0,2.06,1.88,0);arch.closePath()
piece(new T.ExtrudeGeometry(arch,{depth:6.02,bevelEnabled:false,curveSegments:24}),0xe8ede2,gym,2.56,-2.51)
for(let j=0;j<24;j++){
 const p=t=>[gym+3.8*(t-.5),2.6+4.16*t*(1-t),.5]
 bar(p(j/24),p((j+1)/24),.085,j%2?0xf0492d:0xe84129,6.17)
}
for(let side of [-1,1])box(gym+side*1.88,2.55,.5,.17,.169,6.23,0x70bb94)
box(gym,2.565,3.56,3.88,.16,.139,0x73bb94)
// Covered path
for(let k=0;k<11;k++){
 const x=-8.46+k*.38
 box(x,1.644,-2.23,.39,.068,.851,k%2?cream:0xffc233,[.18,0,0])
 if(k%3===0)cyl(x,.956,-1.923,.034,1.272,navy)
}
// Pines, forsythia and the avenue between the field and the main gate
const trunks=0x865433,greenery=[0x286044,0x39814b,0x3d924d,0x5b9c45]
const leaves=[0xfaaab1,0xffced0,0xffe4dd,0x8abc43,0x64aa49,0xafd349]
const flowers=[0xffde1c,0xffbf08,0xffe65b]
function pine(x,y,z,s=1){
 cyl(x,y+.57*s,z,.082*s,s*1.15,trunks,.044*s,7)
 for(let i=0;i<4;i++){
  let a=i*2+.12,q=x+Math.cos(a)*s*.33,r=z+Math.sin(a)*s*.28
  bar([x,y+.47*s,z],[q,y+.87*s,r],.055*s,trunks)
  low(q,y+.85*s,r,.49*s,.349*s,.394*s,pick(greenery))
 }
 low(x,y+1.28*s,z,.67*s,.5*s,.56*s,0x347f47)
 low(x+.14*s,y+1.48*s,z,.46*s,.23*s,.47*s,0x579344)
}
function tree(x,y,z,s,pink){
 const col=pink?0:3
 cyl(x,y+.52*s,z,.102*s,1.05*s,trunks,.069*s,7)
 for(let j=0;j<5;j++){
  const a=j*2.39,xx=x+.34*s*Math.sin(a),zz=z+.37*s*Math.cos(a),yy=y+(1.08+j*.11)*s
  bar([x,y+.55*s,z],[xx,yy,zz],.065*s,trunks)
  low(xx,yy,zz,s*.55,s*.6,s*.54,leaves[col+Math.floor(rand()*3)])
 }
 low(x,y+1.74*s,z,.61*s,.53*s,.61*s,leaves[col+2])
}
function hedge(x,y,z,s,flower){
 low(x,y+.144*s,z,.38*s,.338*s,.314*s,pick(greenery))
 if(flower)for(let i=0;i<9;i++){
  low(x+(rand()-.5)*.53*s,y+(.19+rand()*.19)*s,z+rand()*.27*s,.103*s,.117*s,.112*s,pick(flowers))
 }
}
for(let i=-5;i<=5;i++)if(i)pine(X+i*1.55,.456,-2.55,.49+rand()*.21)
for(let i=-15;i<=15;i++)if(Math.abs(i)>2)hedge(X+i*.529,.442,-2.218,.88,Math.abs(i)%3!==0)
for(let side of [-1,1]){
 for(let j=0;j<20;j++){
  const z=-6.64+j*.63
  if(side>0||z<-2.64||z>3.62)hedge(side*10.4,z<-2?.42:.096,z,1.18,j%4===0)
  box(side*10.69,.388,z,.059,.56,.645,0x708c62)
 }
}
for(let i=0;i<9;i++){
 const z=-6.22+i*1.315
 const s=.97+rand()*.49
 if(i===0)pine(-7.52,.451,z,.55)
 if(i%2)pine(9.91,z<-2?.45:.1,z,s)
 else tree(9.93,z<-2?.45:.1,z,s*.91,i%4===0)
}
for(let i=0;i<12;i++){
 const x=-10.02+i*1.727
 if(Math.abs(x-1.5)<1.71 || x>2.9 && x<9)continue
 tree(x,.09,5.101,(.715+.31*rand())*(i>=2&&i<=4 ? .41:1),i%3!==1)
}
for(let i=0;i<37;i++){
 const x=-10.44+i*.579
 if(Math.abs(x-1.51)<1.38)continue
 hedge(x,.09,5.414,.96,i%6>2)
 box(x,.198,5.6,.59,.201,.109,brick)
 cyl(x,.499,5.605,.031,.58,trim)
 box(x,.74,5.601,.595,.045,.04,trim)
 for(let j=-1;j<=1;j+=2)box(x+.18*j,.513,5.605,.025,.44,.025,trim)
}
for(let i=0;i<7;i++){
 const x=-5.8+i*.31
 hedge(x,.09,4.083,.94,true)
}
for(const x of [.06,2.94]){
 box(x,.713,5.58,.445,1.21,.475,brick)
 for(let i=0;i<7;i++)box(x,.226+i*.155,5.58,.45,.012,.48,0xe19d77)
 box(x,1.344,5.58,.556,.118,.56,cream)
 box(x,1.465,5.58,.24,.165,.24,0xffebb1)
 box(x,1.576,5.58,.32,.052,.31,trim)
 lit.push([x,1.463,5.58])
}
box(4.12,.61,5.615,2.17,.862,.256,white)
box(4.12,1.039,5.615,2.19,.119,.29,trim)
plane(4.12,.626,5.756,2,.421,textSign('삼봉초등학교','#124b4b',null,124))
for(let i=0;i<2;i++){
 const z=-.83+1.88*i
 for(let j=0;j<3;j++)box(8.86+j*.1,.334,z,.081,.048,1.03,0xb66a35)
 for(const side of [-1,1])box(8.971,.21,z+side*.397,.33,.239,.068,navy)
 for(let k=0;k<2;k++)box(9.096,.46+.103*k,z,.052,.09,1.03,0xc47131)
}
// A friendly yellow school bus and stop markings, added for scale
const bx=-4.325,bz=6.55,yellow=0xffb609
box(bx,.653,bz,3.7,.741,.964,yellow)
box(bx-.103,1.068,bz,3.445,.46,.941,yellow)
box(bx-.103,1.324,bz,3.453,.13,.972,0xffd144)
box(bx+.251,1.425,bz,.82,.093,.48,white)
for(const i of [-1,1]){
 const z=bz+.488*i
 box(bx,.598,z,3.61,.071,.02,navy)
 for(let k=0;k<7;k++){
  box(bx-1.55+k*.491,1.026,z,.426,.424,.034,glass)
  box(bx-1.55+k*.491,1.111,z+i*.025,.432,.019,.033,navy)
 }
 for(const j of [-1,1]){
  const x=bx+1.201*j
  cyl(x,.377,z,.273,.136,0x243338,.273,18,[PI/2,0,0])
  cyl(x,.377,z+i*.076,.157,.02,0xa5b8b9,.157,16,[PI/2,0,0])
  cyl(x,.377,z+i*.094,.071,.028,white,.071,12,[PI/2,0,0])
 }
 box(bx+1.871,.727,bz+.359*i,.04,.136,.15,white)
 box(bx+1.739,1.111,bz+i*.552,.077,.148,.089,navy)
}
box(bx+1.645,1.097,bz,.041,.359,.84,0x295468)
box(bx+1.88,.478,bz,.086,.131,1.007,navy)
box(bx+1.882,.687,bz,.046,.192,.331,steel)
plane(bx-.083,.709,bz+.508,1.481,.219,textSign('삼 봉 초 등 학 교','#183e52',null,103))
for(let i=0;i<8;i++){
 const x=-7.61-i*.281
 if(i%2===0)box(x,.106,6.548,.077,.013,.855,white)
}
// Schoolyard miniatures
function child(x,z,color,heading,pose=0,kicking=false){
 const skin=pick([0xf3b988,0xe3a274,0xffca91]),hair=pick([0x392c2e,0x231e22,0x604033])
 const p=(u,v,w=0)=>[x+u*Math.cos(heading)+w*Math.sin(heading),.115+v,z-u*Math.sin(heading)+w*Math.cos(heading)]
 for(const i of [-1,1]){
  let foot=p(i*.075,.042,i*.096*pose),hand=p(i*.166,.239+pose*i*.102,-i*.09*pose)
  if(!kicking||i<0){
  bar(foot,p(i*.058,.242),.075,navy)
  oval(...foot,.053,.039,.068,white)
  }
  bar(p(i*.082,.399),hand,.068,color)
  oval(...hand,.042,.047,.046,skin)
 }
 cyl(x,.453,z,.13,.234,color,.103,9)
 oval(...p(0,.589),.155,.158,.147,skin)
 oval(...p(0,.661,-.026),.17,.128,.17,hair)
 oval(...p(0,.58,-.095),.143,.127,.083,hair)
 for(const i of [-1,1])oval(...p(i*.058,.574,.134),.012,.019,.014,dark)
}
// Court-side speaking platform
for(let i=0;i<6;i++)box(-5.83,.11+i*.08,-.517,.932,.102,.875,concrete)
for(const a of [-1,1])for(const b of [-1,1])cyl(-5.83+a*.413,.986,-.517+b*.413,.03,1.12,white)
box(-5.83,1.531,-.517,1.123,.116,1.167,trim)
// School paths. The curved raised beds follow the right edge of the running lane.
box(1.45,.114,4.27,.85,.031,2.66,cream)
box(5.3,.12,3.05,8.55,.037,.31,cream)
box(8.45,.12,.4,.53,.036,5.12,cream)
for(let j=0;j<3;j++){
 const z=-1.48+j*1.46
 for(let i=0;i<10;i++){
  const at=k=>[7.31+.58*Math.sin(PI*k/10),.142,z+1.46*k/10]
  bar(at(i),at(i+1),.075,cream,.163)
 }
 oval(7.54,.124,z+.72,.393,.088,.57,grass)
 for(let i=-1;i<=1;i++)hedge(7.57,.16,z+.72+i*.29,.53,i!==0)
}
// North-west playground behind the gym. Two blue roofs, link bridge and climbing net.
function tower(x,z,base,color){
 for(const i of [-1,1])for(const j of [-1,1]){
  cyl(x+i*.34,base+.755,z+j*.34,.034,1.51,white)
  box(x+i*.34,base+1.25,z+j*.34,.084,.095,.084,gold)
 }
 box(x,base+.846,z,.79,.091,.79,trim)
 cyl(x,base+1.666,z,.69,.4,color,.04,4,[0,PI/4,0])
 oval(x,base+1.91,z,.071,.072,.071,gold)
}
function chute(x,z,y,direction){
 const point=(u,v,h)=>[x+direction*u+(1-direction)*v,y+h,z+(1-direction)*u-direction*v]
 for(const edge of [-1,0,1]){
  const off=edge*.26,lip=edge===0?0:.074
  const corners=[[.32,.886],[.52,.876],[1.38,.178],[1.56,.116],[1.79,.116]]
  for(let i=1;i<corners.length;i++){
   const [a,h]=corners[i-1],[b,k]=corners[i]
   bar(point(a,off,h+lip),point(b,off,k+lip),edge?.062:direction?.052:.49,edge?0xf06529:0xffd44f,edge?.062:direction?.49:.052)
  }
 }
}
box(-9.35,.45,-5.12,2.28,.14,3.82,0x376575)
box(-9.38,.4,-5.12,2.32,.14,3.87,brick)
for(const z of [-6.27,-4.99]){
 tower(-9.46,z,.52,0x458de3)
 for(const side of [-1,1])box(-9.46+side*.34,1.745,z,.06,.071,.68,gold)
}
chute(-9.46,-4.99,.52,0)
box(-9.46,1.366,-5.63,.64,.074,.65,ochre)
for(const i of [-1,1])box(-9.46+i*.321,1.73,-5.63,.054,.064,.67,white)
for(let i=0;i<=4;i++){
 box(-9.99+.29*i,.98,-3.32,.033,.91,.035,white)
 box(-9.41,.54+i*.221,-3.32,1.22,.034,.034,i===4?gold:white)
}
// South-east playground. A sand strip and a separate safety mat by the tree line.
box(3.955,.132,4.125,4.14,.043,1.81,0xeed199)
box(7.77,.121,4.125,3.49,.062,1.81,0x3f7777)
for(let i=0;i<6;i++)for(let j=0;j<3;j++){
 box(6.325+i*.58,.162,3.53+.59*j,.575,.014,.584,(i+j)%2?0x548a82:0x467c79)
}
tower(6.68,4.015,.17,0x1cae95)
chute(6.68,4.015,.17,1)
for(const side of [-1,1]){
 box(6.68,1.38,4.015+side*.34,.7,.066,.074,ochre)
 bar([6.05,.18,4.015+side*.24],[6.33,1.12,4.015+side*.24],.053,red)
 if(side>0)for(let i=0;i<5;i++)box(6.08+i*.052,.28+i*.175,4.015,.09,.055,.48,white)
}
for(let i=0;i<3;i++){
 const x=8.61+i*.284
 for(const a of [-1,1])cyl(x,.766,4.04+a*.34,.031,1.21,ochre)
 box(x,1.37,4.04,.066,.076,.76,0x6ed9bd)
}
const swingX=2.696, seesawX=4.64, playZ=4.034
for(const side of [-1,1]){
 const x=swingX+side*.618
 for(const a of [-1,1])bar([x,.158,playZ+a*.51],[x,1.805,playZ],.08,0xdf5531)
 bar([seesawX+side*.29,.157,playZ],[seesawX,.571,playZ],.12,blue)
}
box(swingX,1.804,playZ,1.54,.098,.106,ochre)
const buildings=flush()

function rider(color,turn){
 const person=new T.Group()
 oval(0,.347,0,.147,.158,.145,0xf4b58a)
 oval(0,.428,-.026,.168,.121,.158,0x3b2d2b)
 cyl(0,.143,0,.118,.229,color,.098,9)
 for(const i of [-1,1]){
  oval(i*.056,.349,.139,.013,.016,.013,dark)
  bar([.094*i,.21,0],[.125*i,.135,.123],.064,color)
  oval(.125*i,.135,.129,.042,.046,.042,0xf4b58a)
  bar([.06*i,.039,0],[.06*i,.038,.161],.075,navy)
  bar([.06*i,.041,.161],[.06*i,-.091,.202],.071,navy)
  oval(.06*i,-.091,.217,.048,.04,.066,white)
 }
 flush(person).castShadow=false
 person.rotation.y=turn
 return person
}
const swing=new T.Group(),seesaw=new T.Group(),riders=[]
scene.add(swing,seesaw)
swing.position.set(swingX,1.783,playZ)
seesaw.position.set(seesawX,.581,playZ)
for(const a of [-1,1])cyl(a*.177,-.589,0,.019,1.18,steel)
box(0,-1.18,0,.42,.083,.291,0x146b7e)
flush(swing).castShadow=false
const swinging=rider(0xffc615,0)
swinging.position.y=-1.14
swing.add(swinging);riders.push(swinging)
for(const a of [-1,1]){
 box(a*.99,.054,0,.38,.067,.309,0xe94032)
 cyl(a*.781,.149,0,.024,.228,trim)
 box(a*.781,.258,0,.063,.048,.292,trim)
}
box(0,0,0,2.45,.105,.164,0xffd245)
flush(seesaw).castShadow=false
for(const a of [-1,1]){
 const kid=rider(a===1?0xef4f43:0x388aed,-a*PI/2)
 kid.position.set(a*.98,.085,0)
 seesaw.add(kid);riders.push(kid)
}

const team=new T.Group(),kickers=[]
scene.add(team)
for(const [x,z,c,heading] of [[-.305,1.03,red,1.381],[5.25,1.926,blue,-1.77]]){
 child(0,0,c,0,0,true)
 const kid=new T.Group()
 kid.position.set(x,0,z);kid.rotation.y=heading
 flush(kid)
 bar([.075,0,0],[.075,-.21,0],.072,navy)
 oval(.075,-.204,.025,.054,.047,.086,white)
 const leg=flush(kid)
 leg.position.y=.358
 leg.castShadow=false
 kickers.push(leg);team.add(kid)
}
child(2.53,2.37,0xe35036,-2.712,1)
child(3.55,.33,0x2689de,-.641,.6)
child(-4.19,.78,0xf39732,1.52,.1)
child(5.93,.625,0x2c997a,-1.61,.3)
child(-2.186,-1.098,0xffbb21,1.1,.1)
child(-1.631,-1.15,0x905fb8,-1.1,.31)
flush(team)

const palette=[
 [0x83ad43,0x4f993e,0x7abd52,0x3d974c,0x7fb345,0x9cc64b,0x95c64f,0x49894b,0x5ba941,0xb9cc5d],
 [0xf38431,0xf6b237,0xffc855,0xdb5225,0xefa837,0xd98934,0xb5a14d,0xd98338,0xf3b743,0xf4c734],
 [0xc8d9df,0xf4fbff,0xffffff,0xe5eff7,0xc3d7e0,0xffffff,0xe6f0f7,0x71998b,0x7ba098,0x72968f]
]
// Static scenery shares one geometry. Update just the seasonal vertex colors.
const sources=[...leaves,grass,...flowers,sand,roof]
const colors=buildings.geometry.attributes.color
const spring=colors.array.slice()
const cKey=c=>new T.Color(c).toArray().map(x=>Math.round(x*10000)).join('.')
const keys=new Map(sources.map((c,i)=>[cKey(c),i]))
const substitutions=[]
for(let j=0;j<spring.length;j+=3){
 const key=[0,1,2].map(i=>Math.round(10000*spring[j+i])).join('.')
 if(keys.has(key))substitutions.push([j,keys.get(key)])
}

const seasonColors=[sources,...palette.map((row,i)=>[
 ...row,i===2?0xe8f3fa:sand,i===2?0xe5eff3:roof
])].map(row=>row.map(value=>new T.Color(value)))
const blended=sources.map(()=>new T.Color())
let lastSeason=0
function landscape(index,next,amount){
 const phase=(index+amount)%4
 if(lastSeason===phase)return
 lastSeason=phase
 const from=seasonColors[index],to=seasonColors[next]
 blended.forEach((col,i)=>col.lerpColors(from[i],to[i],amount))
 for(const [offset,id] of substitutions)blended[id].toArray(colors.array,offset)
 colors.needsUpdate=true
 const season = amount < .5 ? index : next
 drifting.visible=season!==1
 mote.color.set([0xffc1cc,0xffffff,0xf1922b,0xffffff][season])
}
for(const [x,y,z,w,h] of windows)box(x,y,z,w,h,.007,0xffe48b)
for(const [x,y,z] of lit)box(x,y,z,.244,.158,.244,white)
const glow=flush(scene,new T.MeshBasicMaterial({color:0xffdc85}))
glow.visible=glow.castShadow=false
const football=new T.Group()
oval(0,0,0,.146,.146,.146,white)
for(const a of [-1,1]){
 for(const p of [[0,0,.135*a],[0,.135*a,0],[.135*a,0,0]])low(...p,.052,.052,.052,navy)
}
flush(football).castShadow=false;scene.add(football)
const ballShadow=plane(0,.148,0,.59,.466,shadow,true)
const doves=[]
for(let i=0;i<3;i++){
 const bird=new T.Group(),wings=[]
 oval(0,0,0,.256,.096,.095,white)
 oval(.175,.068,0,.093,.09,.088,white)
 bar([.235,.068,0],[.315,.05,0],.038,ochre)
 for(let a of [-1,1])oval(.205,.082,.078*a,.015,.014,.014,dark)
 box(-.24,.02,0,.194,.031,.148,white)
 flush(bird).castShadow=false
 for(const a of [-1,1]){
  const wing=new T.Group()
  bar([0,0,0],[-.061,.016,.235*a],.058,white,.189)
  bar([-.06,.016,.231*a],[-.199,-.059,.391*a],.038,white,.109)
  flush(wing).castShadow=false
  bird.add(wing);wings.push(wing)
 }
 doves.push({bird,wings});scene.add(bird)
}
// A light drift of blossom, autumn leaves, or snow above the school grounds.
const drifting=new T.Group()
const mote=new T.MeshBasicMaterial({color:0xffc1cc})
const seeds=[]
for(let i=0;i<54;i++){
 const flake=new T.Mesh(ball,mote)
 const r=.026+rand()*.024
 flake.scale.set(r,r*.55,r)
 const offset=rand()*6
 seeds.push({flake,offset,x:rand()*19-9.5,z:rand()*10-4.65,v:rand()*.22+.24})
 drifting.add(flake)
}
scene.add(drifting)
const stops=[
 ['삼봉초등학교에 오신 것을 환영합니다','충남 당진시 석문면에 자리한 우리 학교예요. 운동장 너머 노란 띠를 두른 본관과 바람에 펄럭이는 태극기를 찾아보세요.',[.31,2.539,-3.07],.12,.224,2.32],
 ['함께 뛰는 운동장','친구에게 공을 건네고, 다시 골대를 향해 달려요. 운동장에서 빨간 옷과 파란 옷을 입은 친구들을 찾아보세요.',[1.32,.56,1.563],.46,.578,1.91],
 ['붉은 지붕 체육관','둥글게 휜 지붕 아래는 함께 몸을 움직이고 장단을 맞추는 공간이에요. 배드민턴을 치고 북을 두드리는 모습을 상상해 보세요.',[-8.24,1.92,1.091],.903,.42,2.34],
 ['체육관 뒤 놀이터','본관 왼쪽 끝에서 체육관 뒤편으로 가면 작은 놀이터가 보여요. 두 개의 파란 지붕과 그물 놀이대를 찾아보세요.',[-9.43,1.18,-5.12],-1.59,.89,3.58],
 ['정문 옆 놀이터','정문에서 오른쪽으로 이어지는 모래 놀이터와 초록색 놀이대를 살펴보세요. 노을이 지면 세 친구가 그네와 시소를 타요.',[5.7,.85,4.04],.09,.71,2.95],
 ['학교의 꽃과 나무','삼봉초의 교화는 개나리, 교목은 소나무예요. 봄을 골라 학교 화단의 노란 개나리와 푸른 소나무를 찾아보세요.',[5.209,.913,-2.26],-.33,.243,3.2],
 ['삼봉의 하늘을 나는 비둘기','우리 학교의 교조는 비둘기예요. 학교 위를 나는 비둘기는 모두 몇 마리일까요? 모형을 돌려 세어 보세요.',[5.469,4.5,.111],.098,.08,2.06]
]
const start={angle:.245,tilt:.705,zoom:1,x:0,y:.35,z:0,pan:0}
const state={...start},goal={...start}
let spinning=false,step=-1,last=0,rest=performance.now()
const panel=$('aside'),dot=$('#point')
function resize(){
 renderer.setPixelRatio(Math.min(devicePixelRatio,1.75,2300/innerWidth))
 renderer.setSize(innerWidth,innerHeight)

}
addEventListener('resize',resize);resize()
function spin(value){
 spinning=value;$('#spin').setAttribute('aria-pressed',String(value))
}
function close(){
 panel.hidden=dot.hidden=true;step=-1;$('#guide').setAttribute('aria-pressed','false')
}
function updateText(){document.body.classList.toggle("zoomed",goal.zoom>1.15)}
function home(){
 close();spin(true)
 Object.assign(goal,start);updateText()
 goal.angle+=Math.round((state.angle-start.angle)/tau)*tau
}
function guide(i){
 spin(false);step=(i+stops.length)%stops.length
 const [title,desc,[x,y,z],a,tilt,zoom]=stops[step]
 Object.assign(goal,{x,y,z,angle:a+Math.round((state.angle-a)/tau)*tau,tilt,zoom,pan:1})
 updateText();panel.hidden=dot.hidden=false
 $('aside small').textContent='학교 둘러보기　0'+(step+1)+' / 0'+stops.length
 $('aside h2').textContent=title;$('aside p').textContent=desc
 $('#forward').textContent=step===stops.length-1?'관람 마치기':'다음　→'
 $('#guide').setAttribute('aria-pressed','true')
}
$('#guide').onclick=()=>step<0?guide(0):home()
$('#back').onclick=()=>guide(step-1)
$('#forward').onclick=()=>step===stops.length-1?home():guide(step+1)
$('#close').onclick=$('#reset').onclick=home
spin(true)
$('#spin').onclick=()=>{if(step>=0)home();else spin(!spinning)}
$('#full').onclick=async()=>{
 try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch{alert('브라우저의 전체 화면 기능을 이용해 주세요.')}
}
const yardViews = [
 ['함께 뛰는 운동장','친구와 패스를 주고받아요. 공을 따라가며 빨간 옷과 파란 옷을 입은 친구들을 찾아보세요.',[2.13,.56,1.563],.46,.578,1.91],
 ['노을이 물든 놀이터','운동장 옆 놀이터에 세 친구가 남았어요. 그네와 시소를 타는 친구들을 찾아보세요.',[4.401,.87,playZ],.079,.63,3.21],
 ['고요한 운동장','아이들이 모두 집으로 돌아갔어요. 별빛 아래 비어 있는 운동장은 내일을 기다립니다.',[1.1,.4,1.46],.18,.62,1.59]
]
function activity(period){
 team.visible=football.visible=ballShadow.visible=period===0
 for(const kid of riders)kid.visible=period===1
 for(const {bird} of doves)bird.visible=period!==2
 if(period!==1)seesaw.rotation.z=swing.rotation.x=0
 stops[1]=yardViews[period]
 if(step===1)guide(1)
 renderer.shadowMap.needsUpdate=true
}
const updatePlayback=installPlayback({
 activity,
 lighting:skyLights(T,{scene,renderer,sun,hemi,glow}), landscape
})
const clamp=(a,min,max)=>Math.max(min,Math.min(max,a))
function zoom(amount){spin(false);goal.zoom=clamp(goal.zoom*amount,.67,3.6);updateText()}
$('#plus').onclick=()=>zoom(1.24)
$('#minus').onclick=()=>zoom(1/1.24)
const touches=new Map()
canvas.onpointerdown=e=>{
 spin(false);canvas.setPointerCapture(e.pointerId);touches.set(e.pointerId,e)
}
canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=e=>touches.delete(e.pointerId)
canvas.onpointermove=e=>{
 const p=touches.get(e.pointerId);if(!p)return
 rest=performance.now()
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
canvas.onwheel=e=>{e.preventDefault();zoom(Math.exp(-e.deltaY*.0012));rest=performance.now()}
window.addEventListener('pointerdown',()=>rest=performance.now())
function frame(now){
 requestAnimationFrame(frame)
 if(document.hidden || now-last<30)return
 const period=updatePlayback(now)
 const dt=Math.min(80,now-last);last=now
 if(spinning)goal.angle+=dt*.000074
 if(!spinning&&!touches.size&&now-rest>90000){home();rest=now}
 const k=1-Math.exp(-dt/(touches.size?44:145))
 for(const key in state)state[key]+=(goal[key]-state[key])*k
 const {angle:a,tilt:b,zoom:scale,x,y,z,pan}=state
 const aspect=innerWidth/innerHeight
 const half=Math.max(10.18,14.8/aspect,2.72+12*Math.sin(b))/scale
 const dx=aspect<1?0:half*aspect*pan*.29,dy=aspect<1?-.27*half*pan:half*.015
 camera.left=-half*aspect+dx;camera.right=half*aspect+dx
 camera.top=half+dy;camera.bottom=-half+dy;camera.updateProjectionMatrix()
 camera.position.set(x+44*Math.sin(a)*Math.cos(b),y+44*Math.sin(b),z+44*Math.cos(a)*Math.cos(b))
 camera.lookAt(x,y,z);camera.updateMatrixWorld()
 if(step>=0){
  const p=V(...stops[step][2]).project(camera)
  dot.style.left=(p.x+1)*50+'%';dot.style.top=(1-p.y)*50+'%'
 }
 const t=now*.001
 for(const {flake,offset,x,z,v} of seeds){
  const y=6-((t*v+offset)%6)
  flake.position.set(x+Math.sin(t*.61+offset)*.37,y,z+.47*Math.cos(t*v+offset))
  flake.rotation.set(2*t+offset,offset,t*.55)
  flake.visible=y>.18
 }
 if(period===1){
  swing.rotation.x=.445*Math.sin(2.67*t)
  seesaw.rotation.z=.207*Math.sin(2.13*t)
 }
 const phase=(t*1.638)%tau
 const u=phase<PI?phase/PI:2-phase/PI
 for(let j=0;j<2;j++){
  const angle=phase-PI*j
  const kick=Math.atan2(Math.sin(angle),Math.cos(angle))
  kickers[j].rotation.x=1.05*Math.exp(-21*kick*kick)-.52*Math.exp(-16*(kick+.45)**2)
 }
 football.position.set(-.039+5.038*u,.264+Math.abs(Math.sin(u*PI*3))*.24*(1-u),1.08+u*.758)
 football.rotation.z=-u*19
 ballShadow.position.x=football.position.x;ballShadow.position.z=football.position.z
 const pos=flag.geometry.attributes.position
 for(let j=0;j<pos.count;j++){
  const s=pos.getX(j)+.455
  pos.setZ(j,s*(.125*Math.sin(8.5*s-t*3.41)+.082*Math.sin(5*s-t*2.139)))
 }
 pos.needsUpdate=true
 doves.forEach(({bird,wings},i)=>{
  const a=t*.192+i*.578
  bird.position.set(5.48+2.1*Math.cos(a)+i*.18,4.69+.26*Math.sin(t*.9+i)+i*.17,.05+1.732*Math.sin(a))
  bird.rotation.y=-a-PI/2;bird.rotation.x=.22
  wings[0].rotation.x=.73*Math.cos(6.04*t+i*.82);wings[1].rotation.x=-wings[0].rotation.x
 })
 renderer.render(scene,camera)
 $('#wait').hidden=true
}
requestAnimationFrame(frame)

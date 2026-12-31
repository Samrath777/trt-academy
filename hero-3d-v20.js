// The TRT infinity symbol as liquid gold, live behind the whole page. Scroll position picks the scene (see scenes()).
import * as THREE from 'three';

const canvas=document.getElementById('gl'),root=document.documentElement,$=q=>document.querySelector(q);
const small=matchMedia('(max-width:900px), (pointer:coarse)').matches;
const reduced=matchMedia('(prefers-reduced-motion:reduce)');
const toggle=document.getElementById('motionToggle');
const animated=()=>!reduced.matches||toggle.getAttribute('aria-pressed')==='true';

const renderer=new THREE.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'high-performance'});
renderer.setPixelRatio(Math.min(devicePixelRatio||1,small?1.5:2));
renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.3;
const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(34,1,.1,60);

// Studio of warm light panels, baked once into the reflections.
{
 const env=new THREE.Scene();env.background=new THREE.Color(0x2a2216);
 const panel=(color,power,w,h,x,y,z)=>{const m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({color:new THREE.Color(color).multiplyScalar(power),side:THREE.DoubleSide}));m.position.set(x,y,z);m.lookAt(0,0,0);env.add(m);};
 panel(0xffffff,10,7,1.4,0,7,2);panel(0xffffff,5,1.2,6,-7,1,4);
 panel(0xfff1cf,4,4,4,7,2,-1);panel(0xffc861,3,5,5,3,-5,4);panel(0xffb84a,2.4,4,3,-6,-4,-2);panel(0xffffff,2.2,5,4,-4,3,-6);panel(0xffe2a3,1.6,3,3,2,2,8);
 const pm=new THREE.PMREMGenerator(renderer);scene.environment=pm.fromScene(env,.03).texture;pm.dispose();
}

const uniforms={uTime:{value:0},uFold:{value:0},uRound:{value:0},uRad:{value:1},uStir:{value:0},uPulse:{value:-9}};
const SEG=small?180:300,RAD=small?20:32;
const geo=new THREE.BufferGeometry();
{
 const pos=[],idx=[];
 for(let i=0;i<=SEG;i++)for(let j=0;j<=RAD;j++)pos.push(i/SEG,j/RAD,0);
 for(let i=0;i<SEG;i++)for(let j=0;j<RAD;j++){const a=i*(RAD+1)+j,b=a+RAD+1;idx.push(a,a+1,b,b,a+1,b+1);}
 geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
 geo.setAttribute('normal',new THREE.Float32BufferAttribute(pos,3));
 geo.setIndex(idx);
}
const mat=new THREE.MeshPhysicalMaterial({color:0xffffff,metalness:1,roughness:.17,clearcoat:1,clearcoatRoughness:.06,envMapIntensity:1.25,side:THREE.DoubleSide});
mat.onBeforeCompile=s=>{
 Object.assign(s.uniforms,uniforms);
 s.vertexShader=s.vertexShader.replace('#include <common>',`#include <common>
 uniform float uTime,uFold,uRound,uRad,uStir,uPulse; varying float vMix; vec3 tubeP;
 vec3 path(float t){
  float s=sin(t),c=cos(t),d=1.+s*s;
  vec3 p=vec3(2.55*c/d,3.0*s*c/d,.42*s);
  float w=smoothstep(.15,-.9,p.x)*uFold*3.14159265;          // fold the left loop over the x axis
  p.yz=vec2(p.y*cos(w)-p.z*sin(w),p.y*sin(w)+p.z*cos(w));
  vec3 ring=vec3(1.75*c,1.75*s,0.);
  return mix(p,ring,uRound);
 }`)
 .replace('#include <beginnormal_vertex>',`
  float t=position.x*6.2831853,v=position.y*6.2831853;
  vec3 c0=path(t),tn=normalize(path(t+.01)-path(t-.01));
  vec3 n1=normalize(cross(tn,vec3(0.,0.,1.)+vec3(1e-4))),n2=cross(tn,n1);
  float ripple=abs(t-3.14159265)-uPulse*4.5;                 // a touch sends a bulge both ways round the loop
  float r=.43*uRad*(1.+(.07+uStir*.16)*sin(t*3.+uTime*1.1)+(.045+uStir*.1)*sin(t*5.-uTime*1.7+v)+.5*exp(-ripple*ripple*5.)*step(0.,uPulse));
  vec3 objectNormal=normalize(cos(v)*n1+sin(v)*n2);
  tubeP=c0+objectNormal*r; vMix=smoothstep(-1.,2.4,c0.x+c0.y*.25);`)
 .replace('#include <begin_vertex>','vec3 transformed=tubeP;');
 s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\n varying float vMix;')
 .replace('#include <color_fragment>','diffuseColor.rgb*=mix(vec3(1.,.64,.17),vec3(1.,.78,.36),vMix);');
};
const tube=new THREE.Mesh(geo,mat);tube.frustumCulled=false;
const group=new THREE.Group();group.add(tube);scene.add(group);

// Loose shiny drops around the symbol.
const N=small?9:15,rnd=(seed=>()=>(seed=(seed*16807)%2147483647)/2147483647)(41);
const drops=new THREE.InstancedMesh(new THREE.SphereGeometry(1,small?20:32,small?14:24),new THREE.MeshPhysicalMaterial({color:0xffffff,metalness:1,roughness:.24,clearcoat:1,envMapIntensity:1.3}),N);
drops.frustumCulled=false;
const palette=[0xf2b233,0xffffff,0xd98f1c,0x3a3529,0xffd878];
const info=Array.from({length:N},(_,i)=>{const a=i/N*Math.PI*2+rnd()*.6,R=2.5+rnd()*1.6;drops.setColorAt(i,new THREE.Color(palette[i%palette.length]));
 return{home:new THREE.Vector3(Math.cos(a)*R*1.15,Math.sin(a)*R*.72,(rnd()-.5)*2.4),ring:i/N*Math.PI*2,size:.07+rnd()*rnd()*.34,sp:.35+rnd()*.5,ph:rnd()*6.28};});
group.add(drops);


// Gold dust: one draw call, moved entirely on the GPU. Scrolling flies the camera through it.
const dust=new THREE.Points(new THREE.BufferGeometry(),new THREE.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{uTravel:{value:0},uDust:{value:1},uPx:{value:1}},
 vertexShader:`uniform float uTravel,uPx;attribute float seed;varying float a;void main(){vec3 p=position;p.z=mod(p.z+uTravel*(.7+seed*.6),14.)-9.;p.x+=sin(uTravel*.5+seed*40.)*.12;vec4 m=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*m;gl_PointSize=min(22.,(7.+seed*16.)*uPx/-m.z);a=smoothstep(-9.,-4.,p.z)*smoothstep(.6,2.5,-m.z)*(.3+seed*.7);}`,
 fragmentShader:`uniform float uDust;varying float a;void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(.95,.74,.32,smoothstep(.5,.12,d)*a*uDust);}`}));
{const n=small?170:420,p=[],sd=[];for(let i=0;i<n;i++){p.push((rnd()-.5)*15,(rnd()-.5)*11,rnd()*14);sd.push(rnd());}
 dust.geometry.setAttribute('position',new THREE.Float32BufferAttribute(p,3));dust.geometry.setAttribute('seed',new THREE.Float32BufferAttribute(sd,1));dust.frustumCulled=false;scene.add(dust);}

const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)),ease=x=>x*x*(3-2*x);
const pointer={x:0,y:0,tx:0,ty:0};
if(matchMedia('(hover:hover) and (pointer:fine)').matches)addEventListener('pointermove',e=>{pointer.tx=e.clientX/innerWidth*2-1;pointer.ty=e.clientY/innerHeight*2-1;},{passive:true});
let pulse=-1;addEventListener('pointerdown',e=>{if(!e.target.closest('header'))pulse=0;},{passive:true});

/* Scenes. x,y: place on screen (-1..1). s: size. fold+round: infinity -> ring. r: tube thickness.
   home/ring/chain/flow: where the drops are. fall: chain broken. dz: drop size. op: visibility. */
const base={x:0,y:0,s:1,fold:0,round:0,r:1,rx:-.12,ry:0,rz:0,home:0,ring:0,chain:0,flow:0,fall:0,dz:1,op:1};
const KEYS=Object.keys(base);
let W=0,H=0,halfW=1,halfH=1,tall=false,frames=[];
function scenes(){
 const Y=scrollY,box=q=>{const b=$(q).getBoundingClientRect();return{top:b.top+Y,h:b.height};};
 const m=box('.market'),v=box('.versus'),g=box('#global-garner'),o=box('#opportunities'),st=box('#start'),end=root.scrollHeight-H,pinned=$('.versus').classList.contains('pinned');
 const at=p=>v.top+(v.h-H)*p,k=(y,p)=>({y,p:{...base,...p}}),t=tall;
 const ring={fold:1,round:1,ring:1,ry:-.3};
 const loop={flow:1,x:t?0:-.5,y:t?.55:0,s:t?.62:.8,op:t?.5:1};
 const f=[k(0,{home:1,y:t?.09:0}),
  k(m.top+(t?H*.04:0),{...ring,x:t?0:.48,y:t?.45:0,s:t?.8:.8}),...(t?[k(m.top+H*.42,{...ring,y:.3,s:.9,op:.22})]:[]),
  k(m.top+m.h-H*(t?1.3:1.12),{...ring,x:t?0:.48,y:t?.1:0,s:t?.9:.86,ry:-.1,op:t?.22:1}),...(t?[k(m.top+m.h-H,{...ring,s:1.3})]:[]),
  k(v.top-H*.42,{...ring,s:6,rx:0,ry:0,rz:.7}),                                    // through the ring
  k(v.top-H*.36,{...ring,s:6,rx:0,ry:0,rz:.7,r:0,dz:0}),k(v.top-H*.35,{r:0,dz:0,chain:1,x:t?0:.5,y:t?.62:0,s:t?.6:.85})];
 if(pinned)f.push(k(at(.02),{r:0,chain:1,dz:1.5,x:t?0:.5,y:t?.62:0,s:t?.6:.85,op:t?.8:1}),k(at(.14),{r:0,chain:1,dz:1.5,x:t?0:.5,y:t?.62:0,s:t?.6:.85,op:t?.8:1}),
  k(at(.33),{r:0,chain:1,fall:1,dz:1.5,x:t?0:.5,y:t?.62:0,s:t?.6:.85,op:t?.8:1}),k(at(.34),{r:0,flow:1,dz:0,...loop}),
  k(at(.45),{...loop,dz:1.2,ry:-.2}),k(at(.63),{...loop,dz:1.2,ry:.35}),
  k(at(.8),{flow:1,s:t?1:1.25,op:.3,rz:.06}),k(at(1),{flow:1,s:t?1.05:1.4,op:.3,rz:-.06}));
 else f.push(k(v.top+v.h*.4,{flow:1,op:.18}),k(v.top+v.h-H,{flow:1,op:.18}));
 f.push(k(g.top-H*.1,{home:1,x:t?.5:.78,y:t?.7:.6,s:.42,op:t?.4:.9,rz:.4}),k(g.top+H*.55,{home:1,x:t?.6:.9,y:.8,s:.4,op:0,rz:.6}),
  k(o.top-H*.55,{home:1,x:.62,y:-.3,s:.5,op:0}),k(o.top,{home:1,x:t?.2:.66,y:t?.55:.1,s:t?.6:.72,op:t?.3:.75}),k(o.top+o.h-H*.75,{home:1,x:t?.2:.66,y:t?.3:-.05,s:t?.6:.72,op:t?.3:.75}),
  k(st.top,{home:1,x:t?.4:.6,y:.55,s:.45,op:t?.35:.9,rz:-.3}),k(st.top+st.h-H*1.02,{home:1,x:.7,y:.6,s:.4,op:t?0:.5,rz:-.4}),
  k(end-H*.12,{flow:1,y:t?.16:.2,s:t?.98:.78,dz:1.2}),k(end,{flow:1,y:t?.16:.2,s:t?1:.82,dz:1.2}));
 frames=f.sort((a,b)=>a.y-b.y);roleTop=o.top;roleEnd=o.top+o.h;
}
let roleTop=0,roleEnd=0;const list=$('.paths');
function target(y){
 let i=0;while(i<frames.length-1&&frames[i+1].y<=y)i++;
 const a=frames[i],b=frames[Math.min(i+1,frames.length-1)],q=ease(b.y>a.y?clamp((y-a.y)/(b.y-a.y)):0),o={};
 for(const n of KEYS)o[n]=a.p[n]+(b.p[n]-a.p[n])*q;
 if(y>roleTop-H*.4&&y<roleEnd-H*.4){                                               // the open role shapes the symbol
  const role=+(list.dataset.role||0);
  if(role===0)Object.assign(o,{fold:1,round:1,home:0,ring:1});
  if(role===1)Object.assign(o,{home:0,flow:1,ry:-.35});
  if(role===2)Object.assign(o,{home:1,dz:1.9,s:o.s*1.22,rz:-.18});
 }
 return o;
}

let pageY=scrollY;addEventListener('scroll',()=>{pageY=scrollY;},{passive:true});   // reading scrollY inside a frame forces a layout
let shown='',half=false,odd=false,travel=100,prevY=scrollY,ratio=renderer.getPixelRatio();
let cur={...base,home:1,s:2.7,op:0,rz:.5},time=0,last=0,raf=0,lastY=scrollY,stir=0;
const o3=new THREE.Object3D(),v=new THREE.Vector3(),tmp=new THREE.Vector3();
function resize(){W=canvas.clientWidth;H=canvas.clientHeight;renderer.setSize(W,H,false);camera.aspect=W/H;tall=camera.aspect<1.05;
 const half=Math.tan(THREE.MathUtils.degToRad(camera.fov/2));
 camera.position.z=Math.max(3.55/(half*camera.aspect),2.75/half);camera.updateProjectionMatrix();
 halfH=half*camera.position.z;halfW=halfH*camera.aspect;scenes();}
function draw(dt){
 const live=animated(),y=live?pageY:0,to=target(y),step=live?1-Math.exp(-dt*7.5):1;
 for(const n of KEYS)cur[n]+=(to[n]-cur[n])*step;
 stir+=(clamp(Math.abs(y-lastY)/70)-stir)*Math.min(1,dt*5);lastY=y;
 if(pulse>=0&&(pulse+=dt)>1.1)pulse=-1;
 const op=cur.op.toFixed(2);if(op!==shown)canvas.style.opacity=shown=op;
 if(cur.op<.01)return;
 uniforms.uTime.value=time;uniforms.uFold.value=cur.fold;uniforms.uRound.value=cur.round;uniforms.uRad.value=cur.r;uniforms.uStir.value=stir;uniforms.uPulse.value=pulse;
 tube.visible=cur.r>.02;travel+=dt*.12+(y-prevY)/H*2.6;prevY=y;dust.material.uniforms.uTravel.value=travel;dust.material.uniforms.uPx.value=ratio*H/420;
 pointer.x+=(pointer.tx-pointer.x)*Math.min(1,dt*4);pointer.y+=(pointer.ty-pointer.y)*Math.min(1,dt*4);
 group.position.set(cur.x*halfW,cur.y*halfH,0);group.scale.setScalar(cur.s);
 const calm=cur.s>2?0:1;
 group.rotation.set(cur.rx+calm*(pointer.y*.16+Math.sin(time*.45)*.05),cur.ry+calm*(pointer.x*.3+Math.sin(time*.35)*.14),cur.rz+Math.sin(time*.25)*.03);
 const sum=cur.home+cur.ring+cur.chain+cur.flow||1;
 for(let i=0;i<N;i++){const d=info[i],u=i/(N-1)-.5;
  v.copy(d.home);v.x+=Math.sin(time*d.sp+d.ph)*.22;v.y+=Math.cos(time*d.sp*.8+d.ph)*.26;v.multiplyScalar(cur.home/sum);
  let a=d.ring+time*.25;v.addScaledVector(tmp.set(2.48*Math.cos(a),2.48*Math.sin(a),0),cur.ring/sum);
  const gone=clamp(cur.fall*1.9-Math.abs(u)*1.6);                                  // the chain breaks in the middle first
  v.addScaledVector(tmp.set(u*4.9*(1+gone*.25),Math.cos(u*3)*.5-.3+Math.sin(time*1.1+i*.7)*.1-gone*gone*6.5,gone*(i%3-1)*.8),cur.chain/sum);
  a=d.ring+time*.75;const sn=Math.sin(a),cs=Math.cos(a),q=1+sn*sn;
  v.addScaledVector(tmp.set(2.55*cs/q,3*sn*cs/q,.42*sn+.62),cur.flow/sum);
  const even=(cur.chain+cur.flow*.8)/sum,size=d.size*(1-even)+(small?.17:.13)*even;
  o3.position.copy(v);o3.scale.setScalar(Math.max(1e-4,size*cur.dz*(1-(cur.ring/sum)*.35)));o3.updateMatrix();drops.setMatrixAt(i,o3.matrix);}
 drops.instanceMatrix.needsUpdate=true;
 renderer.render(scene,camera);
}
// Slow device: step the resolution down until frames are quick again.
let slow=0,pend=0;
function loop(t){raf=0;const ms=t-last,dt=Math.min(.05,ms/1000||.016);last=t;time+=dt;pend+=dt;odd=!odd;const save=half||small&&pageY!==prevY;if(!save||odd){draw(pend);pend=0;}
 slow=ms>24&&ms<400?slow+1:Math.max(0,slow-2);
 if(slow>10&&ratio<=1)half=true;   // last resort: 3D at half rate, scrolling stays free
 if(slow>10&&ratio>1){slow=0;ratio=Math.max(1,ratio*.8);renderer.setPixelRatio(ratio);resize();}
 schedule();}
function schedule(){if(!raf&&!document.hidden&&animated())raf=requestAnimationFrame(loop);}
function still(){if(!animated())draw(0);}
const wake=()=>{last=performance.now();schedule();still();};

resize();
try{await renderer.compileAsync(scene,camera);}catch{}
root.classList.add('gl-on');wake();
new ResizeObserver(()=>{resize();still();}).observe(canvas);
new ResizeObserver(scenes).observe(document.body);addEventListener('trt-layout',scenes);
document.addEventListener('visibilitychange',wake);
new MutationObserver(wake).observe(toggle,{attributes:true,attributeFilter:['aria-pressed']});

// The TRT infinity symbol as liquid metal, live in 3D: gold in dark mode, blue in light mode. Every scene has its own empty slot in the page
// (.slot[data-scene]), so the 3D can never sit behind text. One hidden WebGL canvas renders them all.
import * as THREE from 'three';

const root=document.documentElement,$=q=>document.querySelector(q);
const small=matchMedia('(max-width:900px), (pointer:coarse)').matches;
const reduced=matchMedia('(prefers-reduced-motion:reduce)');
const toggle=document.getElementById('motionToggle');
const animated=()=>!reduced.matches||toggle.getAttribute('aria-pressed')==='true';

const renderer=new THREE.WebGLRenderer({alpha:true,antialias:true,powerPreference:'high-performance'}),gl=renderer.domElement;
renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.25;renderer.setScissorTest(true);
let ratio=Math.min(devicePixelRatio||1,small?1.5:2);
const scene=new THREE.Scene(),FOV=26,camera=new THREE.PerspectiveCamera(FOV,1,.1,90);

// Studio of light panels, baked once per theme into the reflections: warm for gold, cool for blue.
const studio=(back,a,b,c)=>{
 const env=new THREE.Scene();env.background=new THREE.Color(back);
 const panel=(color,power,w,h,x,y,z)=>{const m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({color:new THREE.Color(color).multiplyScalar(power),side:THREE.DoubleSide}));m.position.set(x,y,z);m.lookAt(0,0,0);env.add(m);};
 panel(0xffffff,11,7,1.4,0,7,2);panel(0xffffff,5,1.2,6,-7,1,4);
 panel(a,4,4,4,7,2,-1);panel(b,3,5,5,3,-5,4);panel(c,2.4,4,3,-6,-4,-2);panel(0xffffff,2.2,5,4,-4,3,-6);panel(0xffffff,1.8,3,3,2,2,8);
 const pm=new THREE.PMREMGenerator(renderer),t=pm.fromScene(env,.07).texture;pm.dispose();return t;
};
const LOOKS={
 dark:{env:studio(0x2a2216,0xfff3d6,0xffd999,0xffc46b),a:[1,.64,.17],b:[1,.78,.36],drops:[0xf2b233,0xffffff,0xd98f1c,0x3a3529,0xffd878]},
 light:{env:studio(0x1c2740,0xe6eeff,0xa9c4ff,0x7fa6ff),a:[.05,.36,1],b:[.36,.66,1],drops:[0x2f6fff,0xffffff,0x184bed,0x1a2233,0x6f9bff]}
};

const uniforms={uTime:{value:0},uRad:{value:1},uStir:{value:0},uPulse:{value:-9},uTintA:{value:new THREE.Vector3()},uTintB:{value:new THREE.Vector3()}};
const SEG=small?220:360,RAD=small?24:40;
const geo=new THREE.BufferGeometry();
{
 const pos=[],idx=[];
 for(let i=0;i<=SEG;i++)for(let j=0;j<=RAD;j++)pos.push(i/SEG,j/RAD,0);
 for(let i=0;i<SEG;i++)for(let j=0;j<RAD;j++){const a=i*(RAD+1)+j,b=a+RAD+1;idx.push(a,a+1,b,b,a+1,b+1);}
 geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
 geo.setAttribute('normal',new THREE.Float32BufferAttribute(pos,3));
 geo.setIndex(idx);
}
// Centre line of the tube and a normal carried along it without twist, worked out here and read by the vertex shader.
// The turn swings the right loop through depth: bend radius stays above .69 and the gap at the crossing above 1.1, so the .43 tube never cuts into itself.
const line=new Float32Array((SEG+1)*12),lineTex=new THREE.DataTexture(line,SEG+1,3,THREE.RGBAFormat,THREE.FloatType);uniforms.uLine={value:lineTex};
let lineAt=-1;
function shapeLine(u){
 if(Math.abs(u-lineAt)<1e-5)return;lineAt=u;
 const P=[],T=[],n=[],swing=1.8*Math.sin(Math.PI*u),mix=(a,b)=>a+(b-a)*u;
 for(let i=0;i<=SEG;i++){const t=i%SEG/SEG*Math.PI*2,s=Math.sin(t),c=Math.cos(t),d=1+s*s;
  P.push(new THREE.Vector3(mix(2.55*c/d,1.75*c),mix(3*s*c/d,-1.75*s),mix(.56*s,0)+swing*s*(1+c)/2));}
 for(let i=0;i<=SEG;i++)T.push(P[(i+1)%SEG].clone().sub(P[(i+SEG-1)%SEG]).normalize());
 n.push(new THREE.Vector3(1,0,0).addScaledVector(T[0],-T[0].x).normalize());
 const turn=new THREE.Quaternion(),side=new THREE.Vector3();
 for(let i=1;i<=SEG;i++)n.push(n[i-1].clone().applyQuaternion(turn.setFromUnitVectors(T[i-1],T[i])).normalize());
 const off=Math.atan2(side.crossVectors(T[0],n[SEG]).dot(n[0]),n[SEG].dot(n[0]));          // spread the leftover angle over the loop so the ends meet
 for(let i=0;i<=SEG;i++){n[i].applyAxisAngle(T[i],off*i/SEG);side.crossVectors(T[i],n[i]);
  P[i].toArray(line,i*4);n[i].toArray(line,(SEG+1+i)*4);side.toArray(line,(2*(SEG+1)+i)*4);}
 lineTex.needsUpdate=true;
}
const mat=new THREE.MeshPhysicalMaterial({color:0xffffff,metalness:1,roughness:.3,clearcoat:.55,clearcoatRoughness:.2,envMapIntensity:1.45});
mat.onBeforeCompile=s=>{
 Object.assign(s.uniforms,uniforms);
 s.vertexShader=s.vertexShader.replace('#include <common>',`#include <common>
 uniform sampler2D uLine; uniform float uTime,uRad,uStir,uPulse; varying float vMix; vec3 tubeP;`)
 .replace('#include <beginnormal_vertex>',`
  float t=position.x*6.2831853,v=position.y*6.2831853;
  int k=int(position.x*${SEG}.+.5);
  vec3 c0=texelFetch(uLine,ivec2(k,0),0).xyz,n1=texelFetch(uLine,ivec2(k,1),0).xyz,n2=texelFetch(uLine,ivec2(k,2),0).xyz;
  float ripple=abs(t-3.14159265)-uPulse*4.5;                 // a touch sends a bulge both ways round the loop
  float r=.43*uRad*(1.+(.03+uStir*.1)*sin(t*3.+uTime*1.1)+(.018+uStir*.05)*sin(t*5.-uTime*1.7)+.5*exp(-ripple*ripple*5.)*step(0.,uPulse));
  vec3 objectNormal=normalize(cos(v)*n1+sin(v)*n2);
  tubeP=c0+objectNormal*r; vMix=smoothstep(-1.,2.4,c0.x+c0.y*.25);`)
 .replace('#include <begin_vertex>','vec3 transformed=tubeP;');
 s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\n varying float vMix; uniform vec3 uTintA,uTintB;')
 .replace('#include <color_fragment>','diffuseColor.rgb*=mix(uTintA,uTintB,vMix);');
};
const tube=new THREE.Mesh(geo,mat);tube.frustumCulled=false;
const group=new THREE.Group();group.add(tube);scene.add(group);

// Loose shiny drops around the symbol.
const o3=new THREE.Object3D(),v=new THREE.Vector3(),tmp=new THREE.Vector3();
const N=small?9:15,rnd=(seed=>()=>(seed=(seed*16807)%2147483647)/2147483647)(41);
const drops=new THREE.InstancedMesh(new THREE.SphereGeometry(1,small?20:32,small?14:24),new THREE.MeshPhysicalMaterial({color:0xffffff,metalness:1,roughness:.22,clearcoat:1,envMapIntensity:1.3}),N);
drops.frustumCulled=false;
const info=Array.from({length:N},(_,i)=>{
 return{side:i%2?1:-1,u:(i+.5)/N,w:rnd(),z:(rnd()-.5)*.8,ring:i/N*Math.PI*2,size:.09+rnd()*rnd()*.27,sp:.35+rnd()*.5,ph:rnd()*6.28};});
group.add(drops);

// A ring of thin glossy discs for the $63.2 trillion.
const DISCS=48,discs=new THREE.InstancedMesh(new THREE.SphereGeometry(1,48,24),new THREE.MeshPhysicalMaterial({color:0xffffff,metalness:1,roughness:.2,clearcoat:1,envMapIntensity:1.25}),DISCS);
discs.frustumCulled=false;group.add(discs);
const tintA=new THREE.Color(),tintB=new THREE.Color(),tint=new THREE.Color();
function drawDiscs(size,spin){
 discs.visible=size>.02;if(!discs.visible)return;
 for(let i=0;i<DISCS;i++){const a=(i+spin)/DISCS*Math.PI*2,r=.74*(1+.13*Math.sin(a*3+.6));                 // the bulges stay put while the discs travel through them
  o3.position.set(1.42*Math.cos(a),1.42*Math.sin(a),0);o3.rotation.set(0,.5*Math.sin(a*2),a+Math.PI/2,'ZYX');o3.scale.set(.042,r,r).multiplyScalar(size);o3.position.multiplyScalar(size);
  o3.updateMatrix();discs.setMatrixAt(i,o3.matrix);discs.setColorAt(i,tint.copy(tintA).lerp(tintB,.5+.5*Math.sin(a+.8)));}
 discs.instanceMatrix.needsUpdate=discs.instanceColor.needsUpdate=true;o3.rotation.set(0,0,0);
}
function paint(){const l=LOOKS[root.dataset.theme==='light'?'light':'dark'];scene.environment=l.env;uniforms.uTintA.value.set(...l.a);uniforms.uTintB.value.set(...l.b);tintA.setRGB(...l.a);tintB.setRGB(...l.b).lerp(new THREE.Color(1,1,1),.35);
 for(let i=0;i<N;i++)drops.setColorAt(i,new THREE.Color(l.drops[i%l.drops.length]));drops.instanceColor.needsUpdate=true;}
paint();

const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)),ease=x=>x*x*(3-2*x),span=(a,b,x)=>ease(clamp((x-a)/(b-a)));
const pointer={x:0,y:0,tx:0,ty:0};
if(matchMedia('(hover:hover) and (pointer:fine)').matches)addEventListener('pointermove',e=>{pointer.tx=e.clientX/innerWidth*2-1;pointer.ty=e.clientY/innerHeight*2-1;},{passive:true});
let pulse=-1;addEventListener('pointerdown',e=>{if(!e.target.closest('header'))pulse=0;},{passive:true});

/* What each slot shows at progress p (0 = slot enters from below, 1 = it has left at the top; in the pinned comparison p runs over the whole section).
   s: size. round: infinity -> ring. r: tube thickness. home/ring/chain/flow: where the drops are. fall: chain broken. dz: drop size. */
const base={s:1,round:0,r:1,rx:-.12,ry:0,rz:0,home:0,ring:0,chain:0,flow:0,fall:0,dz:1,coil:0};
const KEYS=Object.keys(base),list=$('.paths');
// The symbol turns into a circle and back by itself, timed like the V19 animation: 5s infinity, 3s turn, 5s circle, 3s back.
const turn=t=>{t%=16;return t<5?0:t<8?(t-5)/3:t<13?1:(16-t)/3;};
const shape=(drops,more)=>{const q=turn(time+2),r=ease(q);return{round:r,ring:r,[drops]:1-r,...more};};
const SCENES={
 hero:p=>shape('home',{ry:(p-.5)*.9,rz:(p-.5)*.3}),
 market:p=>({r:0,ring:1,dz:0,coil:1,s:1.18,rx:-.5,ry:-.75+p*.9}),
 chain:(p,pin)=>({r:0,chain:1,dz:1.5,fall:pin?span(.15,.33,p):span(.5,.8,p)}),
 loop:(p,pin)=>shape('flow',{dz:1.2,ry:pin?-.35+span(.35,.71,p)*.7:p-.5}),
 ask:p=>shape('flow',{dz:1.1,ry:(p-.5)*.8}),
 roles:()=>[()=>shape('home',{ry:-.2}),()=>shape('flow',{ry:-.35}),()=>shape('home',{dz:1.5,rz:-.12})][+(list.dataset.role||0)](),
 end:p=>shape('flow',{dz:1.2,ry:(p-.7)*.8})
};
const liquid=$('.liquid'),slots=[...document.querySelectorAll('.slot:not(.drip)')].map(el=>{const canvas=document.createElement('canvas');el.append(canvas);
 return{el,canvas,ctx:canvas.getContext('2d'),name:el.dataset.scene,panel:el.closest('.panel'),on:false,w:0,h:0,top:0,cur:{...base,home:1,s:.55,r:.15,rz:.5}};});

let H=innerHeight,pin=null,pageY=scrollY,prevY=pageY,time=0,last=0,raf=0,stir=0,half=false,odd=false,pend=0,slow=0;
addEventListener('scroll',()=>{pageY=scrollY;},{passive:true});   // reading scrollY inside a frame forces a layout
function measure(){
 H=innerHeight;const y=scrollY,v=$('.versus'),b=v.getBoundingClientRect();
 pin=v.classList.contains('pinned')?{top:b.top+y,h:b.height-H}:null;
 let W=1,T=1;
 for(const s of slots){const r=s.el.getBoundingClientRect();s.top=r.top+y;s.w=s.el.clientWidth;s.h=s.el.clientHeight;W=Math.max(W,s.w);T=Math.max(T,s.h);
  const w=Math.round(s.w*ratio),h=Math.round(s.h*ratio);if(s.canvas.width!==w||s.canvas.height!==h){s.canvas.width=w;s.canvas.height=h;}}
 renderer.setPixelRatio(ratio);renderer.setSize(W,T,false);
}
function drawSlot(s,dt,live){
 if(!s.w||!s.h)return;
 const pinned=pin&&s.panel,p=!live?.5:pinned?clamp((pageY-pin.top)/pin.h):clamp((pageY+H-s.top)/(H+s.h));
 const to={...base,...SCENES[s.name](p,pinned)},cur=s.cur,step=live?1-Math.exp(-dt*7.5):1;
 for(const n of KEYS)cur[n]+=(to[n]-cur[n])*step;
 // The camera backs off until symbol and drops fit the slot, whatever its shape.
 const aspect=s.w/s.h,ey=1.95+cur.ring*.95,halfH=Math.max(ey,3.5/aspect),halfW=halfH*aspect;
 camera.aspect=aspect;camera.position.z=halfH/Math.tan(THREE.MathUtils.degToRad(FOV/2));camera.updateProjectionMatrix();
 uniforms.uTime.value=time;shapeLine(cur.round);uniforms.uRad.value=cur.r;uniforms.uStir.value=stir;uniforms.uPulse.value=pulse;
 tube.visible=cur.r>.02;drawDiscs(cur.coil,time*.8);group.scale.setScalar(cur.s);
 group.rotation.set(cur.rx+pointer.y*.14+Math.sin(time*.45)*.05,cur.ry+pointer.x*.26+Math.sin(time*.35)*.12,cur.rz+Math.sin(time*.25)*.03);
 const sum=cur.home+cur.ring+cur.chain+cur.flow||1,wide=halfW>4.6,edge=s.name==='hero'&&liquid&&!liquid.hidden&&liquid.half?liquid.half/s.w*2*halfW:halfW+.1;   // the drops stay between the symbol and the liquid
 for(let i=0;i<N;i++){const d=info[i],u=i/(N-1)-.5;
  if(wide)v.set(d.side*(edge<halfW?3.45+Math.max(0,edge-3.9)*(i>>1&1):3.7+(halfW-4.3)*d.u),((edge<halfW?((i>>1)+.5)/4:d.w)*2-1)*(halfH-.65),d.z);                  // beside the symbol
  else v.set((d.u*2-1)*(halfW-.6),d.side*(1.85+Math.max(0,halfH-2.35)*d.w),d.z);           // tall slot: above and below it
  v.x+=Math.sin(time*d.sp+d.ph)*.14;v.y+=Math.cos(time*d.sp*.8+d.ph)*.16;v.multiplyScalar(cur.home/sum);
  let a=d.ring+time*.25;v.addScaledVector(tmp.set(2.48*Math.cos(a),2.48*Math.sin(a),0),cur.ring/sum);
  const gone=clamp(cur.fall*1.9-Math.abs(u)*1.6);                                          // the chain breaks in the middle first
  v.addScaledVector(tmp.set(u*5.2*(1+gone*.12),Math.cos(u*3)*.5-.3+Math.sin(time*1.1+i*.7)*.1-gone*gone*1.5,gone*(i%3-1)*.5),cur.chain/sum);
  a=d.ring+time*.75;const sn=Math.sin(a),cs=Math.cos(a),q=1+sn*sn;
  v.addScaledVector(tmp.set(2.55*cs/q,3*sn*cs/q,.56*sn+.62),cur.flow/sum);
  const even=(cur.chain+cur.flow*.8)/sum,size=d.size*(edge<halfW?(i<8?.7:1-cur.home/sum):1)*(1-even)+(small?.17:.13)*even;
  o3.position.copy(v);o3.scale.setScalar(Math.max(1e-4,size*cur.dz*(1-(cur.ring/sum)*.35)*(1-gone*gone*cur.chain/sum)));o3.updateMatrix();drops.setMatrixAt(i,o3.matrix);}
 drops.instanceMatrix.needsUpdate=true;
 renderer.setViewport(0,0,s.w,s.h);renderer.setScissor(0,0,s.w,s.h);renderer.render(scene,camera);
 const w=s.canvas.width,h=s.canvas.height;s.ctx.clearRect(0,0,w,h);s.ctx.drawImage(gl,0,gl.height-h,w,h,0,0,w,h);
}
const seen=s=>s.on&&!(pin&&s.panel?.style.visibility==='hidden');
function draw(dt){
 const live=animated();
 stir+=(clamp(Math.abs(pageY-prevY)/70)-stir)*Math.min(1,dt*5);prevY=pageY;
 if(pulse>=0&&(pulse+=dt)>1.1)pulse=-1;
 pointer.x+=(pointer.tx-pointer.x)*Math.min(1,dt*4);pointer.y+=(pointer.ty-pointer.y)*Math.min(1,dt*4);
 for(const s of slots)if(seen(s))drawSlot(s,dt,live);
}
// Slow device: step the resolution down until frames are quick again, then run the 3D at half rate.
function loop(t){raf=0;const ms=t-last,dt=Math.min(.05,ms/1000||.016);last=t;time+=dt;pend+=dt;odd=!odd;
 const save=half||small&&pageY!==prevY;if(!save||odd){draw(pend);pend=0;}
 slow=ms>24&&ms<400?slow+1:Math.max(0,slow-2);
 if(slow>10){slow=0;if(ratio>1){ratio=Math.max(1,ratio*.8);measure();}else half=true;}
 schedule();}
function schedule(){if(!raf&&!document.hidden&&animated()&&slots.some(s=>s.on))raf=requestAnimationFrame(loop);}
const wake=()=>{last=performance.now();schedule();if(!animated())draw(0);};

measure();
group.position.set(0,0,0);
try{await renderer.compileAsync(scene,camera);}catch{}
root.classList.add('gl-on');
const io=new IntersectionObserver(es=>{for(const e of es)slots.find(s=>s.el===e.target).on=e.isIntersecting;wake();});
const ro=new ResizeObserver(()=>{measure();wake();});
for(const s of slots){io.observe(s.el);ro.observe(s.el);}ro.observe(document.body);
document.addEventListener('visibilitychange',wake);
new MutationObserver(wake).observe(toggle,{attributes:true,attributeFilter:['aria-pressed']});
new MutationObserver(()=>{paint();draw(0);}).observe(root,{attributes:true,attributeFilter:['data-theme']});
new MutationObserver(measure).observe($('.versus'),{attributes:true,attributeFilter:['class']});

// One 3D world behind the whole page. The camera stops at a station for every section and flies to the next one as you scroll.
// Each station is tied to an empty box in the page (.view[data-st]); the 3D is framed inside that box, so it never sits behind text.
import * as THREE from 'three';
import {mergeGeometries} from './lib/addons/utils/BufferGeometryUtils.js';
import {RoundedBoxGeometry} from './lib/addons/geometries/RoundedBoxGeometry.js';

const root=document.documentElement,$$=(s,c=document)=>[...c.querySelectorAll(s)];
const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z),clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)),mix=(a,b,t)=>a+(b-a)*t,ease=x=>x*x*x*(x*(x*6-15)+10);
const qs=new URLSearchParams(location.search);
const phone=matchMedia('(pointer:coarse)').matches||innerWidth<760;
let tier=qs.has('tier')?+qs.get('tier'):phone?0:(navigator.hardwareConcurrency||4)<4?1:2;      // 0 phone, 1 plain computer, 2 everything on
const reduced=matchMedia('(prefers-reduced-motion:reduce)');
let still=reduced.matches;
document.getElementById('motionToggle')?.addEventListener('click',e=>{still=e.currentTarget.getAttribute('aria-pressed')!=='true';wake();});

/* ---------- renderer ---------- */
const renderer=new THREE.WebGLRenderer({antialias:true,powerPreference:'high-performance',stencil:false});
const canvas=renderer.domElement;canvas.id='world';canvas.setAttribute('aria-hidden','true');document.body.prepend(canvas);
renderer.toneMapping=THREE.ACESFilmicToneMapping;
const scene=new THREE.Scene(),FOV=30,camera=new THREE.PerspectiveCamera(FOV,1,.1,140);
scene.fog=new THREE.Fog(0,18,62);

/* ---------- looks: gold and black, blue and white ---------- */
const C=h=>new THREE.Color(h);
function studio(back,cards){                                                   // light boxes that only exist in the reflections
 const s=new THREE.Scene();s.background=C(back);
 for(const [color,power,w,h,x,y,z] of cards){const m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({color:C(color).multiplyScalar(power),side:2}));m.position.set(x,y,z);m.lookAt(0,0,0);s.add(m);}
 const p=new THREE.PMREMGenerator(renderer),t=p.fromScene(s,.035).texture;p.dispose();return t;
}
const LOOK={
 dark:{bg:C(0x050403),halo:C(0x120c04),floor:C(0x0a0805),mirror:.36,exposure:1.34,fog:[20,64],
  main:[0xffcf73,1,.19],soft:[0xffe2a6,1,.28],base:[0x15120d,.75,.34],pale:[0xf3e3c2,.1,.42],glow:C(0xffc864),glow2:C(0xfff0c9),dot:C(0xffc45c),dim:C(0x6b4a17),sea:C(0x0b0805),line:1.5,
  env:studio(0x86652f,[[0xfff4dd,9,9,1.1,0,8,3],[0xffe2b0,6,1.1,8,-8,1,4],[0xffffff,7,1,7,7,2,5],[0xffb347,2.4,7,2,0,-6,3],[0xffc978,2,5,5,8,1,-6],[0xffffff,2.2,3,1,-4,4,-7],[0x3a2a12,1,14,8,0,0,-9]])},
 light:{bg:C(0xffffff),halo:C(0xe4edff),floor:C(0xf3f7ff),mirror:.34,exposure:1,fog:[22,70],
  main:[0x1b55ff,.78,.17],soft:[0x6fa0ff,.55,.26],base:[0xf4f8ff,.06,.3],pale:[0xffffff,0,.38],glow:C(0x5fa2ff),glow2:C(0xffffff),dot:C(0x1a51ee),dim:C(0x9dbbf7),sea:C(0xeaf1ff),line:1,
  env:studio(0x93a9d6,[[0xffffff,5,10,2.4,0,8,3],[0xffffff,4.5,1.6,8,-8,1,4],[0xffffff,4,1.4,7,7,2,5],[0x0d2a7a,.6,3,7,-5,0,-7],[0x0a1f5c,.5,8,1.4,0,-7,4],[0xffffff,3,6,3,4,5,-6],[0x173a9c,.5,1.2,6,4,0,7]])}
};
const mats={};for(const k of ['main','soft','base','pale'])mats[k]=new THREE.MeshPhysicalMaterial({clearcoat:k==='pale'?0:.6,clearcoatRoughness:.16});
mats.glow=new THREE.MeshBasicMaterial();mats.pane=new THREE.MeshBasicMaterial({transparent:true,opacity:.9});
const sun=new THREE.DirectionalLight(0xffffff,1),fill=new THREE.HemisphereLight(0xffffff,0x444444,.3);sun.position.set(5,9,7);scene.add(sun,sun.target,fill);

const U={t:{value:0},glow:{value:C(0)},glow2:{value:C(0)},dot:{value:C(0)},dim:{value:C(0)},sea:{value:C(0)},bg:{value:C(0)},halo:{value:C(0)},floor:{value:C(0)},line:{value:1},focus:{value:new THREE.Vector2()},res:{value:new THREE.Vector2(1,1)},fogN:{value:20},fogF:{value:60},mirror:{value:.5},edge:{value:9},light:{value:0},hit:{value:new THREE.Vector3(0,0,1)},wv:{value:9},wk:{value:0},fa:{value:0},zo:{value:0},li:{value:0}};
const OUT='\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n';
const shader=(vertexShader,fragmentShader,o={})=>new THREE.ShaderMaterial({uniforms:{...U,...o.uniforms},vertexShader,fragmentShader,...o.set});

/* backdrop: a soft pool of light behind whatever is being shown */
const sky=new THREE.Mesh(new THREE.PlaneGeometry(2,2),shader('varying vec2 p;void main(){p=position.xy;gl_Position=vec4(position.xy,1.,1.);}',
 'uniform vec3 bg,halo;uniform vec2 focus,res;uniform float edge;varying vec2 p;float h(vec2 v){return fract(sin(dot(v,vec2(12.9898,78.233)))*43758.5453);}void main(){vec2 d=(p-focus)*vec2(res.x/res.y,1.);d/=edge;float g=exp(-dot(d,d)*1.9)*smoothstep(1.,.5,abs(d.y));vec3 c=mix(bg,halo,g*.95);c+=(h(gl_FragCoord.xy)-.5)/420.;gl_FragColor=vec4(c,1.);\n#include <colorspace_fragment>\n}',{set:{depthTest:false,depthWrite:false}}));
sky.frustumCulled=false;sky.renderOrder=-10;scene.add(sky);

/* light that runs along a line: the trade moving */
const flow=(speed=.1,n=3)=>shader('varying vec2 vUv;varying float vz;void main(){vUv=uv;vec4 m=modelViewMatrix*vec4(position,1.);vz=-m.z;gl_Position=projectionMatrix*m;}',
 `uniform float t,line,fogN,fogF,light;uniform vec3 glow,glow2,bg;varying vec2 vUv;varying float vz;void main(){float f=fract(vUv.x*${n}.-t*${speed.toFixed(3)});float k=pow(f,7.)*smoothstep(1.,.985,f);vec3 c=mix(glow*mix(.34,.8,light),glow2*line*1.9,k);c=mix(c,bg,smoothstep(fogN,fogF,vz));gl_FragColor=vec4(c,1.);${OUT}}`);

/* ---------- geometry helpers ---------- */
function sweep(path,profile,N,closed=true,up=null){                            // runs a cross-section along a path
 const P=[],uv=[],idx=[],M=profile.length,pts=[];for(let i=0;i<=N;i++)pts.push(path(i/N));
 const n=V(),b=V(),T=V();
 for(let i=0;i<=N;i++){const a=pts[closed?(i+N-1)%N:Math.max(0,i-1)],c=pts[closed?(i+1)%N:Math.min(N,i+1)];T.copy(c).sub(a).normalize();n.copy(up||V(0,0,1));n.addScaledVector(T,-n.dot(T)).normalize();b.crossVectors(T,n);
  for(let j=0;j<=M;j++){const [x,y]=profile[j%M];P.push(pts[i].x+b.x*x+n.x*y,pts[i].y+b.y*x+n.y*y,pts[i].z+b.z*x+n.z*y);uv.push(i/N,j/M);}}
 for(let i=0;i<N;i++)for(let j=0;j<M;j++){const a=i*(M+1)+j,c=a+M+1;idx.push(a,c,a+1,a+1,c,c+1);}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();
 const nn=g.attributes.normal,W=M+1,av=(a,c)=>{const x=V().fromBufferAttribute(nn,a).add(V().fromBufferAttribute(nn,c)).normalize();nn.setXYZ(a,x.x,x.y,x.z);nn.setXYZ(c,x.x,x.y,x.z);};
 for(let i=0;i<=N;i++)av(i*W,i*W+M);if(closed)for(let j=0;j<=M;j++)av(j,N*W+j);return g;
}
const band=(w,h,r,K=6)=>{const o=[];for(const [cx,cy,a0] of [[w-r,h-r,0],[r-w,h-r,1],[r-w,r-h,2],[w-r,r-h,3]])for(let k=0;k<=K;k++){const a=(a0+k/K)*Math.PI/2;o.push([cx+r*Math.cos(a),cy+r*Math.sin(a)]);}return o;};
const box=(w,h,d,r=.05)=>new RoundedBoxGeometry(w,h,d,tier?4:2,r);
const mesh=(g,m,x=0,y=0,z=0,p)=>{const o=new THREE.Mesh(g,typeof m==='string'?mats[m]:m);o.position.set(x,y,z);p?.add(o);return o;};
const group=(x,y,z)=>{const g=new THREE.Group();g.position.set(x,y,z);scene.add(g);return g;};
const paint=(w,h,draw)=>{const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);const t=new THREE.CanvasTexture(c);t.anisotropy=8;return t;};

/* ---------- coin with a raised rupee sign ---------- */
const rupee=(x,s,cx,cy)=>{x.save();x.translate(cx,cy);x.scale(s,s);x.lineWidth=.17;x.lineCap='butt';x.lineJoin='miter';x.beginPath();x.moveTo(-.5,-.62);x.lineTo(.5,-.62);x.moveTo(-.5,-.27);x.lineTo(.5,-.27);x.stroke();x.beginPath();x.moveTo(-.5,-.62);x.lineTo(-.12,-.62);x.bezierCurveTo(.42,-.62,.42,.1,-.12,.1);x.lineTo(-.46,.1);x.lineTo(.3,.78);x.stroke();x.restore();};
const coinBump=paint(512,512,(x,w)=>{x.fillStyle='#555';x.fillRect(0,0,w,w);x.strokeStyle='#fff';x.lineWidth=9;x.beginPath();x.arc(256,256,212,0,7);x.stroke();x.fillStyle='#fff';for(let i=0;i<72;i++){const a=i/72*6.2832;x.beginPath();x.arc(256+190*Math.cos(a),256+190*Math.sin(a),3.6,0,7);x.fill();}rupee(x,150,256,250);});
const coinAO=paint(512,512,(x,w)=>{x.fillStyle='#fff';x.fillRect(0,0,w,w);x.strokeStyle='#8d8d8d';x.lineWidth=14;x.beginPath();x.arc(256,256,212,0,7);x.stroke();x.filter='blur(7px)';x.strokeStyle='#777';rupee(x,150,256,253);x.filter='none';x.strokeStyle='#fff';rupee(x,150,256,250);});
mats.face=new THREE.MeshPhysicalMaterial({clearcoat:.5,clearcoatRoughness:.2,bumpMap:coinBump,bumpScale:3.2,map:coinAO});
const coinGeo=(()=>{const s=tier?56:30,h=.085;
 const edge=new THREE.LatheGeometry([[.9,h-.03],[.91,h],[.97,h],[1,h-.03],[1,.03-h],[.97,-h],[.91,-h],[.9,.03-h]].map(p=>new THREE.Vector2(...p)),s).toNonIndexed();edge.computeVertexNormals();
 const cap=f=>{const c=new THREE.CircleGeometry(.905,s).toNonIndexed();if(!f)c.rotateZ(Math.PI);c.rotateX(f?-Math.PI/2:Math.PI/2);c.translate(0,f?h-.03:.03-h,0);return c;};
 return mergeGeometries([edge,mergeGeometries([cap(1),cap(0)])],true);})();
const coins=n=>{const m=new THREE.InstancedMesh(coinGeo,[mats.main,mats.face],n);m.frustumCulled=false;return m;};
const o3=new THREE.Object3D();
const stack=(n,r,p,x,y,z,seed=1)=>{const m=coins(n);for(let i=0;i<n;i++){const j=Math.sin(i*12.9+seed*7)*.035;o3.position.set(x+j*r,y+(i+.5)*.172*r,z+Math.cos(i*7.1+seed)*.03*r);o3.rotation.set(0,Math.sin(i*1.7+seed)*.09,0);o3.scale.setScalar(r);o3.updateMatrix();m.setMatrixAt(i,o3.matrix);}p.add(m);return m;};

/* ---------- soft shadow under things ---------- */
const shadowTex=paint(128,128,(x)=>{const g=x.createRadialGradient(64,64,4,64,64,64);g.addColorStop(0,'rgba(0,0,0,.75)');g.addColorStop(.45,'rgba(0,0,0,.32)');g.addColorStop(1,'rgba(0,0,0,0)');x.fillStyle=g;x.fillRect(0,0,128,128);});
mats.shadow=new THREE.MeshBasicMaterial({map:shadowTex,transparent:true,depthWrite:false});
const shade=(p,x,y,z,w,d)=>{const m=mesh(new THREE.PlaneGeometry(w,d),'shadow',x,y,z,p);m.rotation.x=-Math.PI/2;m.renderOrder=2;return m;};
const FLOOR=-2.5;

/* ---------- 1 and 9: the sign ---------- */
const loop=(a=3.3,ky=1.22,z=.46)=>u=>{const t=u*Math.PI*2,s=Math.sin(t),c=Math.cos(t),d=1+s*s;return V(a*c/d,a*ky*s*c/d*.96,z*s);};
const signBody=(()=>{const N=tier===2?420:tier?320:200,K=tier?36:24;return sweep(loop(),Array.from({length:K},(_,i)=>{const a=i/K*6.28318;return[.41*Math.cos(a),.41*Math.sin(a)];}),N);})();
const inlay=flow(.11,3);
function makeSign(x,y,z){const g=group(x,y,z),s=new THREE.Group();g.add(s);mesh(signBody,'main',0,0,0,s);shade(g,0,FLOOR-y+.01,0,9,3);g.userData.spin=s;return g;}

/* ---------- 2: the world's spending ---------- */
const globe=group(0,0,-36);globe.visible=false;const ball=new THREE.Group();globe.add(ball);
mesh(new THREE.SphereGeometry(2.42,tier?72:40,tier?48:28),shader('varying vec3 n,v,q;void main(){q=position;vec4 m=modelViewMatrix*vec4(position,1.);n=normalize(normalMatrix*normal);v=normalize(-m.xyz);gl_Position=projectionMatrix*m;}',
 `uniform vec3 sea,glow,glow2;uniform float light;varying vec3 n,v,q;uniform vec3 hit;uniform float wv,wk;float ring(vec3 q){float d=acos(clamp(dot(normalize(q),hit),-1.,1.))-wv;return wk*(exp(-d*d*1400.)+.4*exp(-(d+.075)*(d+.075)*2200.));}void main(){float f=1.-max(dot(n,v),0.);vec3 c=sea+glow*(pow(f,3.2)*mix(.85,.5,light)+pow(f,9.)*mix(1.1,.3,light));float l=max(dot(n,normalize(vec3(-.5,.7,.6))),0.);c*=mix(.8+l*.6,.86+l*.2,light);float rg=min(1.,ring(q));c=mix(c,mix(glow*1.15,vec3(.3,.56,1.),light),rg*mix(.4,.6,light));gl_FragColor=vec4(c,1.);${OUT}}`),0,0,0,ball);
const ll=(lon,lat,r)=>{const a=(90-lat)*Math.PI/180,b=(lon+180)*Math.PI/180;return V(-r*Math.sin(a)*Math.cos(b),r*Math.cos(a),r*Math.sin(a)*Math.sin(b));};
import('./lib/land.js').then(m=>Uint8Array.from(atob(m.default),c=>c.charCodeAt(0)).buffer).then(b=>{const d=new Int16Array(b),n=d.length/2,P=new Float32Array(n*3),I=new Float32Array(n);
 for(let i=0;i<n;i++){const lo=d[i*2]/100,la=d[i*2+1]/100;ll(lo,la,2.455).toArray(P,i*3);I[i]=lo>68&&lo<97&&la>7&&la<35&&!(lo>90&&la<22)&&!(la>28&&lo>81)&&!(lo<74&&la>30)?1:0;}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(P,3));g.setAttribute('ind',new THREE.BufferAttribute(I,1));
 const m=new THREE.Points(g,shader('attribute float ind;uniform float t;uniform vec2 res;varying float k,i,g;uniform vec3 hit;uniform float wv,wk;float ring(vec3 q){float d=acos(clamp(dot(normalize(q),hit),-1.,1.))-wv;return wk*(exp(-d*d*1400.)+.4*exp(-(d+.075)*(d+.075)*2200.));}void main(){i=ind;g=min(1.,ring(position));vec4 m=modelViewMatrix*vec4(position*(1.+.035*g),1.);vec3 n=normalize(normalMatrix*normalize(position));k=smoothstep(.02,.4,dot(n,normalize(-m.xyz)));gl_Position=projectionMatrix*m;gl_PointSize=res.y*(.052+.016*ind)*(1.+.75*g)*projectionMatrix[1][1]*.5/-m.z;}',
  `uniform vec3 dot_,dim,glow2;uniform float light,zo,li;varying float k,i,g;void main(){float r=length(gl_PointCoord-.5);if(r>.46||k<.02)discard;gl_FragColor=vec4(mix(mix(dim,dot_,k),mix(glow2*1.15,vec3(.004,.02,.16),light),i*UI)+mix(glow2*.9,vec3(0.),light)*g,(1.-li*i)*mix(1.,.5,zo*(1.-i))*k*smoothstep(.46,.38,r));${OUT}}`.replace('UI','.85').replace(/dot_/g,'dot1').replace('uniform vec3 dot1','uniform vec3 dot1'),{set:{transparent:true,depthWrite:false},uniforms:{dot1:U.dot}}));ball.add(m);wake();}).catch(()=>{});
const cities=[[72.6,23],[55.3,25.2],[-.1,51.5],[-74,40.7],[103.8,1.35],[139.7,35.7],[151.2,-33.9],[28,-26.2],[-46.6,-23.5],[2.35,48.9],[116.4,39.9],[36.8,-1.3],[-122.4,37.8],[3.4,6.5]];
const arcMat=flow(.3,1),arcs=[];cities.slice(1).forEach(([lo,la],i)=>{const a=ll(...cities[0],2.46),b=ll(lo,la,2.46),h=2.46+a.distanceTo(b)*.24,m=a.clone().add(b).normalize().multiplyScalar(h*1.16),q=new THREE.QuadraticBezierCurve3(a,m,b);
 const am=arcMat.clone();am.uniforms={...arcMat.uniforms,t:{value:0}};arcs.push([am,i*1.37]);mesh(new THREE.TubeGeometry(q,tier?48:28,.011,6),am,0,0,0,ball);mesh(new THREE.SphereGeometry(.036,12,8),'glow',b.x,b.y,b.z,ball);});
const home=(()=>{const a=ll(...cities[0],2.47);return mesh(new THREE.SphereGeometry(.06,16,12),'glow',a.x,a.y,a.z,ball);})();
/* the click effect: one at a time, every part is worked out from its age, so it can't pile up or get stuck */
const FX={age:-1,go:false,n:0,soft:false,turns:0,z:0,r:0},END=6.1,FXC=[...cities.slice(1),[37.6,55.7],[46.7,24.7],[127,37.5],[106.8,-6.2],[31.2,30],[-79.4,43.7]].map(([lo,la],i)=>{const a=ll(...cities[0],2.47),b=ll(lo,la,2.47),h=2.47+a.distanceTo(b)*.24,m=a.clone().add(b).normalize().multiplyScalar(h*1.16);return{q:new THREE.QuadraticBezierCurve3(a,m,b),d:(i*.37)%1*.7};});
const burst=new THREE.Group();burst.visible=false;ball.add(burst);
{const gs=FXC.map(({q,d})=>{const g=new THREE.TubeGeometry(q,tier?64:40,tier?.015:.019,tier?7:5);g.setAttribute('d',new THREE.BufferAttribute(new Float32Array(g.attributes.position.count).fill(d),1));return g;});
 mesh(mergeGeometries(gs),shader('attribute float d;uniform float fa;varying float x,a;void main(){x=uv.x;a=fa-d;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
 `uniform vec3 glow,glow2;uniform float light;varying float x,a;void main(){float h=clamp(a/1.7,0.,1.);h=1.-pow(1.-h,1.9);float tl=clamp((a-2.3)/1.,0.,1.);tl*=tl;if(a<=0.||x>h||x<tl||tl>=1.)discard;float k=exp(-(h-x)*9.)*step(h,.999);gl_FragColor=vec4(mix(mix(glow*1.25,vec3(.02,.24,.95),light),mix(glow2*2.,vec3(.3,.66,1.),light),k),smoothstep(0.,.05,x-tl+.02));${OUT}}`,{set:{transparent:true,depthWrite:false}}),0,0,0,burst);}
const flyers=coins(FXC.length);burst.add(flyers);
/* India close up: 2,367 fine dots inside India's border, fetched the first time somebody reaches for the globe */
let fine=null,fineAsked=false;
function fineLoad(){if(fineAsked)return;fineAsked=true;import('./lib/india.js').then(m=>{const d=new Int16Array(Uint8Array.from(atob(m.default),c=>c.charCodeAt(0)).buffer),n=d.length/2,P=new Float32Array(n*3),E=new Float32Array(n);
 for(let i=0;i<n;i++){ll(d[i*2]/100,Math.abs(d[i*2+1])/100,2.462).toArray(P,i*3);E[i]=d[i*2+1]>0?1:0;}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(P,3));g.setAttribute('e',new THREE.BufferAttribute(E,1));
 fine=new THREE.Points(g,shader('attribute float e;uniform vec2 res;uniform float li,t;varying float ed,g,tw;'+'uniform vec3 hit;uniform float wv,wk;float ring(vec3 q){float d=acos(clamp(dot(normalize(q),hit),-1.,1.))-wv;return wk*(exp(-d*d*1400.)+.4*exp(-(d+.075)*(d+.075)*2200.));}'+'void main(){ed=e;g=min(1.,ring(position));tw=.5+.5*sin(t*3.+position.x*23.+position.y*31.);float lit=smoothstep(0.,.1,wv-acos(clamp(dot(normalize(position),hit),-1.,1.)));vec4 m=modelViewMatrix*vec4(position*(1.+.02*g),1.);gl_Position=projectionMatrix*m;gl_PointSize=res.y*(.0158+.0012*e+.006*g)*(.4+.6*li)*projectionMatrix[1][1]*.5/-m.z;ed=e+2.*lit;}',
  `uniform vec3 glow,glow2;uniform float light,li;varying float ed,g,tw;void main(){float r=length(gl_PointCoord-.5);if(r>.48||li<.01)discard;float lit=step(1.5,ed),e=ed-2.*lit;vec3 dark=mix(glow*.42,mix(glow*1.5,glow2*1.25,.35+.3*tw+.3*e),lit),day=mix(vec3(.2,.34,.8),mix(vec3(.004,.035,.42),vec3(.012,.1,.9),.35+.5*tw),lit);gl_FragColor=vec4(mix(dark+glow2*g,day+vec3(.1,.3,.5)*g,light),li*smoothstep(.48,.36,r));${OUT}}`,{set:{transparent:true,depthWrite:false}}));
 fine.frustumCulled=false;ball.add(fine);wake();}).catch(()=>{});}
const fxM=new THREE.Matrix4(),fxX=V(),fxY=V(),fxZ=V(),fxP=V(),INDIA=ll(80,22.6,1),YAW=Math.atan2(-INDIA.x,INDIA.z),PITCH=Math.asin(INDIA.y);
U.hit.value.copy(ll(...cities[0],1));
function fxEnd(){FX.age=-1;FX.z=FX.r=0;burst.visible=false;U.wk.value=U.zo.value=U.li.value=0;U.wv.value=0;if(fine)fine.visible=false;marketView?.el.style.setProperty('--zoom','0');}
/* works out where the effect stands, before the camera is placed */
function fxStep(dt){
 if(FX.go){FX.go=false;if(FX.age<0){FX.age=0;FX.soft=still;FX.turns=null;drag.v.market=0;}}
 FX.n=0;if(FX.age<0)return;
 const a=FX.age+=dt;if(fine)fine.visible=true;burst.visible=true;
 if(FX.soft){U.li.value=fine?1:0;U.wv.value=3;U.fa.value=1.9;flyers.visible=false;if(a>2.4)fxEnd();return;}
 if(a>=END){fxEnd();return;}
 const out=ease(clamp((a-3)/1.9));FX.z=ease(clamp(a/1.55))*(1-out);FX.r=ease(clamp(a/1.2))*(1-ease(clamp((a-4.1)/1.95)));
 U.zo.value=FX.z;U.li.value=fine?clamp((a-.5)*1.9)*(a>3?clamp((FX.z-.45)*3):1):0;
 U.wv.value=Math.max(0,a-1.35)*.42;U.wk.value=a>1.35?clamp((3-a)*1.2)*.9:0;
 const f=a-1.95;U.fa.value=f;flyers.visible=f>0;
 if(f>0){FXC.forEach(({q,d},i)=>{const s=clamp((f-d-.1)/2.35),e=s*s*(3-2*s),z=mix(.145,.075,FX.z)*clamp(s*9)*clamp((1-s)*9);q.getPoint(e,fxP);fxY.copy(fxP).normalize();fxP.addScaledVector(fxY,.045);
   fxZ.set(0,-1,0).addScaledVector(fxY,fxY.y).normalize();fxX.crossVectors(fxY,fxZ);fxM.makeBasis(fxX,fxY,fxZ).scale(vec.setScalar(Math.max(1e-4,z)));fxM.setPosition(fxP);flyers.setMatrixAt(i,fxM);});flyers.instanceMatrix.needsUpdate=true;}
 marketView?.el.style.setProperty('--zoom',clamp(FX.z*9).toFixed(3));
}
home.scale.setScalar(1);const ringCoins=coins(1);shade(globe,0,FLOOR-.28,0,7,5);

/* ---------- 3 and 4: six steps, each with its own object ---------- */
const stair=group(0,0,-76),stepAt=i=>V(i*4.4-11,i*.62,-i*1.1),props=[];
for(let i=0;i<6;i++){const p=stepAt(i),g=new THREE.Group();g.position.copy(p);stair.add(g);const H=p.y-FLOOR;
 mesh(box(3.6,H,3,.07),'base',0,-H/2,0,g);mesh(box(3.64,.05,3.04,.02),'main',0,-.03,0,g);mesh(box(3.4,.014,.03,.005),'glow',0,-.13,1.512,g);shade(g,0,FLOOR-p.y+.012,.3,6,5.4);shade(g,0,.006,0,3.2,2.6);
 const o=new THREE.Group();g.add(o);props.push(o);o.userData.base=g;o.userData.y=p.y;o.userData.H=H;}
{ // 1: a shop, where trade happens
 const o=props[0];mesh(box(1.9,1.5,1.1,.04),'pale',0,.78,-.1,o);mesh(box(2.1,.12,1.3,.03),'main',0,1.58,-.06,o);mesh(box(2,.07,1.24,.02),'base',0,.035,-.06,o);
 for(let k=0;k<8;k++){const m=k%2?'pale':'main',x=-.945+k*.27,a=mesh(box(.268,.05,.6,.012),m,x,1.3,.78,o);a.rotation.x=.52;const d=mesh(new THREE.CylinderGeometry(.134,.134,.05,tier?28:14),m,x,1.15,1.03,o);d.rotation.x=Math.PI/2;}
 mesh(box(.62,.72,.05,.02),'pane',-.42,.72,.47,o);mesh(box(.5,1.02,.06,.02),'main',.5,.58,.46,o);mesh(box(.38,.84,.05,.02),'pane',.5,.6,.485,o);mesh(box(.72,.05,.16,.02),'main',-.42,.33,.5,o);
 stack(5,.17,o,-.62,.36,.52);stack(3,.17,o,-.25,.36,.52,3);const s=mesh(coinGeo,[mats.main,mats.face],0,1.98,.1,o);s.scale.setScalar(.34);s.rotation.x=Math.PI/2;o.userData.turn=s;}
{ // 2: two links, one of people, one of trade
 const o=props[1];const a=mesh(new THREE.TorusGeometry(.56,.13,tier?24:14,tier?72:40),'main',-.36,1.05,0,o),b=mesh(new THREE.TorusGeometry(.56,.13,tier?24:14,tier?72:40),'pale',.36,1.05,0,o);a.rotation.y=.25;b.rotation.x=Math.PI/2.1;b.rotation.y=.25;
 mesh(new THREE.CylinderGeometry(.5,.62,.16,48),'base',0,.08,0,o);mesh(new THREE.CylinderGeometry(.06,.06,.4,20),'main',-.36,.3,0,o);o.userData.sway=1;}
{ // 3: small spending adding up
 const o=props[2];[2,4,7,11,16].forEach((n,k)=>stack(n,.27,o,-1.16+k*.58,.01,.25-k*.1,k));const c=new THREE.CatmullRomCurve3([V(-1.5,.34,.5),V(-.6,.72,.45),V(.3,1.15,.32),V(1.35,2.5,.1)]);mesh(new THREE.TubeGeometry(c,50,.022,8),flow(.35,1),0,0,0,o);const tip=mesh(new THREE.ConeGeometry(.09,.24,20),'glow',1.38,2.6,.09,o);tip.rotation.z=-.5;}
{ // 4: two gates to choose between
 const o=props[3];[[-.72,'main'],[.72,'pale']].forEach(([x,m],k)=>{const sh=new THREE.Shape();sh.moveTo(-.56,0);sh.lineTo(-.56,1.25);sh.absarc(0,1.25,.56,Math.PI,0,true);sh.lineTo(.56,0);sh.lineTo(.42,0);sh.lineTo(.42,1.25);sh.absarc(0,1.25,.42,0,Math.PI,false);sh.lineTo(-.42,0);
  const g=mesh(new THREE.ExtrudeGeometry(sh,{depth:.34,bevelSize:.025,bevelThickness:.025,bevelSegments:3,curveSegments:tier?28:14}),m,x,.03,-.2+(k?-.12:.12),o);g.rotation.y=k?-.22:.22;const s2=new THREE.Shape();s2.moveTo(-.42,0);s2.lineTo(-.42,1.25);s2.absarc(0,1.25,.42,Math.PI,0,true);s2.lineTo(.42,0);const q=mesh(new THREE.ShapeGeometry(s2,24),k?'pane':'glow',x,.03,-.02+(k?-.1:.1),o);q.rotation.y=g.rotation.y;});}
{ // 5: the door and the first stair
 const o=props[4];for(let k=0;k<4;k++)mesh(box(1.9-k*.22,.15,1.25-k*.24,.025),k%2?'pale':'base',0,.075+k*.15,-.02-k*.12,o);mesh(box(.98,1.72,.14,.03),'main',0,1.45,-.5,o);mesh(box(.76,1.5,.16,.02),'glow',0,1.42,-.495,o);const d=mesh(box(.76,1.5,.05,.015),'base',.38,1.42,-.4,o);d.geometry.translate(-.38,0,0);d.rotation.y=-1.15;mesh(new THREE.SphereGeometry(.035,16,12),'main',-.68,0,.05,d);}
{ // 6: the GG Prime card
 const o=props[5];const face=paint(1024,646,(x,w,h)=>{x.fillStyle='#0c0b0a';x.fillRect(0,0,w,h);x.strokeStyle='#fff';x.globalAlpha=.16;x.lineWidth=2;for(let i=0;i<16;i++){x.beginPath();x.arc(w*.98,h*1.05,90+i*46,0,7);x.stroke();}x.globalAlpha=1;x.fillStyle='#fff';x.font='700 118px "Archivo Variable",sans-serif';x.fillText('GG Prime',70,360);x.font='500 44px "Archivo Variable",sans-serif';x.fillText('Global Garner',74,110);x.fillText('3-month trial package',74,560);});
 mats.card=new THREE.MeshPhysicalMaterial({metalness:.7,roughness:.3,clearcoat:1,clearcoatRoughness:.1,metalnessMap:face,bumpMap:face,bumpScale:1.5,emissiveMap:face,map:face});
 const c=new THREE.Group();c.position.set(0,1.22,0);o.add(c);mesh(box(2.5,1.58,.07,.035),'main',0,0,0,c);mesh(new THREE.PlaneGeometry(2.38,1.46),mats.card,0,0,.037,c);c.rotation.set(-.12,-.38,.05);mesh(box(1.5,.16,.5,.05),'base',0,.08,0,o);stack(4,.24,o,1.15,.01,.55,2);o.userData.float=c;}

/* ---------- 5: what each role costs, as coins to scale ---------- */
const costs=group(0,0,-116),PRICES=[90,100,500,15],piles=[];
PRICES.forEach((v,i)=>{const g=new THREE.Group();g.position.set(-3.3+i*2.2,0,0);costs.add(g);mesh(new THREE.CylinderGeometry(.92,.98,.2,64),'base',0,FLOOR+.1,0,g);mesh(new THREE.TorusGeometry(.93,.018,8,80),'main',0,FLOOR+.2,0,g).rotation.x=Math.PI/2;shade(g,0,FLOOR+.012,0,3,3);
 const n=Math.round(v/15),s=stack(n,.62,g,0,FLOOR+.21,0,i+1);s.userData.n=n;piles.push({g,s,k:0,lift:0});});      // one coin is 15,000 rupees

/* ---------- 7: the library ---------- */
const shelf=group(0,0,-176),books=[];
['My Circle, UPOS\n& GG Prime','My Circle vs.\nGG Prime','UPOS\nOne-Pager','UPOS\nBrochure 2026','GG 3.3\nBrochure 2026','GG Prime\n31 slides'].forEach((t,i)=>{
 const draw=(x,w,h,bg,ink)=>{x.globalAlpha=1;x.fillStyle=bg;x.fillRect(0,0,w,h);x.fillStyle=ink;x.font='700 66px "Archivo Variable",sans-serif';t.split('\n').forEach((l,k)=>x.fillText(l,48,130+k*78,w-96));x.fillRect(48,h-250,w-96,5);x.font='500 36px "Archivo Variable",sans-serif';x.fillText('Global Garner',48,h-64);x.lineWidth=16;x.strokeStyle=x.fillStyle;x.beginPath();for(let k=0;k<=80;k++){const a=k/80*6.2832,s=Math.sin(a),c=Math.cos(a),d=1+s*s;x[k?'lineTo':'moveTo'](w-130+78*c/d,h-76+95*s*c/d);}x.stroke();},tex=paint(560,780,()=>{});tex.colorSpace=THREE.SRGBColorSpace;
 const m=new THREE.MeshPhysicalMaterial({map:tex,roughness:.42,metalness:0,clearcoat:.5,clearcoatRoughness:.25});books.push({tex,m,inv:i%2,draw});
 const g=new THREE.Group(),c=i%3-1,w=i<3?0:1;g.position.set(c*1.96,w?-1.05:1.5,-Math.abs(c)*-.12);g.rotation.set(-.07,-c*.1+.06,0);shelf.add(g);
 mesh(box(1.64,2.3,.13,.02),'pale',0,0,0,g);mesh(new THREE.PlaneGeometry(1.64,2.3),m,0,0,.067,g);mesh(box(.05,2.3,.14,.02),'main',-.81,0,0,g);books[i].g=g;books[i].y=g.position.y;books[i].k=0;});
const planks=[];for(const y of [FLOOR+.21,.26]){const g=new THREE.Group();shelf.add(g);planks.push(g);mesh(box(6.3,.12,1.3,.04),'base',0,y,.05,g);mesh(box(6.34,.03,1.34,.01),'main',0,y+.065,.05,g);shade(g,0,y+.085,.1,6.4,1.2);}shade(shelf,0,FLOOR+.012,0,9,3);

/* ---------- 8: the 360 degree ecosystem ---------- */
const eco=group(0,.1,-212),NODES=13,orbit=new THREE.Group();eco.add(orbit);orbit.rotation.x=.42;
const ell=(a,b,z=0)=>u=>V(a*Math.cos(u*6.28318),0,b*Math.sin(u*6.28318)).setY(z*Math.sin(u*12.56637));
mesh(sweep(ell(4.05,2.75),band(.05,.05,.02,2),220,true,V(0,1,0)),'main',0,0,0,orbit);
const ribbon=flow(.09,2);mesh(sweep(ell(4.05,2.75),band(.03,.012,.005,1).map(([x,y])=>[x,y+.055]),220,true,V(0,1,0)),ribbon,0,0,0,orbit);
mesh(sweep(ell(3.3,2.2,.16),band(.1,.022,.018,2),220,true,V(0,1,0)),'soft',0,0,0,orbit);mesh(sweep(ell(2.6,1.72,-.2),band(.014,.014,.005,1),200,true,V(0,1,0)),ribbon,0,0,0,orbit);
const core=new THREE.Group();eco.add(core);
const logo=new Image(),logoTex=paint(512,512,(x)=>{x.fillStyle='#000';x.fillRect(0,0,512,512);});logo.onload=()=>{const c=logoTex.image,x=c.getContext('2d');x.drawImage(logo,8,14,168,168,24,24,464,464);logoTex.needsUpdate=true;wake();};logo.src=new URL('./img/gg-logo.webp',import.meta.url).href;
mats.logo=new THREE.MeshPhysicalMaterial({metalness:1,roughness:.24,clearcoat:1,clearcoatRoughness:.12,bumpMap:logoTex,bumpScale:5});mats.logo.onBeforeCompile=s=>{s.uniforms.lg={value:logoTex};s.uniforms.ink={value:mats.base.color};s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec2 lv;').replace('#include <uv_vertex>','#include <uv_vertex>\nlv=uv;');s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nuniform sampler2D lg;uniform vec3 ink;varying vec2 lv;').replace('#include <color_fragment>','diffuseColor.rgb=mix(ink,diffuseColor.rgb,smoothstep(.35,.65,texture2D(lg,lv).r));');};
{const d=mesh(new THREE.CylinderGeometry(1.16,1.16,.2,96),'main',0,0,0,core);d.rotation.x=Math.PI/2;mesh(new THREE.TorusGeometry(1.16,.085,24,120),'main',0,0,0,core);mesh(new THREE.CircleGeometry(1.1,96),mats.logo,0,0,.104,core);const b=mesh(new THREE.CircleGeometry(1.1,96),mats.logo,0,0,-.104,core);b.rotation.y=Math.PI;}
const nodes=[];for(let i=0;i<NODES;i++){const g=new THREE.Group();orbit.add(g);const up=new THREE.Group();g.add(up);mesh(new THREE.SphereGeometry(.2,tier?36:20,tier?24:14),i%3?'main':'pale',0,0,0,up);const r=mesh(new THREE.TorusGeometry(.3,.016,10,48),'soft',0,0,0,up);r.rotation.x=Math.PI/2;nodes.push({g,k:0});}
shade(eco,0,FLOOR-.3,0,11,6);

/* ---------- the river of coins that joins every station ---------- */
const river=new THREE.CatmullRomCurve3([V(.6,-1.9,-9),V(4.4,-1.2,-20),V(3.9,1.4,-34),V(-2,2.8,-44),V(-9,2,-58),V(-14,1.2,-69),V(-3,3.6,-84),V(9,5.6,-90),V(7,2.5,-104),V(0,1.9,-121),V(-5,0,-136),V(4,-1.6,-150),V(5,1.9,-170),V(-3,2.9,-184),V(-6,.6,-200),V(0,-2,-216),V(5,0,-228)]);
const RN=1,stream=coins(RN);scene.add(stream);river.arcLengthDivisions=600;
const seeds=Array.from({length:RN},(_,i)=>({u:i/RN,a:i*2.4,r:.15+.35*Math.abs(Math.sin(i*5.3)),s:.13+.11*Math.abs(Math.sin(i*9.7)),w:.4+Math.abs(Math.sin(i*3.1))}));

const sign=makeSign(0,.15,0),sign2=makeSign(0,.15,-246);

/* ---------- floor ---------- */
let floor=null,mirror=null;
const floorFrag=`uniform vec3 bg,halo,floor;uniform vec2 focus,res;uniform float fogN,fogF,edge;varying float vz;varying vec3 w;void main(){vec2 d=(gl_FragCoord.xy/res*2.-1.-vec2(focus.x,-.62))*vec2(res.x/res.y*.8,1.6);vec3 c=mix(floor,halo,exp(-dot(d,d)*1.3)*.62);vec2 dd=((gl_FragCoord.xy/res*2.-1.)-focus)*vec2(res.x/res.y,1.);vec3 far=mix(bg,halo,exp(-dot(dd,dd)*1.15)*.95);c=mix(c,far,smoothstep(fogN*.3,fogF*.62,vz));c=mix(bg,c,smoothstep(1.,.55,abs(gl_FragCoord.y/res.y*2.-1.-focus.y)/edge));gl_FragColor=vec4(c,1.);\n#include <colorspace_fragment>\n}`;
const plainFloor=mesh(new THREE.PlaneGeometry(240,240),shader('varying float vz;varying vec3 w;void main(){vec4 m=modelViewMatrix*vec4(position,1.);vz=-m.z;w=position;gl_Position=projectionMatrix*m;}',floorFrag),0,FLOOR,0,scene);plainFloor.visible=false;plainFloor.rotation.x=-Math.PI/2;plainFloor.renderOrder=-5;
async function addMirror(){const {Reflector}=await import('./lib/addons/objects/Reflector.js');
 mirror=new Reflector(new THREE.PlaneGeometry(240,240),{textureWidth:1024,textureHeight:640,clipBias:.002,multisample:4,shader:{name:'mirror',uniforms:{color:{value:null},tDiffuse:{value:null},textureMatrix:{value:null}},
  vertexShader:'uniform mat4 textureMatrix;varying vec4 q;varying float vz;void main(){q=textureMatrix*vec4(position,1.);vec4 m=modelViewMatrix*vec4(position,1.);vz=-m.z;gl_Position=projectionMatrix*m;}',
  fragmentShader:`uniform vec3 color,bg,halo,floor;uniform sampler2D tDiffuse;uniform vec2 focus,res;uniform float fogN,fogF,mirror;varying vec4 q;varying float vz;void main(){vec2 u=q.xy/q.w;float s=.0016+.004*smoothstep(8.,26.,vz);vec3 r=vec3(0.);float W=0.;for(int i=-3;i<=3;i++)for(int j=-2;j<=2;j++){float k=exp(-float(i*i)*.16-float(j*j)*.3);r+=texture2D(tDiffuse,u+vec2(float(j)*s,float(i)*s*1.3)).rgb*k;W+=k;}r/=W;
#ifdef TONE_MAPPING
r=toneMapping(r);
#endif
vec2 d=(gl_FragCoord.xy/res*2.-1.-vec2(focus.x,-.62))*vec2(res.x/res.y*.8,1.6);vec3 c=mix(floor,halo,exp(-dot(d,d)*1.3)*.62);vec2 dd=((gl_FragCoord.xy/res*2.-1.)-focus)*vec2(res.x/res.y,1.);vec3 far=mix(bg,halo,exp(-dot(dd,dd)*1.15)*.95);c=mix(c,r,mirror);c=mix(c,far,smoothstep(fogN*.3,fogF*.62,vz));gl_FragColor=vec4(c,1.);
#include <colorspace_fragment>
}`}});
 Object.assign(mirror.material.uniforms,{bg:U.bg,halo:U.halo,floor:U.floor,focus:U.focus,res:U.res,fogN:U.fogN,fogF:U.fogF,mirror:U.mirror});mirror.rotation.x=-Math.PI/2;mirror.position.y=FLOOR;mirror.renderOrder=-5;scene.add(mirror);plainFloor.visible=false;wake();}

/* ---------- glow on metal edges (strong computers, dark mode only) ---------- */
let composer=null,bloom=null;
async function addBloom(){const [{EffectComposer},{RenderPass},{UnrealBloomPass},{OutputPass}]=await Promise.all(['EffectComposer','RenderPass','UnrealBloomPass','OutputPass'].map(f=>import(`./lib/addons/postprocessing/${f}.js`)));
 const rt=new THREE.WebGLRenderTarget(4,4,{type:THREE.HalfFloatType,samples:4});composer=new EffectComposer(renderer,rt);composer.addPass(new RenderPass(scene,camera));bloom=new UnrealBloomPass(new THREE.Vector2(4,4),.32,.65,.92);composer.addPass(bloom);composer.addPass(new OutputPass());size();wake();}

/* ---------- theme ---------- */
let look;
function theme(){const dark=root.dataset.theme!=='light';look=LOOK[dark?'dark':'light'];scene.environment=look.env;scene.environmentIntensity=dark?1.15:1;scene.fog.color.copy(look.bg);scene.background=null;[scene.fog.near,scene.fog.far]=look.fog;U.fogN.value=look.fog[0];U.fogF.value=look.fog[1];renderer.toneMapping=THREE.NeutralToneMapping;renderer.toneMappingExposure=look.exposure;renderer.setClearColor(look.bg);
 for(const k of ['main','soft','base','pale']){const [c,m,r]=look[k];mats[k].color.set(c);mats[k].metalness=m;mats[k].roughness=r;}
 mats.face.color.set(look.main[0]);mats.face.metalness=look.main[1];mats.face.roughness=look.main[2]+.1;mats.logo.color.set(dark?look.soft[0]:0xffffff);mats.logo.metalness=dark?1:.1;
 mats.glow.color.copy(look.glow).multiplyScalar(dark?1.35:1);mats.pane.color.copy(dark?C(0xffd892):C(0x9cc3ff)).multiplyScalar(dark?.85:1);mats.shadow.opacity=dark?.9:.3;mats.shadow.color.set(dark?0x000000:0x1c3f9e);
 mats.card.color.set(dark?0xffcf7d:0xffffff);mats.card.emissive.set(dark?0x3a2606:0x1040c8);mats.card.metalness=dark?.8:.1;if(!dark)mats.card.color.set(0xe8f0ff);
 books.forEach(b=>{const c=b.tex.image;b.draw(c.getContext('2d'),c.width,c.height,...(dark?b.inv?['#efc76a','#171003']:['#17130b','#f5c860']:b.inv?['#ffffff','#0b1f5c']:['#1149f2','#ffffff']));b.tex.needsUpdate=true;});
 for(const k of ['glow','glow2','dot','dim','sea','bg','halo','floor'])U[k].value.copy(look[k]);U.line.value=look.line;U.mirror.value=look.mirror;U.light.value=dark?0:1;sun.intensity=dark?.9:1.5;fill.intensity=dark?.15:1.1;if(bloom)bloom.enabled=dark;}

/* ---------- stations ---------- */
// c: what to look at, dir: where the camera stands, R: half height that must fit, A: width to height of the thing shown
const ST={
 hero:{c:V(0,-.02,0),dir:V(-.16,.08,1),R:2.2,A:1.8,show:[sign]},
 market:{c:V(0,.05,-36),dir:V(.1,.12,1),R:2.95,A:1.1,w:{c:V(0,.05,-36),dir:V(.06,.1,1),R:2.72,A:1.1},show:[globe],via:V(3.1,.1,0)},
 user:{c:V(),dir:V(.24,.26,1),R:1.95,A:1.1,w:{dir:V(0,.24,1),R:1.9,A:.1,yaw:-.24},show:[stair],steps:[0,2],via:V(2,2.5,0)},
 career:{c:V(),dir:V(-.24,.26,1),R:1.95,A:1.1,w:{dir:V(0,.24,1),R:1.9,A:.1,yaw:.24},show:[stair],steps:[3,5]},
 cost:{c:V(0,.12,-116),dir:V(.12,.2,1),R:2.85,A:1.55,w:{c:V(0,-.34,-116),dir:V(0,.2,1),R:2.5,A:.1,yaw:0},show:[costs],via:V(0,3,0)},
 lessons:{c:V(0,-1.2,-146),dir:V(0,.34,1),R:4,A:1.6,show:[],via:V(0,1.5,0)},
 pdf:{c:V(0,.12,-176),dir:V(-.26,.1,1),R:2.95,A:1.16,w:{c:V(0,-1.02,-176),dir:V(0,.1,1),R:1.55,A:.1,yaw:0},show:[shelf]},
 eco:{c:V(0,-.05,-212),dir:V(0,.2,1),R:3.35,A:1.37,w:{R:2.42,A:2.16,dir:V(0,.2,1)},show:[eco],via:V(0,2,0)},
 end:{c:V(0,.1,-246),dir:V(.3,.08,1),R:2.05,A:1.8,show:[sign2]}
};
const views=$$('.view[data-st]').map(el=>({el,st:ST[el.dataset.st],name:el.dataset.st,slot:el.closest('.slot')||el,i:0}));
const cards={user:$$('#user-steps .step'),career:$$('#career-steps .step')},rails={user:document.getElementById('user-steps'),career:document.getElementById('career-steps')};
const marketView=views.find(v=>v.name==='market');let W=1,H=1,docTop=0;
function measure(){const y=scrollY;docTop=y;for(const v of views){const s=v.slot.getBoundingClientRect(),e=v.el.getBoundingClientRect(),sticky=getComputedStyle(v.el).position==='sticky';v.h=e.height;v.x=e.left;v.w=e.width;
  if(sticky){const top=parseFloat(getComputedStyle(v.el).top)||0;v.a=s.top+y-top;v.b=Math.max(v.a,s.bottom+y-top-e.height);v.pos=q=>{const raw=s.top+y-q;return raw>=top?raw:Math.min(top,s.bottom+y-q-e.height);};}
  else{v.a=v.b=e.top+y-(H-e.height)/2;v.pos=q=>e.top+y-q;}}
 const max=root.scrollHeight-H;views[0].a=Math.min(views[0].a,0);views.forEach((v,i)=>{v.a=Math.min(v.a,max);v.b=Math.min(v.b,max);if(i&&v.a<=views[i-1].b){v.a=views[i-1].b+1;v.b=Math.max(v.b,v.a);}});arrange();}
const WIDE=()=>W>=900;
function arrange(){const on=WIDE(),unit=n=>{const v=views.find(v=>v.name===n);return v?v.h*.94/2/v.st.w.R:100;},gap=(q,n)=>{const e=$$(q);return e.length>1?(e[1].getBoundingClientRect().left-e[0].getBoundingClientRect().left)/unit(n):2;};
 const ps=gap('#user-steps .step','user'),pc=gap('#costs .role','cost'),vp=views.find(v=>v.name==='pdf'),pb=vp?Math.min(2.3,(vp.w/unit('pdf')-.3)/6):1.8;
 props.forEach((o,i)=>{const b=o.userData.base,p=stepAt(i);b.position.copy(on?V((i%3-1)*ps,p.y,0):p);b.scale.setScalar(on?.88:1);b.rotation.y=on?views.find(v=>v.name===(i<3?'user':'career')).st.w.yaw:0;});
 piles.forEach((q,i)=>{q.g.position.x=on?(i-1.5)*pc:-3.3+i*2.2;q.g.scale.set(on?1.5:1,1,on?1.5:1);});
 books.forEach((b,i)=>{const c=i%3-1,w=i<3?0:1;b.g.position.x=on?(i-2.5)*pb:c*1.96;b.y=on||w?-1.05:1.5;b.g.rotation.y=on?.05:-c*.1+.06;});planks[1].visible=!on;planks[0].scale.x=on?pb*6/6.3:1;
 core.scale.setScalar(on?.72:.78);orbit.rotation.x=on?.42:.74;}
let quality=1;
function size(){W=innerWidth;H=renderer.domElement.clientHeight||innerHeight;const cap=tier===2?4e6:tier?2.4e6:1.7e6,dpr=Math.min(devicePixelRatio||1,2,Math.sqrt(cap/(W*H)))*quality;renderer.setPixelRatio(dpr);renderer.setSize(W,H,false);composer?.setPixelRatio(dpr);composer?.setSize(W,H);U.res.value.set(W*dpr,H*dpr);measure();wake();}

/* ---------- camera ---------- */
const pose=(v,k)=>{const s=WIDE()&&v.st.w?{...v.st,...v.st.w}:v.st,c=s.c.clone();let R=s.R;if(s.steps&&WIDE()){c.set(0,1.02,-76);}else if(s.steps){const i=s.steps[0]+v.i;const a=stepAt(Math.floor(i)),b=stepAt(Math.min(5,Math.ceil(i)));c.copy(a.lerp(b,i%1)).add(V(0,1.02,-76));}
 const hh=Math.min(v.h/H,v.w/H/s.A)*.94,dist=R/Math.tan(FOV*Math.PI/360)/hh;return{t:c,p:c.clone().addScaledVector(s.dir.clone().normalize(),dist)};};
const cur={y:scrollY,px:0,py:0},ptr={x:0,y:0},drag={v:{hero:0,market:0,eco:0,end:0},a:{hero:0,market:0,eco:0,end:0}};
const web=document.querySelector('.webinar'),webPanel=web?.querySelector('.panel');let duck=0;web?.addEventListener('toggle',()=>wake());   // the sign steps aside when the webinar panel opens
let ecoPhase=0,ecoStop=false,hi={};
function stepIndex(name){const cs=cards[name],r=rails[name];if(!cs.length)return 0;if(r.scrollWidth<=r.clientWidth+8)return hi[name]??(name==='user'?0:2);if(r.scrollWidth>r.clientWidth+8){const w=cs[1].offsetLeft-cs[0].offsetLeft;return clamp(r.scrollLeft/w,0,cs.length-1);}
 const m=H*.5;let prev=null;for(let i=0;i<cs.length;i++){const b=cs[i].getBoundingClientRect(),c=b.top+b.height/2;if(c>=m)return prev===null?0:i-1+clamp((m-prev)/(c-prev));prev=c;}return cs.length-1;}
const labels=$$('.eco-node'),vec=V();
let last=0,idle=0,running=false,slow=0,frames=0,sum=0;
function wake(){idle=0;if(!running&&!document.hidden){running=true;last=0;requestAnimationFrame(frame);}}
function render(now,dt){
 const t=still?8:now/1000;U.t.value=t;if(FX.age>=0&&++FX.n>4)fxEnd();cur.y=still||Math.abs(scrollY-cur.y)>H*3?scrollY:mix(cur.y,scrollY,1-Math.exp(-dt*9));
 cur.px=mix(cur.px,still?0:ptr.x,1-Math.exp(-dt*4));cur.py=mix(cur.py,still?0:ptr.y,1-Math.exp(-dt*4));
 const y=cur.y;
 for(const v of views)if(v.st.steps){const s=stepIndex(v.name),f=Math.floor(s),q=f+ease(clamp((s-f-.22)/.56));v.i=still?Math.round(s):mix(v.i,q,1-Math.exp(-dt*8));}
 for(const k in drag.a){drag.a[k]+=drag.v[k]*dt;drag.v[k]*=Math.exp(-dt*1.8);}
 {renderer.setScissorTest(false);renderer.clear();renderer.setScissorTest(true);for(const v of views){const top=v.pos(scrollY),a=Math.max(0,top),b=Math.min(H,top+v.h);if(b-a<2)continue;renderer.setScissor(0,H-b,W,b-a);shot(v,null,0,scrollY,t,dt,clamp((top+v.h/2-H/2)/H,-1,1));}renderer.setScissorTest(false);return;}
 let i=0;while(i<views.length-1&&y>views[i+1].a)i++;const A=views[i],B=views[i+1];let u=B&&y>A.b?clamp((y-A.b)/(B.a-A.b)):0;
 shot(A,B,u,y,t,dt,0);
}
function shot(A,B,u,y,t,dt,sway){
 const e=still?Math.round(u):ease(clamp((u-.12)/.76)),pa=pose(A),pb=B?pose(B):pa,p=pa.p.lerp(pb.p,e),tg=pa.t.lerp(pb.t,e);if(B?.st.via&&!still)p.addScaledVector(B.st.via,4*e*(1-e));
 const box=v=>{const top=v.pos(y),cy=top+v.h/2;if(v.name==='hero'){let need=web?.open&&webPanel.getBoundingClientRect().left<v.x+v.w/2+Math.min(v.h*v.st.A,v.w)*.5?Math.max(0,webPanel.getBoundingClientRect().bottom+Math.min(v.h,v.w/v.st.A)*.4+30-cy):0;if(need>v.h/2-Math.min(v.h,v.w/v.st.A)*.36)need=v.h*1.6;duck=mix(duck,need,still?1:1-Math.exp(-dt*9));return[v.x+v.w/2,cy+duck];}return[v.x+v.w/2,cy];},ra=box(A),rb=B?box(B):ra;
 const lim=c=>clamp(c,H*.3,H*.7),cx=mix(ra[0],rb[0],e),cy=u>0&&u<1?mix(mix(ra[1],lim(ra[1]),clamp(u*6)),mix(lim(rb[1]),rb[1],clamp((u-.84)*6)),e):mix(ra[1],rb[1],e);
 const r=V().subVectors(p,tg),sw=new THREE.Spherical().setFromVector3(r);{const q=WIDE()&&A.st.w?.yaw!==undefined?.25:1;sw.theta-=(cur.px*.16+sway*.4)*q;}sw.phi=clamp(sw.phi-cur.py*.07,.5,1.62);r.setFromSpherical(sw);if(A.name==='market'&&!B){fxStep(dt);if(FX.z>0){const D=r.length()-2.42,N=.76/(Math.tan(FOV*Math.PI/360)*A.h/H);r.setLength(2.42+Math.pow(D,1-FX.z)*Math.pow(N,FX.z));}}camera.position.copy(tg).add(r);camera.position.y=Math.max(camera.position.y,FLOOR+.35);
 camera.aspect=W/H;camera.setViewOffset(W,H,W/2-cx,H/2-cy,W,H);camera.lookAt(tg);camera.updateMatrixWorld();
 U.focus.value.set(cx/W*2-1,1-cy/H*2);U.edge.value=A.h/H;sun.position.copy(tg).add(V(5,9,7));sun.target.position.copy(tg);
 const on=new Set([...A.st.show,...(B&&u>.02?B.st.show:[])]);for(const g of [sign,globe,stair,costs,shelf,eco,sign2])g.visible=on.has(g);

 const L=still?0:1;
 if(sign.visible){sign.userData.spin.rotation.set(Math.sin(t*.5)*.05*L,Math.sin(t*.32)*.34*L+drag.a.hero,Math.sin(t*.4)*.025*L);}
 if(sign2.visible)sign2.userData.spin.rotation.set(0,Math.sin(t*.32)*.34*L+drag.a.end,0);
 if(globe.visible){let rx=WIDE()?.3:.22,ry=(WIDE()?-2.9:-2.5)+Math.sin(t*.13)*.42*L+drag.a.market;ball.scale.setScalar(1);
  if(FX.age>=0&&!FX.soft){vec.copy(camera.position).sub(tg).normalize();const yaw=YAW+Math.atan2(vec.x,vec.z),pit=PITCH-Math.asin(vec.y);if(FX.turns===null)FX.turns=Math.round((ry-yaw)/6.28318)*6.28318;ry=mix(ry,yaw+FX.turns,FX.r);rx=mix(rx,pit,FX.r);ball.scale.setScalar(1-.06*clamp(FX.age*2)*clamp((END-FX.age)*1.2)*(1-FX.z));}
  home.scale.setScalar(1-.6*FX.z);ball.rotation.set(rx,ry,0);for(const [m,d] of arcs)m.uniforms.t.value=t+d;const n=ringCoins.count;for(let k=0;k<n;k++){const a=k/n*6.2832+t*.07*L;o3.position.set(Math.cos(a)*3.5,Math.sin(a)*.62+Math.sin(a*3+t*.4*L)*.05,Math.sin(a)*3.35);o3.rotation.set(a*2+t*.5*L,a,t*.3*L+k);o3.scale.setScalar(.1+.045*Math.sin(k*4.7));o3.updateMatrix();ringCoins.setMatrixAt(k,o3.matrix);}ringCoins.instanceMatrix.needsUpdate=true;}
 if(stair.visible){const f=A.st.steps?A.st.steps[0]+A.i:0;const on=WIDE(),gi=A.name==='user'?0:3;props.forEach((o,k)=>{const mine=k>=gi&&k<gi+3,n=on?1:clamp(1-Math.abs(f-k)),G=o.userData,up=on?1:ease(clamp(1.45-Math.abs(f-k)*1.38));G.base.visible=on?mine:up>.002;G.hk=mix(G.hk||0,on&&mine&&hi[A.name]===k-gi?1:0,1-Math.exp(-dt*8));G.base.position.y=on?0:G.y-(1-up)*(G.H+2.9);o.scale.setScalar(1+G.hk*.1);o.rotation.y=(1-n)*-.35+Math.sin(t*.5+k)*.06*L*n;o.position.y=n*.04;if(o.userData.turn)o.userData.turn.rotation.z=t*.8*L;if(o.userData.sway)o.rotation.y+=Math.sin(t*.7)*.18*L;if(o.userData.float){o.userData.float.position.y=1.22+Math.sin(t*1.1)*.05*L;o.userData.float.rotation.y=-.38+Math.sin(t*.6)*.16*L;}});}
 if(costs.visible){const grow=still?1:A.name==='cost'?1:clamp((u-.45)*2);piles.forEach((q,k)=>{q.k=mix(q.k,grow,still?1:1-Math.exp(-dt*3.2));q.lift=mix(q.lift,hi.cost===k?1:0,1-Math.exp(-dt*8));q.s.count=Math.max(1,Math.round(q.s.userData.n*q.k));q.g.position.z=q.lift*.9;q.g.rotation.y=q.lift*.6;});}
 if(shelf.visible)books.forEach((b,k)=>{b.k=mix(b.k,hi.pdf===k?1:0,1-Math.exp(-dt*8));b.g.position.y=b.y+b.k*.1;b.g.position.z=Math.abs(k%3-1)*.12+b.k*.95;b.g.rotation.x=-.07*(1-b.k);});
 if(eco.visible){if(!ecoStop&&L)ecoPhase+=dt*6.28318/34;orbit.rotation.y=0;core.rotation.y=(t*.42*L)%6.28318+drag.a.eco;core.position.y=Math.sin(t*.8)*.05*L;
  nodes.forEach((n,k)=>{const a=ecoPhase+drag.a.eco*.35+k/NODES*6.28318-1.5708;n.g.position.set(4.05*Math.cos(a),0,2.75*Math.sin(a));n.k=mix(n.k,hi.eco===k?1:0,1-Math.exp(-dt*8));n.g.scale.setScalar(1+n.k*.55);n.g.children[0].rotation.y=t*.5*L;});
  const showL=(A.name==='eco'&&u<.12)||(B?.name==='eco'&&u>.9);if(labels.length&&W>=900){orbit.updateMatrixWorld();nodes.forEach((n,k)=>{const el=labels[k];vec.setFromMatrixPosition(n.g.matrixWorld);const back=vec.z<eco.position.z;vec.project(camera);const b=views.find(v=>v.name==='eco'),X=(vec.x*.5+.5)*W-b.x,Y=(.5-vec.y*.5)*H-b.pos(y);el.style.transform=`translate(${X.toFixed(1)}px,${Y.toFixed(1)}px) translate(-50%,${back?'-165%':'75%'})`;el.style.opacity=showL?(back?.82:1):0;});}}
 {const flowU=t*.0035*L,wide=W>=900,fly=u>0&&u<1&&B?Math.sin(Math.PI*u):0,hw=mix(A.w,B?.w??A.w,e)/2,hv=mix(A.h,B?.h??A.h,e)/2,D=camera.position.distanceTo(tg),cam=camera.position;for(let k=0;k<RN;k++){const s=seeds[k],uu=(s.u+flowU)%1;river.getPointAt(uu,vec);o3.position.set(vec.x+Math.cos(s.a)*s.r,vec.y+Math.sin(s.a*1.3)*s.r,vec.z+Math.sin(s.a)*s.r);o3.rotation.set(s.a+t*s.w*.5*L,s.a*2,t*s.w*.35*L);{const d=o3.position.distanceTo(cam);let q=s.s*clamp((52-d)/12)*clamp((d-D*mix(1.18,.45,fly))/2);if(q>0){vec.copy(o3.position).project(camera);const px=(vec.x*.5+.5)*W,py=(.5-vec.y*.5)*H;q*=wide?clamp((hw-24-Math.abs(px-cx))/46):clamp((hv-16-Math.abs(py-cy))/30);}o3.scale.setScalar(Math.max(1e-4,q));}o3.updateMatrix();stream.setMatrixAt(k,o3.matrix);}stream.instanceMatrix.needsUpdate=true;stream.visible=false;}
 (composer&&look===LOOK.dark?composer:renderer).render(scene,camera);
}
function frame(now){
 if(document.hidden){running=false;return;}
 const dt=last?Math.min(.05,(now-last)/1000):.016;if(last&&!still)watch(now-last);last=now;
 render(now,dt);idle+=dt;
 if(still&&idle>.4&&FX.age<0){running=false;return;}requestAnimationFrame(frame);
}
/* gives up detail before it gives up smoothness */
function watch(ms){if(qs.has('tier')||ms>2500)return;sum+=Math.min(ms,400);if(++frames<45&&sum<2400)return;const a=sum/frames;frames=sum=0;if(a>23&&++slow>=2){slow=0;if(quality>.72){quality-=.14;size();}else if(composer){composer=null;quality=1;size();}else if(mirror){scene.remove(mirror);mirror=null;plainFloor.visible=true;}else if(a>48){still=true;root.classList.add('gl-calm');}}else if(a<=23)slow=0;}

/* ---------- touch and mouse ---------- */
if(matchMedia('(hover:hover)').matches)addEventListener('pointermove',e=>{ptr.x=e.clientX/innerWidth*2-1;ptr.y=e.clientY/innerHeight*2-1;},{passive:true});
for(const v of views){const k=v.name;if(!(k in drag.a))continue;v.el.classList.add('grab');let x0=null,t0=0;
 v.el.addEventListener('pointerdown',e=>{if(e.target.closest('a,button'))return;x0=e.clientX;t0=performance.now();v.el.setPointerCapture(e.pointerId);});
 v.el.addEventListener('pointermove',e=>{if(x0===null)return;const d=e.clientX-x0;x0=e.clientX;drag.a[k]+=d*.007;drag.v[k]=clamp(d*.007/Math.max(.008,(performance.now()-t0)/1000),-3,3);t0=performance.now();wake();});
 for(const n of ['pointerup','pointercancel'])v.el.addEventListener(n,()=>x0=null);}
{const v=marketView?.el,b=document.getElementById('globeGo');let x=0,y=0,moved=false;const go=()=>{fineLoad();FX.go=true;wake();};
 const over=e=>{const r=v.getBoundingClientRect(),R=Math.min(r.height,r.width/1.1)*.455;return Math.hypot(e.clientX-r.left-r.width/2,e.clientY-r.top-r.height/2)<R;};
 v?.addEventListener('pointerenter',fineLoad,{once:true});b?.addEventListener('focus',fineLoad,{once:true});v?.addEventListener('pointerdown',e=>{x=e.clientX;y=e.clientY;moved=false;fineLoad();});
 v?.addEventListener('pointermove',e=>{if(Math.hypot(e.clientX-x,e.clientY-y)>8)moved=true;if(e.pointerType==='mouse'&&!e.buttons)v.style.cursor=over(e)?'pointer':'';});
 v?.addEventListener('click',e=>{if(!moved&&over(e))go();});
 b?.addEventListener('click',go);}
const ecoBox=document.querySelector('.view[data-st=eco]');
labels.forEach(l=>{l.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse')ecoStop=true;});l.addEventListener('pointerleave',()=>ecoStop=false);});
addEventListener('trt:hi',e=>{hi=e.detail||{};wake();});
addEventListener('scroll',wake,{passive:true});addEventListener('resize',()=>{if(innerWidth!==W||renderer.domElement.clientHeight!==H)size();else{measure();wake();}});document.addEventListener('visibilitychange',wake);rails.user?.addEventListener('scroll',wake,{passive:true});rails.career?.addEventListener('scroll',wake,{passive:true});
new ResizeObserver(()=>{measure();wake();}).observe(document.querySelector('main'));
new MutationObserver(()=>{theme();render(performance.now(),.016);wake();}).observe(root,{attributes:true,attributeFilter:['data-theme']});
canvas.addEventListener('webglcontextlost',()=>root.classList.add('nogl'));

theme();size();
for(const g of [stair,costs,shelf,sign2])g.visible=false;for(const g of [sign,globe,eco])g.visible=true;renderer.compile(scene,camera);
render(performance.now(),.016);root.classList.add('gl');wake();

window.TRTWorld={size,render,get still(){return still;},set still(v){still=v;wake();}};

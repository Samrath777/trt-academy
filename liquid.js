// Liquid metal flowing in from the two empty sides of the hero. Real 3D: every pixel is ray marched against melting blobs.
// The text and the symbol are measured first and the liquid stays outside that width, in every language and window size.
const root=document.documentElement,box=document.querySelector('.liquid'),hero=document.querySelector('.hero');
const canvas=document.createElement('canvas'),gl=canvas.getContext('webgl',{alpha:true,premultipliedAlpha:true,antialias:false});
const reduced=matchMedia('(prefers-reduced-motion:reduce)'),toggle=document.getElementById('motionToggle');
const animated=()=>!reduced.matches||toggle.getAttribute('aria-pressed')==='true';

const FRAG=`precision highp float;
uniform vec2 uSize;uniform float uTime,uFree,uStrip;uniform vec3 uA,uB,uBack;
float smin(float a,float b,float k){float h=max(k-abs(a-b),0.)/k;return min(a,b)-h*h*k*.25;}
float ball(vec3 p,float x,float y,float r){return length(p-vec3(x,y,0.))-r;}
float rope(vec3 p,vec2 a,vec2 b,float r1,float r2){vec3 A=vec3(a,0.),B=vec3(b,0.);float h=clamp(dot(p-A,B-A)/dot(B-A,B-A),0.,1.);
 return length(p-mix(A,B,h))-mix(mix(r1,r2,h*h*(3.-2.*h)),min(r1,r2)*.55,16.*h*h*(1.-h)*(1.-h));}      // thinner in the middle, like a stretched drip
float side,Y;
// u: distance from the screen edge, 1 is the inner limit. y: 0 is the middle, Y the top.
float map(vec3 p){float t=uTime,d;
 if(uStrip>.5){                                                                    // phone divider: a wave right across with drips
  float w=.22*sin(p.x*1.5+.4)+.1*sin(p.x*3.1+2.);d=(length(vec2(p.y-.42-w,p.z))-.27-.07*sin(p.x*2.3+1.))*.8;
  d=smin(d,rope(p,vec2(-1.25,.3),vec2(-1.25,-.42),.17,.15),.3);d=smin(d,rope(p,vec2(.55,.3),vec2(.55,-.62),.17,.17),.34);
  d=min(d,ball(p,-.35,-.42,.13));d=min(d,ball(p,1.45,-.3,.17));return min(d,ball(p,-.62,-.72,.07));}
 if(side<0.){
  d=ball(p,-.26+.03*sin(t*.5),-Y+1.05,.8);
  d=smin(d,ball(p,.16+.05*sin(t*.43+1.),-Y+.62+.05*sin(t*.6),.42),.4);
  d=smin(d,ball(p,-.2,-Y+1.95+.08*sin(t*.37),.44),.5);
  d=smin(d,rope(p,vec2(-.02,-Y+2.),vec2(.1+.04*sin(t*.5),-Y+2.85+.14*sin(t*.41)),.2,.13),.3);
  d=smin(d,ball(p,.66+.03*sin(t*.7),-Y+1.72+.16*sin(t*.46),.16),.22);
  return smin(d,ball(p,.42,-Y+2.4+.1*sin(t*.55+2.),.085),.14);}
 d=ball(p,-.3,Y-.78,.6+.02*sin(t*.4));
 d=smin(d,ball(p,.14+.03*sin(t*.5),Y-1.05,.3),.4);
 float e=ball(p,-.2,-Y+.98+.05*sin(t*.45),.66);e=smin(e,ball(p,.2,-Y+.72,.34+.02*sin(t*.6)),.4);
 d=smin(d,e,.3);d=smin(d,rope(p,vec2(.13,Y-1.15),vec2(.1,-Y+1.4),.17,.2+.02*sin(t*.8)),.36);
 d=smin(d,ball(p,.6+.03*sin(t*.5+1.),Y-1.5+.1*sin(t*.42),.14),.2);
 return min(d,ball(p,.56,Y-.86+.06*sin(t*.6+1.),.085));}
vec3 room(vec3 r){                                                                 // soft light panels to reflect
 float top=smoothstep(.35,.95,r.y),a=smoothstep(.34,.0,abs(r.x+.62))*smoothstep(-.5,.35,r.y),b=smoothstep(.2,.0,abs(r.x-.72))*smoothstep(-.7,.1,r.y),low=smoothstep(-.25,-.95,r.y);
 return uBack+vec3(1.)*(top*1.9+a*1.35+b*.9)+uB*low*.4+uB*.28*(.5+.5*r.y);}
void main(){vec2 f=gl_FragCoord.xy/uSize*2.-1.;float asp=uSize.x/uSize.y,s=uStrip>.5?1.:min(uFree,.62);
 vec3 p;if(uStrip>.5)p=vec3(f.x*asp,f.y,2.);else{side=sign(f.x);Y=1./s;p=vec3((asp-abs(f.x)*asp)/s,f.y/s,2.);if(p.x>1.08){gl_FragColor=vec4(0.);return;}}
 float near=9.,d;bool hit=false;
 for(int i=0;i<44;i++){d=map(p);near=min(near,d);if(d<.002){hit=true;break;}p.z-=d*.9;if(p.z<-1.2)break;}
 float px=2./uSize.y/s,al=hit?1.:clamp(1.-near/(px*1.6),0.,1.);if(al<=0.){gl_FragColor=vec4(0.);return;}
 vec2 e=vec2(.004,0.);vec3 n=normalize(vec3(map(p+e.xyy)-map(p-e.xyy),map(p+e.yxy)-map(p-e.yxy),map(p+e.yyx)-map(p-e.yyx)));
 n=normalize(n+.05*vec3(sin(p.y*5.+uTime*.5),sin(p.x*6.-uTime*.4),0.));if(uStrip<.5)n.x*=-side;
 vec3 r=reflect(vec3(0.,0.,-1.),n);float fr=pow(1.-clamp(n.z,0.,1.),4.);
 vec3 c=room(r)*mix(mix(uA,uB,.5+.5*n.y),vec3(1.),fr*.6);
 c=c*(2.51*c+.03)/(c*(2.43*c+.59)+.14);c=pow(clamp(c,0.,1.),vec3(1./2.2));gl_FragColor=vec4(c*al,al);}`;
const LOOKS={dark:[[1,.47,.09],[1,.72,.3],[.05,.03,.01]],light:[[.03,.26,1],[.36,.66,1],[.02,.05,.16]]};

const shader=(type,src)=>{const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s;};
let U,strip=0,free=0,on=false,raf=0,time=0,last=0,wait=0,slow=0,scale=Math.min(devicePixelRatio||1,1.25);
if(gl&&box){
 const pr=gl.createProgram();gl.attachShader(pr,shader(gl.VERTEX_SHADER,'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}'));gl.attachShader(pr,shader(gl.FRAGMENT_SHADER,FRAG));gl.linkProgram(pr);gl.useProgram(pr);
 gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);gl.enableVertexAttribArray(0);gl.bindAttribLocation(pr,0,'a');gl.vertexAttribPointer(gl.getAttribLocation(pr,'a'),2,gl.FLOAT,false,0,0);
 U=n=>gl.getUniformLocation(pr,n);U=Object.fromEntries(['uSize','uTime','uFree','uStrip','uA','uB','uBack'].map(n=>[n,U(n)]));
 box.append(canvas);
}
function draw(){
 if(!canvas.width||box.hidden)return;
 const [a,b,c]=LOOKS[root.dataset.theme==='light'?'light':'dark'];
 gl.viewport(0,0,canvas.width,canvas.height);gl.uniform2f(U.uSize,canvas.width,canvas.height);gl.uniform1f(U.uTime,time);gl.uniform1f(U.uFree,free);gl.uniform1f(U.uStrip,strip);
 gl.uniform3fv(U.uA,a);gl.uniform3fv(U.uB,b);gl.uniform3fv(U.uBack,c);gl.drawArrays(gl.TRIANGLES,0,3);
}
function fit(){
 const sub=hero.querySelector('.hero-subquestion').getBoundingClientRect();box.style.top=Math.ceil(sub.bottom-box.parentNode.getBoundingClientRect().top+8)+'px';   // starts under the writing
 const w=box.clientWidth,h=box.clientHeight,mid=w/2,r=document.createRange();let half=hero.querySelector('.slot31').clientHeight*1.12;   // the symbol is about 1.55 times as wide as its slot is high
 for(const el of hero.querySelectorAll('.world>*,.actions>*,.webinar-banner:not([hidden]),.motion-toggle:not([hidden])')){r.selectNodeContents(el);
  for(const b of [...r.getClientRects(),...(el.matches('h1,p')?[]:[el.getBoundingClientRect()])])half=Math.max(half,b.right-mid,mid-b.left);}
 half+=30;box.half=half;free=(mid-half)/(h/2);
 box.hidden=mid-half<110;                                                          // no room at the sides: no liquid
 if(box.hidden)return;
 const W=Math.round(w*scale),Hh=Math.round(h*scale);if(canvas.width!==W||canvas.height!==Hh){canvas.width=W;canvas.height=Hh;}
 draw();
}
// It moves slowly, so 30 frames a second are plenty. A slow computer gets a lower resolution.
function loop(t){raf=0;const ms=t-last;last=t;wait+=ms;
 if(wait>30){time+=Math.min(.1,wait/1000);wait=0;draw();}
 slow=ms>24&&ms<400?slow+1:Math.max(0,slow-2);if(slow>12&&scale>.5){slow=0;scale*=.75;fit();}
 run();}
function run(){if(!raf&&on&&!document.hidden&&!box.hidden&&animated())raf=requestAnimationFrame(loop);}
if(U){
 fit();document.fonts.ready.then(fit);
 new ResizeObserver(()=>{box.hidden=false;fit();run();}).observe(hero);addEventListener('resize',()=>{box.hidden=false;fit();run();});
 new MutationObserver(()=>requestAnimationFrame(()=>{box.hidden=false;fit();run();})).observe(root,{attributes:true,attributeFilter:['lang','data-theme']});
 new MutationObserver(run).observe(toggle,{attributes:true,attributeFilter:['aria-pressed']});
 new IntersectionObserver(es=>{on=es.at(-1).isIntersecting;last=performance.now();run();}).observe(hero);
 document.addEventListener('visibilitychange',()=>{last=performance.now();run();});
}

/* a picture that fails to arrive is asked for again, up to four times */
addEventListener('error',e=>{const i=e.target;if(i?.tagName!=='IMG')return;const n=+(i.dataset.again||0);if(n>3)return;i.dataset.again=n+1;setTimeout(()=>{i.loading='eager';i.src=i.src.split('?')[0]+'?again='+(n+1);},500*(n+1)*(n+1));},true);
(()=>{
const root=document.documentElement,$=(s,c=document)=>c.querySelector(s),$$=(s,c=document)=>[...c.querySelectorAll(s)],D=window.TRT,reduced=matchMedia('(prefers-reduced-motion:reduce)');
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const play=t=>`<span class="play"><svg class="i"><use href="#i-play"/></svg>${esc(t)}</span>`;
const stepCard=s=>`<button class="step" type="button" data-v="S${s.n}" aria-haspopup="dialog"><span class="pic"><img src="img/${s.img}.webp" alt="" width="512" height="375" loading="lazy" decoding="async">${s.n===3?'<span class="note"><b>₹10,000 → ₹1 crore</b><span>Illustrative example</span></span>':''}${play(s.t)}</span><span class="txt"><span class="lab"><em>Step ${s.n}</em><small>${esc(s.g)}</small></span><strong>${esc(s.h)}</strong><span>${esc(s.p)}</span></span></button>`;
$('#user-steps').innerHTML=D.steps.slice(0,3).map(stepCard).join('');$('#career-steps').innerHTML=D.steps.slice(3).map(stepCard).join('');
$('#costs').innerHTML=D.costs.map(c=>`<div class="role"><b>${esc(c[0])}</b><div><strong>${c[1]}</strong><small>${esc(c[2])}</small>${c[3]?`<small>${esc(c[3])}</small>`:''}</div><span class="go"><a href="${esc(c[5])}" target="_blank" rel="noopener noreferrer">${esc(c[4])}</a><a href="${esc(c[7])}" target="_blank" rel="noopener noreferrer">${esc(c[6])}</a></span></div>`).join('');
$('#lessons').innerHTML=D.les.map(l=>`<button class="lesson" type="button" data-v="L${l.n}" aria-haspopup="dialog"><span class="pic"><img src="img/${l.img}.webp" alt="" width="512" height="375" loading="lazy" decoding="async">${play(l.t)}</span><span class="txt"><span class="lab"><em>LESSON ${String(l.n).padStart(2,"0")}</em><small>${esc(l.g)}</small></span><strong>${esc(l.h)}</strong><span>${esc(l.p)}</span></span></button>`).join('');
$('#nums').innerHTML=D.les.map((l,i)=>`<button type="button" aria-label="Lesson ${l.n}: ${esc(l.h)}">${l.n}</button>`).join('');
{const doc=p=>`<div class="doc"><h3>${esc(p.h)}</h3><p>${esc(p.p)}</p><div>${p.f.map(([n,u])=>`<a href="${esc(u)}" target="_blank" rel="noopener noreferrer" data-n="${esc(n)}">${esc(n)}</a>`).join('')}</div></div>`,row=(t,x)=>`<li><button type="button" class="vid" data-v="${t}${x.n}" aria-haspopup="dialog"><em>${x.n}</em><strong>${esc(x.h)}</strong><span>${esc(x.t)}</span></button></li>`,list=(h,q)=>(h?`<h3>${h}</h3>`:'')+`<ol>${q}</ol>`;
 $('#pg0').innerHTML=list('Choose Your Learning Journey',D.steps.map(x=>row('S',x)).join(''))+list('28 detailed business lessons',D.les.slice(0,10).map(x=>row('L',x)).join(''));$('#pg1').innerHTML=list('',D.les.slice(10).map(x=>row('L',x)).join(''));$('#pg2').innerHTML=D.pdf.slice(0,4).map(doc).join('');$('#pg3').innerHTML=D.pdf.slice(4).map(doc).join('');}
$('#nodes').innerHTML=D.nodes.map(n=>`<li class="eco-node">${esc(n)}</li>`).join('');
$('#social').innerHTML=D.social.map(([n,u])=>`<a href="${esc(u)}" target="_blank" rel="noopener noreferrer">${esc(n)}</a>`).join('');

/* the 3D answers what you point at */
const hi=(k,sel)=>$$(sel).forEach((el,i)=>{const on=()=>dispatchEvent(new CustomEvent('trt:hi',{detail:{[k]:i}})),off=()=>dispatchEvent(new CustomEvent('trt:hi',{detail:{}}));el.addEventListener('pointerenter',on);el.addEventListener('pointerleave',off);el.addEventListener('focusin',on);el.addEventListener('focusout',off);});
hi('cost','.role');hi('user','#user-steps .step');hi('career','#career-steps .step');hi('eco','.eco-node');

/* lesson wall */
{const w=$('#lessons'),cs=$$('.lesson',w),ns=$$('#nums button');let at=-1,q=false;
 const turn=()=>{q=false;const mid=w.scrollLeft+w.clientWidth/2;let best=0,bd=1e9;for(let i=0;i<cs.length;i++){const c=cs[i],d=(c.offsetLeft+c.offsetWidth/2-mid)/c.offsetWidth,a=Math.abs(d);if(a<bd){bd=a;best=i;}if(a<5&&!reduced.matches){const k=Math.max(-2.4,Math.min(2.4,d));c.style.setProperty('--r',(-k*8).toFixed(2)+'deg');c.style.setProperty('--z','0px');}}
  if(best!==at){cs[at]?.classList.remove('on');ns[at]?.removeAttribute('aria-current');at=best;cs[at].classList.add('on');ns[at].setAttribute('aria-current','true');}};
 const go=i=>{const c=cs[Math.max(0,Math.min(cs.length-1,i))];w.scrollTo({left:c.offsetLeft+c.offsetWidth/2-w.clientWidth/2,behavior:reduced.matches?'auto':'smooth'});};
 w.addEventListener('scroll',()=>{if(!q){q=true;requestAnimationFrame(turn);}},{passive:true});addEventListener('resize',turn);ns.forEach((b,i)=>b.addEventListener('click',()=>go(i)));$('#prev').addEventListener('click',()=>go(at-1));$('#next').addEventListener('click',()=>go(at+1));
 if(innerWidth>900)w.scrollLeft=cs[1].offsetLeft+cs[1].offsetWidth/2-w.clientWidth/2;w.addEventListener('keydown',e=>{if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();go(at+(e.key==='ArrowRight'?1:-1));}});turn();}

/* player */
const NAMES={hi:'हिंदी',en:'English',ta:'தமிழ்',te:'తెలుగు',kn:'ಕನ್ನಡ',ml:'മലയാളം'},dlg=$('#player');let open=null,framed=!/claude|localhost/.test(location.hostname)||new URLSearchParams(location.search).has('yt');
function show(l){const v=D.vid[open.id],id=v[l];open.l=l;$$('#pl button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.l===l)));$('#py').href='https://youtu.be/'+id;const s=$('#ps');s.textContent='';
 if(framed){const f=document.createElement('iframe');f.src=`https://www.youtube-nocookie.com/embed/${id}?autoplay=1&playsinline=1`;f.allow='accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share';f.allowFullscreen=true;f.referrerPolicy='strict-origin-when-cross-origin';f.title=open.h;s.append(f);}
 else{const i=new Image();i.src=`img/${open.img}.webp`;i.alt='';const a=document.createElement('a');a.className='btn';a.href='https://youtu.be/'+id;a.target='_blank';a.rel='noopener';a.textContent=$('#py').textContent;s.append(i,a);}}
document.addEventListener('click',e=>{const b=e.target.closest('[data-v]');if(!b)return;const id=b.dataset.v,it=(id[0]==='S'?D.steps:D.les)[id.slice(1)-1];open={id,img:it.img,h:$('strong',b).textContent};$('#pk').textContent=$('em',b).textContent;$('#pt').textContent=open.h;const v=D.vid[id];$('#pl').innerHTML=Object.keys(NAMES).map(l=>`<button type="button" data-l="${l}" ${v[l]?'':'disabled'}>${NAMES[l]}</button>`).join('');show(v[root.lang]?root.lang:v.hi?'hi':Object.keys(v)[0]);dlg.showModal();});
$('#pl').addEventListener('click',e=>{const b=e.target.closest('button');if(b&&!b.disabled)show(b.dataset.l);});$('#pc').addEventListener('click',()=>dlg.close());dlg.addEventListener('click',e=>{if(e.target===dlg)dlg.close();});dlg.addEventListener('close',()=>{$('#ps').textContent='';});

/* languages */
{const pick=$('#siteLanguage'),keys=[],w=document.createTreeWalker(document.body,4);let n;while(n=w.nextNode()){const t=n.textContent.trim();if(t&&!n.parentElement.closest('script,style,select,.webinar,.banner,#languageCode,dialog')||n.parentElement?.id==='py')keys.push([n,n.textContent,t]);}
 const LN={hi:'Hindi',en:'English',ta:'Tamil',te:'Telugu',kn:'Kannada',ml:'Malayalam'};
 const set=(l,save)=>{if(!LN[l])l='en';const d=D.lang[l]||{};for(const [n,o,t] of keys)n.textContent=o.replace(t,()=>d[t]??t);root.lang=l;pick.value=l;$('#languageCode').textContent=l.toUpperCase();document.title=`${d['Trade Referral Tagging']||'Trade Referral Tagging'} | ${d['Learn, Tag, Earn & Keep Growing']||'Learn, Tag, Earn & Keep Growing'}`;$$('.doc a').forEach(a=>a.classList.toggle('me',a.dataset.n===LN[l]));if(save)try{localStorage.setItem('trt-language',l)}catch{}};
 pick.addEventListener('change',()=>set(pick.value,true));let l=new URLSearchParams(location.search).get('lang');if(!l)try{l=localStorage.getItem('trt-language')}catch{}set(l||'en');}

/* theme: the new one spreads out from the switch */
{const b=$('#themeToggle'),m=$('meta[name=theme-color]'),sync=()=>{const l=root.dataset.theme==='light';b.setAttribute('aria-pressed',String(l));m.content=l?'#ffffff':'#050403';};
 const flip=()=>{root.dataset.theme=root.dataset.theme==='light'?'dark':'light';sync();try{localStorage.setItem('trt-theme',root.dataset.theme)}catch{}};
 b.addEventListener('click',()=>{if(!document.startViewTransition||reduced.matches){flip();return;}const r=b.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2,R=Math.hypot(Math.max(x,innerWidth-x),Math.max(y,innerHeight-y));
  document.startViewTransition(async()=>{flip();await new Promise(f=>setTimeout(f,40));}).ready.then(()=>root.animate({clipPath:[`circle(0 at ${x}px ${y}px)`,`circle(${R}px at ${x}px ${y}px)`]},{duration:620,easing:'cubic-bezier(.5,0,.2,1)',pseudoElement:'::view-transition-new(root)'})).catch(()=>{});});sync();}

/* the lesson in focus grows, the others step back; it stays chosen across the gaps so nothing flickers */
{const w=$('#lessons'),cs=$$('.lesson',w);let over=null,key=null;
 const show=()=>{const b=over||key||$('.lesson.on',w)||cs[0];cs.forEach(c=>c.classList.toggle('big',c===b));};
 w.addEventListener('pointerover',e=>{if(e.pointerType!=='mouse')return;const c=e.target.closest('.lesson');if(c&&c!==over){over=c;show();}});
 w.addEventListener('pointerleave',()=>{over=null;show();});
 w.addEventListener('focusin',e=>{const c=e.target.closest('.lesson');key=c&&c.matches(':focus-visible')?c:null;if(key){over=null;key.scrollIntoView({inline:'center',block:'nearest',behavior:reduced.matches?'auto':'smooth'});}show();});
 w.addEventListener('focusout',()=>{key=null;show();});
 w.addEventListener('keydown',e=>{if(e.key.startsWith('Arrow')){over=key=null;show();}});
 let was=null;const mo=new MutationObserver(()=>{const c=$('.lesson.on',w);if(c!==was){was=c;show();}});cs.forEach(c=>mo.observe(c,{attributes:true,attributeFilter:['class']}));show();}

/* one big book: the cover opens on every video, the next leaf turns to the PDF guides */
{const b=$('#book'),pages=$$('.pg[data-p]',b),cover=$('#bookCover'),V=$('#bkV'),P=$('#bkP'),C=$('#bkC');
 const set=(s,focus)=>{b.classList.toggle('open',s>0);b.classList.toggle('two',s===2);cover.setAttribute('aria-expanded',String(s>0));cover.inert=s>0;
  for(const p of pages){const n=+p.dataset.p;p.inert=!(s===1&&n<2||s===2&&n>1);}
  V.setAttribute('aria-pressed',String(s===1));P.setAttribute('aria-pressed',String(s===2));$('.marks',b).inert=s===0;
  if(focus)focus.focus({preventScroll:true});};
 cover.addEventListener('click',()=>{set(1,$('.vid',b));const r=b.getBoundingClientRect(),bar=($('header')?.offsetHeight||0)+14;if(r.top<bar||r.bottom>innerHeight)scrollBy({top:r.height+bar>innerHeight?r.top-bar:r.bottom-innerHeight+14,behavior:reduced.matches?'auto':'smooth'});});
 V.addEventListener('click',()=>set(1));P.addEventListener('click',()=>set(2));C.addEventListener('click',()=>set(0,cover));
 b.addEventListener('keydown',e=>{if(e.key==='Escape'&&b.classList.contains('open')){e.stopPropagation();set(0,cover);}});set(0);}

/* headlines and taglines grow until they fill the width of the page, in as few lines as read well */
const fit=()=>{const ph=innerWidth<=900,go=(q,min,max,cap=6)=>$$(q).forEach(e=>{const W=e.parentElement.closest('.wrap,.market,.copy')&&!e.closest('.top31')&&e.clientWidth;if(!W)return;if(e.childElementCount===0&&/\d-[a-z]/.test(e.textContent))e.firstChild.data=e.textContent.replace(/(\d-)([a-z])/g,'$1\u2060$2');const s=e.style;s.whiteSpace='nowrap';s.width='max-content';s.maxWidth='none';s.fontSize='100px';const w=e.offsetWidth;s.whiteSpace=s.width=s.maxWidth='';
  let n=1,f=0;for(;n<=cap;n++){f=W/w*100*n*(n>1?.985:.995);if(f>=min||n===cap)break;}f=Math.min(f,max);s.textWrap=n>1?'balance':'';s.fontSize=f+'px';const lh=()=>parseFloat(getComputedStyle(e).lineHeight);for(let i=0;i<40&&(e.offsetHeight>n*lh()+4||e.scrollWidth>e.clientWidth+1);i++)s.fontSize=(f*=.985)+'px';});
 const u=innerWidth/100;go('.head h2:not(#eco-t),.lessons .head h3,.cost h2,.pdf h2,.end h2,#eco-t>*',ph?30:3*u,ph?60:8.2*u);go('.calc strong',ph?30:3*u,ph?44:6.6*u);{const e=$('.top31 h1'),s=e.style;s.fontSize='';s.whiteSpace='nowrap';s.width='max-content';s.fontSize='100px';const w=e.offsetWidth,W=$('.top31 .hero').clientWidth,one=W/w*99;s.width='';const c=ph?60:Math.min(5.3*u,innerHeight*.112,112);if(one<(ph?21:30)){s.whiteSpace='normal';let f=Math.min(c,one*1.8);s.fontSize=f+'px';for(let i=0;i<30&&e.offsetHeight>2.3*parseFloat(getComputedStyle(e).lineHeight);i++)s.fontSize=(f*=.97)+'px';}else s.fontSize=Math.min(c,one)+'px';}if(!ph){go('.market .say span',Math.max(19,1.32*u),2.7*u);go('.market .say strong',3*u,6*u);}else $$('.market .say>*').forEach(e=>e.style.fontSize=e.style.textWrap='');if(ph)$$('.lead,.cap,.path .intro>p:not(.kick,.price,.cta,.fine)').forEach(e=>e.style.fontSize=e.style.textWrap='');else go('.lead,.cap',Math.max(19,1.32*u),2.7*u);};
{let w=0;const again=()=>{if(innerWidth!==w){w=innerWidth;fit();}};again();addEventListener('resize',again);document.fonts?.ready.then(fit);document.fonts?.addEventListener?.('loadingdone',()=>setTimeout(fit));new MutationObserver(()=>{fit();for(const d of [250,900,2500])setTimeout(fit,d);}).observe(root,{attributes:true,attributeFilter:['lang']});}

/* arrivals, count-up, menu marker, motion button */
{const io=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){io.unobserve(e.target);e.target.classList.add('in');}}),{rootMargin:'0px 0px -8% 0px'});$$('.head>*,.market .copy>*,.intro,.step,.cost .copy>*,.pdf .copy>*,.end .copy>*').forEach(e=>{e.classList.add('rise');io.observe(e);});
 const c=$('#count');if(!reduced.matches){const o=new IntersectionObserver(es=>{if(!es.some(e=>e.isIntersecting))return;o.disconnect();c.style.minWidth=c.offsetWidth/parseFloat(getComputedStyle(c).fontSize)+'em';const t0=performance.now();(function f(t){const p=Math.min(1,(t-t0)/1500),k=1-(1-p)**4;c.textContent='$'+(63.2*k).toFixed(1);if(p<1)requestAnimationFrame(f);})(t0);},{threshold:.6});o.observe(c);}
 const ls=$$('header nav a'),so=new IntersectionObserver(es=>es.forEach(e=>{const a=ls.find(a=>a.hash==='#'+e.target.id);if(a)e.isIntersecting?a.setAttribute('aria-current','true'):a.removeAttribute('aria-current');}),{rootMargin:'-45% 0px -50% 0px'});ls.forEach(a=>so.observe($(a.hash)));
 const mt=$('#motionToggle');mt.hidden=!reduced.matches;mt.addEventListener('click',()=>{const on=mt.getAttribute('aria-pressed')!=='true';mt.setAttribute('aria-pressed',String(on));mt.textContent=on?'Pause animation':'Play animation';},true);}
})();
/* buttons lean to the pointer and let go of a few bubbles when pressed */
(()=>{const S='.btn,.round,.tabs button,.doc a.me,.role .go a:first-child',calm=matchMedia('(prefers-reduced-motion:reduce)');let on=null;const rest=b=>['--mx','--my','--rx','--ry'].forEach(k=>b.style.removeProperty(k));
addEventListener('pointermove',e=>{if(e.pointerType!=='mouse')return;const b=e.target.closest?.(S);if(on&&on!==b)rest(on);on=b||null;if(!b||calm.matches)return;const r=b.getBoundingClientRect(),x=Math.max(0,Math.min(1,(e.clientX-r.left)/r.width)),y=Math.max(0,Math.min(1,(e.clientY-r.top)/r.height));b.style.setProperty('--mx',(x*100).toFixed(1)+'%');b.style.setProperty('--my',(y*100).toFixed(1)+'%');b.style.setProperty('--rx',((.5-y)*16).toFixed(1)+'deg');b.style.setProperty('--ry',((x-.5)*Math.min(16,1500/r.width)).toFixed(1)+'deg');},{passive:true});
addEventListener('pointerdown',e=>{const b=e.target.closest?.(S+',.step,.lesson,.switch');if(!b||calm.matches||e.button)return;const host=b.closest('dialog')||document.body,x=e.clientX,y=e.clientY;for(let i=0;i<7;i++){const s=document.createElement('i'),d=5+Math.random()*10,a=-Math.PI*(.12+.76*(i+.5)/7),l=30+Math.random()*42;s.className='bub';s.setAttribute('aria-hidden','true');s.style.cssText=`width:${d}px;height:${d}px;left:${x-d/2}px;top:${y-d/2}px`;host.append(s);s.animate([{transform:'scale(.2)',opacity:1},{transform:`translate(${Math.cos(a)*l}px,${Math.sin(a)*l}px) scale(1)`,opacity:1,offset:.6,easing:'ease-in'},{transform:`translate(${Math.cos(a)*l*1.1}px,${Math.sin(a)*l-14}px) scale(1.3)`,opacity:0}],{duration:520+Math.random()*180,easing:'cubic-bezier(.15,.8,.3,1)'}).finished.finally(()=>s.remove());}},{passive:true});})();

/* "Learn First Step": pictures and 3D that arrive during the trip move the page, so the landing is checked until it holds; the visitor's own scroll always wins */
(()=>{const b=document.querySelector('a[href="#first-steps"]'),t=document.getElementById('first-steps');if(!b||!t)return;let run=0;
const stop=()=>{run=0;};for(const e of ['wheel','touchstart','pointerdown','keydown'])addEventListener(e,stop,{passive:true,capture:true});
b.addEventListener('click',()=>{const me=run=performance.now();let last=-1,still=0;const pad=()=>(parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop)||84)+(parseFloat(getComputedStyle(t).scrollMarginTop)||0);
 const look=()=>{if(run!==me)return;if(performance.now()-me>6000){run=0;return;}still=Math.abs(scrollY-last)<1?still+1:0;last=scrollY;
  const off=t.getBoundingClientRect().top-pad();if(still>1&&Math.abs(off)>1.5&&scrollY>0){scrollBy({top:off,behavior:Math.abs(off)>160&&!matchMedia('(prefers-reduced-motion:reduce)').matches?'smooth':'instant'});still=0;}setTimeout(look,90);};setTimeout(look,160);});})();

(() => {
 const root=document.documentElement;
 const reduced=matchMedia('(prefers-reduced-motion:reduce)');
 const phone=root.classList.contains('phone');   // set in the page head
 const $=(s,c=document)=>c.querySelector(s), $$=(s,c=document)=>[...c.querySelectorAll(s)];
 const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
 // Page positions are cached, so scrolling never forces a layout.
 const spots=new Map(),spot=el=>{if(!spots.has(el)){const b=el.getBoundingClientRect();spots.set(el,{top:b.top+scrollY,height:b.height});}const s=spots.get(el),top=s.top-pageY;return {top,bottom:top+s.height,height:s.height};};
 let pageY=scrollY;addEventListener('scroll',()=>{pageY=scrollY;},{passive:true});
 new ResizeObserver(()=>spots.clear()).observe(document.body);

 /* ---- update check (same behaviour as V19, button only shows when there is something newer) ---- */
 {
  const version=22, button=$('#previewRefresh'); let next=version;
  const reload=()=>{const u=new URL(location.href);u.searchParams.set('preview',String(Date.now()));location.replace(u.toString());};
  button.addEventListener('click',reload);
  const check=async()=>{
   if(document.hidden)return;
   try{
    const r=await fetch('./site-version.json?t='+Date.now(),{cache:'no-store',credentials:'same-origin'});
    if(!r.ok)return;
    const v=Number((await r.json()).version);
    if(v>version&&v!==next){next=v;button.textContent='New version available · Refresh';button.dataset.update='true';button.hidden=false;
     if(scrollY<80&&!document.activeElement?.matches('iframe'))reload();}
   }catch{}
  };
  addEventListener('focus',check);document.addEventListener('visibilitychange',check);setInterval(check,30000);
 }

 /* ---- play/pause button, only for visitors who asked for reduced motion ---- */
 {
  const toggle=$('#motionToggle');let opted=false;
  const labels={en:['Play animation','Pause animation'],hi:['एनीमेशन चलाएँ','एनीमेशन रोकें'],ta:['அனிமேஷனை இயக்கு','அனிமேஷனை நிறுத்து'],te:['యానిమేషన్ ప్రారంభించండి','యానిమేషన్ ఆపండి'],kn:['ಅನಿಮೇಷನ್ ಪ್ರಾರಂಭಿಸಿ','ಅನಿಮೇಷನ್ ನಿಲ್ಲಿಸಿ'],ml:['ആനിമേഷൻ പ്രവർത്തിപ്പിക്കുക','ആനിമേഷൻ നിർത്തുക']};
  const update=()=>{const t=labels[root.lang]||labels.en;toggle.hidden=!reduced.matches;toggle.textContent=t[opted?1:0];toggle.setAttribute('aria-pressed',String(opted));};
  toggle.addEventListener('click',()=>{opted=!opted;update();});
  reduced.addEventListener('change',()=>{opted=false;update();});
  new MutationObserver(update).observe(root,{attributes:true,attributeFilter:['lang']});update();
 }

 /* ---- light/dark wipe from the button ---- */
 {
  const btn=$('#themeToggle'),meta=$('meta[name="theme-color"]');
  const sync=()=>{const light=root.dataset.theme==='light';btn.setAttribute('aria-pressed',String(light));meta.content=light?'#ffffff':'#050504';};
  const flip=()=>{root.dataset.theme=root.dataset.theme==='light'?'dark':'light';sync();try{localStorage.setItem('trt-theme',root.dataset.theme)}catch{}};
  btn.addEventListener('click',()=>{
   if(!document.startViewTransition||reduced.matches||phone){flip();return;}
   const b=btn.getBoundingClientRect(),x=b.left+b.width/2,y=b.top+b.height/2,r=Math.hypot(Math.max(x,innerWidth-x),Math.max(y,innerHeight-y));
   document.startViewTransition(flip).ready.then(()=>root.animate({clipPath:[`circle(0px at ${x}px ${y}px)`,`circle(${r}px at ${x}px ${y}px)`]},{duration:380,easing:'cubic-bezier(.4,0,.2,1)',pseudoElement:'::view-transition-new(root)'})).catch(()=>{});
  });
  sync();
 }

 /* ---- menu highlight that stretches to the next tab ---- */
 {
  const nav=$('.section-nav'),links=$$('a',nav);let active=null;
  const move=(a)=>{
   if(!a){nav.classList.remove('has-ink');return;}
   const end=links.at(-1),w=end.offsetLeft+end.offsetWidth,l=a.offsetLeft,r=w-(l+a.offsetWidth);   // clipped, not resized: no layout while it stretches
   const right=active&&a.offsetLeft>active.offsetLeft;
   nav.style.setProperty('--dl',right?'.09s':'0s');nav.style.setProperty('--dr',right?'0s':'.09s');
   nav.style.setProperty('--w',w+'px');nav.style.setProperty('--l',l+'px');nav.style.setProperty('--r',r+'px');nav.classList.add('has-ink');
   if(nav.scrollWidth>nav.clientWidth)nav.scrollTo({left:a.offsetLeft-nav.clientWidth/2+a.offsetWidth/2,behavior:'smooth'});
  };
  const setActive=a=>{if(a===active)return;links.forEach(x=>x===a?x.setAttribute('aria-current','true'):x.removeAttribute('aria-current'));move(a);active=a;};
  const map=new Map(links.map(a=>[$(a.getAttribute('href')),a]));
  const io=new IntersectionObserver(es=>{for(const e of es)e.target.__on=e.isIntersecting;const hit=[...map.keys()].find(s=>s.__on);setActive(hit?map.get(hit):null);},{rootMargin:'-45% 0px -50% 0px'});
  map.forEach((_,s)=>io.observe(s));
  if(matchMedia('(hover:hover)').matches){links.forEach(a=>a.addEventListener('pointerenter',()=>move(a)));nav.addEventListener('pointerleave',()=>move(active));}
  addEventListener('resize',()=>move(active));new MutationObserver(()=>requestAnimationFrame(()=>move(active))).observe(root,{attributes:true,attributeFilter:['lang']});
 }

 /* ---- magnetic buttons ---- */
 if(matchMedia('(hover:hover) and (pointer:fine)').matches&&!reduced.matches){
  const els=$$('.magnetic');
  addEventListener('pointermove',e=>{for(const el of els){
   const b=el.getBoundingClientRect();if(b.bottom<-80||b.top>innerHeight+80)continue;
   const dx=e.clientX-(b.left+b.width/2),dy=e.clientY-(b.top+b.height/2);
   const near=Math.abs(dx)<b.width/2+48&&Math.abs(dy)<b.height/2+48;
   el.style.transform=near?`translate(${dx*.1}px,${dy*.12}px)`:'';
  }},{passive:true});
 }

 /* ---- text decode, English only (never fights the translator) ---- */
 const running=new Set();
 new MutationObserver(()=>{for(const r of running)r.stop=true;running.clear();}).observe(root,{attributes:true,attributeFilter:['lang']});
 const glyphs='ABCDEFGHJKLMNPRSTUVXYZ0123456789$%+';
 function decode(el){
  if(root.lang!=='en'||reduced.matches||matchMedia('(max-width:900px)').matches)return;   // relayouts every frame, too heavy for phones
  const node=[...el.childNodes].find(n=>n.nodeType===3&&n.textContent.trim());if(!node)return;
  const target=node.textContent,t0=performance.now(),run={stop:false};running.add(run);
  (function frame(t){
   if(run.stop)return;
   const p=clamp((t-t0)/380,0,1),k=Math.floor(p*target.length);
   node.textContent=p===1?target:target.slice(0,k)+[...target.slice(k)].map(c=>/\s/.test(c)?c:glyphs[Math.random()*glyphs.length|0]).join('');
   if(p<1)requestAnimationFrame(frame);else running.delete(run);
  })(t0);
 }

 /* ---- odometer ---- */
 const src=$('.odo-src');let rollOdo=()=>{};
 if(src){
  const text=src.textContent.trim(),odo=document.createElement('span');odo.className='odo';odo.setAttribute('aria-hidden','true');
  const sr=document.createElement('span');sr.className='sr-only';sr.textContent=text;
  let i=0;
  for(const c of text){
   if(/\d/.test(c)){const col=document.createElement('span');col.className='odo-col';const strip=document.createElement('span');strip.className='odo-strip';strip.style.setProperty('--d',(i++*.09)+'s');strip.dataset.to=c;
    strip.innerHTML='0123456789'.split('').map(d=>`<span>${d}</span>`).join('');col.append(strip);odo.append(col);}
   else{const s=document.createElement('span');s.textContent=c;odo.append(s);}
  }
  src.replaceWith(sr,odo);
  rollOdo=()=>$$('.odo-strip',odo).forEach(s=>s.style.transform=`translateY(${-s.dataset.to*10}%)`);
  if(reduced.matches)rollOdo();
 }

 /* ---- reveals ---- */
 {
  const io=new IntersectionObserver(es=>{for(const e of es){if(!e.isIntersecting)continue;io.unobserve(e.target);e.target.classList.add('in');if(e.target.classList.contains('decode'))decode(e.target);}},{rootMargin:'0px 0px -12% 0px',threshold:.05});
  $$('.reveal,.mask-reveal').forEach(el=>io.observe(el));
  const odo=$('.odo');if(odo){const o=new IntersectionObserver(es=>{if(es.some(e=>e.isIntersecting)){o.disconnect();rollOdo();}},{threshold:.4});o.observe(odo);}
 }

 /* ---- phones: the sign as a ready-made animation (same frames as the 3D), decoded off the main thread ---- */
 if(phone){
  const toggle=$('#motionToggle'),imgs=$$('.slot').map(slot=>{const img=new Image();img.className='sign';img.alt='';img.kind={chain:'chain',market:'discs',drip:'drip'}[slot.dataset.scene]||'sign';slot.append(img);return img;});
  const loaded=new Map();                                   // each file is fetched once, the still shows until it is ready
  const load=src=>{if(!loaded.has(src))loaded.set(src,new Promise((ok,no)=>{const i=new Image();i.onload=ok;i.onerror=()=>{loaded.delete(src);no();};i.src=src;}));return loaded.get(src);};
  const show=()=>{const color=root.dataset.theme==='light'?'blue':'gold',move=!reduced.matches||toggle.getAttribute('aria-pressed')==='true';
   for(const img of imgs){const file=`trt-phone-${img.kind}-${color}`,want=img.want=file+(move&&img.kind!=='drip'?'.webp':'-still.webp');
    img.src=file+'-still.webp';if(move)load(want).then(()=>{if(img.want===want)img.src=want;},()=>{});}};
  const io=new IntersectionObserver(es=>es.forEach(e=>e.target.classList.toggle('seen',e.isIntersecting)));imgs.forEach(i=>io.observe(i));   // off screen it does not float
  new MutationObserver(show).observe(root,{attributes:true,attributeFilter:['data-theme']});
  new MutationObserver(show).observe(toggle,{attributes:true,attributeFilter:['aria-pressed']});show();
 }

 /* ---- phones: a photo and play button until tapped, so the YouTube players never load while scrolling ---- */
 if(phone)for(const frame of $$('iframe.video')){
  const id=()=>frame.src.match(/embed\/([\w-]+)/)[1],b=document.createElement('button');let shown='';
  b.type='button';b.className='video poster';b.setAttribute('aria-label',frame.title);
  b.innerHTML='<img alt="" loading="lazy" decoding="async"><svg viewBox="0 0 68 48" aria-hidden="true"><rect width="68" height="48" rx="13" fill="#f03"/><path d="M27 14v20l18-10z" fill="#fff"/></svg>';
  const reset=()=>{if(id()===shown)return;shown=id();$('img',b).src=`https://i.ytimg.com/vi/${shown}/maxresdefault.jpg`;frame.classList.remove('play');b.style.display='';};   // the language menu swaps the video
  b.addEventListener('click',()=>{b.style.display='none';frame.classList.add('play');frame.src=`https://www.youtube-nocookie.com/embed/${shown}?autoplay=1&playsinline=1`;frame.focus();});
  frame.before(b);new MutationObserver(reset).observe(frame,{attributes:true,attributeFilter:['src']});reset();
 }

 /* ---- steps: active one lit, the rest dimmed ---- */
 {
  const box=$('.steps');
  if(box&&!reduced.matches){
   const steps=$$('.step',box),fill=$('.steps-fill',box);let ticking=false;
   const update=()=>{ticking=false;const b=spot(box);if(b.bottom<0||b.top>innerHeight)return;
    const p=clamp((innerHeight*.72-b.top)/b.height,0,1);fill.style.transform=`scaleY(${p})`;
    box.classList.toggle('tracking',p>0&&p<1);
    const at=Math.min(steps.length-1,Math.floor(p*steps.length));
    steps.forEach((s,i)=>s.classList.toggle('on',p>0&&(p===1||i===at)));};
   addEventListener('scroll',()=>{if(!ticking){ticking=true;requestAnimationFrame(update);}},{passive:true});update();
  }else if(box){$$('.step',box).forEach(s=>s.classList.add('on'));}
 }

 /* ---- comparison scene: chain, then loop, then the question ---- */
 {
  const scene=$('.versus'),pin=$('.versus-pin'),panels=$$('.panel',scene),grow=$('.grow');
  const cuts=[[-1,0,.27,.35],[.35,.43,.63,.71],[.71,.79,2,3]];   // fade in from/to, fade out from/to
  const ramp=(a,b,x)=>clamp((x-a)/(b-a),0,1);
  let queued=false;
  const update=()=>{queued=false;
   if(scene.classList.contains('pinned')){
    const b=spot(scene);
    if(b.top<innerHeight&&b.bottom>0){const p=clamp(-b.top/(b.height-innerHeight),0,1);
     panels.forEach((el,i)=>{const [a,c,d,e]=cuts[i],inn=ramp(a,c,p),out=ramp(d,e,p),o=Math.min(inn,1-out);
      if(el.__o===o)return;el.__o=o;el.style.opacity=o;el.style.visibility=o>0?'visible':'hidden';el.style.transform=o===1?'none':`translateY(${(1-inn)*60-out*60}px)`;});}
   }
   if(grow&&!reduced.matches&&!phone){const t=spot(grow.parentElement).top;if(t<innerHeight*1.2&&t>-innerHeight)grow.style.transform=`scale(${.58+.42*ramp(innerHeight*.95,innerHeight*.25,t)})`;}
  };
  const fit=()=>{scene.classList.remove('pinned');panels.forEach(el=>{el.__o=null;el.style.cssText='';});
   const room=innerHeight-(innerWidth<=900?84:76);
   const fits=!reduced.matches&&!phone&&panels.every(el=>el.scrollHeight<=room);
   scene.classList.toggle('pinned',fits);spots.clear();update();};
  let w=innerWidth,h=innerHeight;
  addEventListener('scroll',()=>{if(!queued){queued=true;requestAnimationFrame(update);}},{passive:true});
  addEventListener('resize',()=>{if(innerWidth!==w||Math.abs(innerHeight-h)>120){w=innerWidth;h=innerHeight;fit();}});  // ignore the phone address bar
  new MutationObserver(()=>document.fonts.ready.then(fit)).observe(root,{attributes:true,attributeFilter:['lang']});
  document.fonts.ready.then(fit);fit();
 }

 /* ---- opportunities: the row itself expands, others dim ---- */
 {
  const rows=$$('.path'),list=$('.paths');
  rows.forEach(row=>$('.path-toggle',row).addEventListener('click',()=>{
   const open=!row.classList.contains('open');
   rows.forEach(r=>{const on=r===row&&open;r.classList.toggle('open',on);$('.path-toggle',r).setAttribute('aria-expanded',String(on));});
   list.classList.toggle('has-open',open);
   list.dataset.role=open?rows.indexOf(row):0;
  }));
 }

 /* ---- language change crossfades through blur ---- */
 {
  const picker=$('#siteLanguage');let off;
  const done=()=>{clearTimeout(off);requestAnimationFrame(()=>root.classList.remove('lang-swap'));};
  picker?.addEventListener('change',()=>{if(reduced.matches)return;root.classList.add('lang-swap');clearTimeout(off);off=setTimeout(done,1500);},{capture:true});
  new MutationObserver(done).observe(root,{attributes:true,attributeFilter:['lang']});
 }
})();

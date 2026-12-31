(() => {
  const picker=document.getElementById('siteLanguage');
  if(!picker) return;
  const languages=['en','hi','ta','te','kn','ml'];
  const videos={en:'Pb6Y-XwhsM0',hi:'5xl2LgIAiHk',ta:'TWDzksCS3Ak',te:'TwuwO3S_IdI',kn:'7UBD7Yx7w90',ml:'bcngJurJ4pY'};
  const keys=[];
  const walker=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);
  let node;
  while(node=walker.nextNode()){
    const parent=node.parentElement;
    if(!parent || !parent.closest('header,main,footer,#previewRefresh') || parent.closest('script,style,select,.language-select,.webinar-banner,.webinar-daily-label') || !node.textContent.trim()) continue;
    keys.push([node,node.textContent]);
  }
  const lookupCache=new Map();
  let request=0;
  async function changeLanguage(lang,remember=true){
    if(!languages.includes(lang))lang='en';
    const current=++request;
    let dict={};
    if(lang!=='en'){
      try{
        if(!lookupCache.has(lang)){
          const r=await fetch('i18n/'+lang+'.json?v=19');
          if(!r.ok)throw new Error('Language unavailable');
          lookupCache.set(lang,await r.json());
        }
        dict=lookupCache.get(lang);
      }catch(e){picker.value=document.documentElement.lang||'en';return;}
    }
    if(current!==request)return;
    for(const [n,original] of keys){
      const trimmed=original.trim();
      let value=dict[trimmed]??trimmed;
      if(lang==='en' && trimmed==='· Hindi · approx. 14 minutes')value='· English · approx. 15 minutes';
      n.textContent=original.match(/^\s*/)[0]+value+original.match(/\s*$/)[0];
    }
    document.documentElement.lang=lang;
    picker.value=lang;document.getElementById("languageCode").textContent=lang.toUpperCase();
    const video=videos[lang];
    const iframe=document.querySelector('#global-garner iframe.video');
    const link=document.querySelector('#global-garner .fine a');
    if(iframe && !iframe.src.includes('/embed/'+video))iframe.src='https://www.youtube-nocookie.com/embed/'+video;
    if(link)link.href='https://youtu.be/'+video;
    document.title=(dict['Trade Referral Tagging (TRT)']||'Trade Referral Tagging (TRT)')+' | '+(dict['Learn, Tag, Earn & Keep Growing']||'Learn, Tag, Earn & Keep Growing');
    if(remember){try{localStorage.setItem('trt-language',lang)}catch(e){}}
    const u=new URL(location.href);u.searchParams.set('lang',lang);history.replaceState(null,'',u);
  }
  picker.addEventListener('change',()=>changeLanguage(picker.value));
  let selected=new URL(location.href).searchParams.get('lang');
  if(!languages.includes(selected)){try{selected=localStorage.getItem('trt-language')}catch(e){}}
  changeLanguage(languages.includes(selected)?selected:'en',false);
})();

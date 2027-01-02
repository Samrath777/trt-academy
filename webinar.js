(() => {
 // Daily schedule config: the notice has no visitor-editable inputs.
 const WEBINAR = Object.freeze({timeZone:'Asia/Kolkata',hour:20,minute:0,showBeforeMinutes:30,joinUrl:'https://us06web.zoom.us/j/84799431950?pwd=wjS1g2Lh97HVWWbGxu6Y5qEVlgOEqg.1'});
 const clock = new Intl.DateTimeFormat('en-GB',{timeZone:WEBINAR.timeZone,hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'});
 function webinarState(date=new Date()){
  const parts=Object.fromEntries(clock.formatToParts(date).map(p=>[p.type,p.value]));
  const now=Number(parts.hour)*3600+Number(parts.minute)*60+Number(parts.second);
  const end=WEBINAR.hour*3600+WEBINAR.minute*60;
  const remaining=end-now;
  const visible=remaining>0&&remaining<=WEBINAR.showBeforeMinutes*60;
  const countdown=visible?String(Math.floor(remaining/60)).padStart(2,'0')+':'+String(remaining%60).padStart(2,'0'):'00:00';
  return {visible,countdown,remaining:visible?remaining:0};
 }
 // Explicit opt-in preview; normal users always follow the fixed IST schedule.
 function displayState(now,params,previewStarted){
  if(params.get('clean')==='1')return {visible:false,countdown:'00:00',remaining:0,preview:false};
  if(params.get('webinarPreview')==='1'){
   const remaining=Math.max(0,WEBINAR.showBeforeMinutes*60-Math.max(0,Math.floor((now.getTime()-previewStarted)/1000)));
   return {visible:remaining>0,countdown:String(Math.floor(remaining/60)).padStart(2,'0')+':'+String(remaining%60).padStart(2,'0'),remaining,preview:true};
  }
  return {...webinarState(now),preview:false};
 }
 function timeLabel(){const hour=WEBINAR.hour%12||12;return hour+(WEBINAR.minute?':'+String(WEBINAR.minute).padStart(2,'0'):'')+(WEBINAR.hour>=12?' PM':' AM');}
 if(typeof module!=='undefined'&&module.exports)module.exports={WEBINAR,webinarState,displayState,timeLabel};
 if(typeof document==='undefined')return;
 const banner=document.getElementById('webinarBanner'),countdown=document.getElementById('webinarCountdown'),join=document.getElementById('webinarJoin'),headline=document.getElementById('webinarHeadline'),overlayHeading=document.querySelector('.webinar-overlay-heading');
 if(!banner||!countdown||!join||!headline)return;
 join.href=WEBINAR.joinUrl;
 headline.textContent='Live Webinar Daily at '+timeLabel();
 const details=document.getElementById('webinarDetails'), copy=document.getElementById('copyWebinarDetails'), detailsTime=document.getElementById('webinarDetailsTime'),status=document.getElementById('webinarCopyStatus');
 if(detailsTime)detailsTime.textContent='Every day at '+timeLabel()+' IST';
 if(details&&copy){
   const summary=details.querySelector('summary');
   document.addEventListener('click',event=>{if(!details.contains(event.target))details.open=false;});
   details.addEventListener('keydown',event=>{if(event.key==='Escape'){details.open=false;summary?.focus();}});
   copy.addEventListener('click',async()=>{
      const text='Global Garner – Daily Live Webinar\nEvery day at '+timeLabel()+' IST\nMeeting ID: 847 9943 1950\nPasscode: 204304\nJoin live Zoom meeting: '+WEBINAR.joinUrl;
      try{await navigator.clipboard.writeText(text);status.textContent='Copied! Ready to share.';}
      catch(e){const input=document.createElement('textarea');input.value=text;input.setAttribute('readonly','');input.style.cssText='position:fixed;left:-9999px;top:0';document.body.appendChild(input);input.select();let ok=false;try{ok=document.execCommand('copy');}catch(err){}input.remove();status.textContent=ok?'Copied! Ready to share.':'Please select and copy the visible details.';}
   });
 }
 const params=new URLSearchParams(location.search),previewStarted=Date.now();
 let timer;
 function refresh(){
  clearTimeout(timer);
  const state=displayState(new Date(),params,previewStarted);
  if(overlayHeading)overlayHeading.textContent=state.preview?'Daily live webinar · Preview':'Daily live webinar';
  banner.hidden=!state.visible;
  if(state.visible)countdown.textContent=state.countdown;
  if(params.get('clean')==='1')return;
  timer=setTimeout(refresh,Math.max(10,1000-Date.now()%1000));
 }
 window.addEventListener('focus',refresh);
 document.addEventListener('visibilitychange',refresh);
 refresh();
})();
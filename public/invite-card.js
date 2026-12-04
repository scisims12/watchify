/* Watchify Movie Night Invitation Card
 * Client-only 1080x1350 canvas artwork. No paid image API or media upload.
 * Existing QR, room schedule, share/link and room permissions are reused.
 */
(() => {
  'use strict';
  const get=id=>document.getElementById(id);
  const modal=get('invitemodal'), reveal=get('open-invite-card');
  const builder=get('invite-card-builder'), titleInput=get('invite-card-title');
  const timeInput=get('invite-card-time'), canvas=get('invite-card-canvas');
  const status=get('invite-card-status'), scheduleBtn=get('invite-card-schedule');
  const qrContainer=get('inviteqr');
  if(!modal||!reveal||!builder||!titleInput||!timeInput||!canvas||!scheduleBtn||!qrContainer)return;

  const W=1080,H=1350;
  let lastScheduleKey='',pendingSchedule=null;
  const ctx=canvas.getContext('2d');
  if(!ctx){status.textContent='Invitation canvas is not supported by this browser.';return;}
  const joinURL=()=>location.origin+location.pathname+'#'+encodeURIComponent(code);
  const currentTitle=()=>titleInput.value.replace(/[\u0000-\u001f<>]/g,' ').trim().slice(0,60)||'Movie Night';
  const dateMs=()=>timeInput.value?new Date(timeInput.value).getTime():NaN;
  const whenText=()=>{
    const at=dateMs();
    return Number.isFinite(at)?new Intl.DateTimeFormat(undefined,{
      weekday:'short',day:'numeric',month:'short',year:'numeric',
      hour:'numeric',minute:'2-digit',timeZoneName:'short'
    }).format(at):'Starting when everyone is ready';
  };
  const eventText=()=>[
    '🎬 '+currentTitle()+' on Watchify',
    Number.isFinite(dateMs())?'🗓 '+whenText():'Join us for a movie night!',
    'Room code: '+code,
    joinURL()
  ].join('\n');

  function rounded(x,y,w,h,r){
    const rad=Math.min(r,w/2,h/2);
    ctx.beginPath();
    ctx.moveTo(x+rad,y);
    ctx.arcTo(x+w,y,x+w,y+h,rad);
    ctx.arcTo(x+w,y+h,x,y+h,rad);
    ctx.arcTo(x,y+h,x,y,rad);
    ctx.arcTo(x,y,x+w,y,rad);
    ctx.closePath();
  }
  function linesFor(text,maxWidth,maxLines){
    const words=String(text).split(/\s+/).filter(Boolean),result=[];
    let line='';
    for(const word of words){
      const candidate=line?line+' '+word:word;
      if(ctx.measureText(candidate).width<=maxWidth||!line)line=candidate;
      else {result.push(line);line=word;}
    }
    if(line)result.push(line);
    if(result.length>maxLines){
      const shortened=result.slice(0,maxLines);
      const tail=result.slice(maxLines-1).join(' ');
      let last=tail;
      while(last.length && ctx.measureText(last+'…').width>maxWidth)last=last.slice(0,-1);
      shortened[maxLines-1]=last+'…';return shortened;
    }
    return result;
  }
  function drawQR(){
    const image=qrContainer.querySelector('canvas')||qrContainer.querySelector('img');
    const okay=image && (image.tagName==='CANVAS' ? image.width>0 : image.complete&&image.naturalWidth>0);
    ctx.fillStyle='#fff';rounded(796,1063,210,210,18);ctx.fill();
    if(okay){
      try{ctx.drawImage(image,810,1077,182,182);return;}catch{}
    }
    ctx.fillStyle='#44306e';ctx.font='700 24px system-ui,sans-serif';ctx.textAlign='center';
    ctx.fillText('ROOM',900,1146);ctx.fillText('CODE',900,1183);
    ctx.textAlign='left';
  }
  function drawCard(){
    canvas.width=W;canvas.height=H;
    const bg=ctx.createLinearGradient(0,0,W,H);
    bg.addColorStop(0,'#110d24');bg.addColorStop(.55,'#271944');bg.addColorStop(1,'#0f142a');
    ctx.fillStyle=bg;ctx.fillRect(0,0,W,H);
    const glow=ctx.createRadialGradient(850,350,30,800,380,740);
    glow.addColorStop(0,'rgba(175,92,245,.27)');glow.addColorStop(1,'rgba(100,53,170,0)');
    ctx.fillStyle=glow;ctx.fillRect(0,0,W,H);
    for(let n=0;n<52;n++){
      const x=(n*197+41)%W,y=(n*313+65)%800;
      ctx.beginPath();ctx.arc(x,y,n%4?1.7:3.2,0,Math.PI*2);
      ctx.fillStyle='rgba(225,201,255,'+(n%3===0?.35:.15)+')';ctx.fill();
    }
    ctx.strokeStyle='rgba(193,150,255,.27)';ctx.lineWidth=2;
    rounded(38,38,1004,1274,36);ctx.stroke();
    const logo=ctx.createLinearGradient(92,84,188,178);
    logo.addColorStop(0,'#5978ff');logo.addColorStop(1,'#a64ce8');
    ctx.fillStyle=logo;rounded(93,89,88,88,22);ctx.fill();
    ctx.fillStyle='#fff';ctx.font='900 53px system-ui,sans-serif';ctx.textAlign='center';ctx.fillText('W',137,153);
    ctx.textAlign='left';
    ctx.font='800 56px system-ui,sans-serif';ctx.fillText('Watchify',207,144);
    ctx.font='600 21px system-ui,sans-serif';ctx.fillStyle='#c9b9e7';ctx.fillText('MOVIES ARE BETTER TOGETHER',207,173);
    ctx.font='700 26px system-ui,sans-serif';ctx.fillStyle='#d2b3ff';
    ctx.fillText('YOU’RE INVITED',94,283);
    const title=currentTitle();
    let size=91,wrapped=[];
    do{ctx.font='800 '+size+'px system-ui,sans-serif';wrapped=linesFor(title,888,3);size-=4;}
    while(size>=61 && wrapped.some(s=>ctx.measureText(s).width>890));
    const step=Math.min(101,size+16);
    ctx.fillStyle='#faf5ff';ctx.font='800 '+(size+4)+'px system-ui,sans-serif';
    for(let i=0;i<wrapped.length;i++)ctx.fillText(wrapped[i],92,379+i*step);
    // Schedule card; never invent a date when none was supplied.
    ctx.fillStyle='rgba(255,255,255,.075)';rounded(92,612,896,100,22);ctx.fill();
    ctx.strokeStyle='rgba(214,181,255,.22)';rounded(92,612,896,100,22);ctx.stroke();
    ctx.font='700 23px system-ui,sans-serif';ctx.fillStyle='#d0b8f4';
    ctx.fillText('WHEN',120,650);
    ctx.fillStyle='#fff';ctx.font='600 30px system-ui,sans-serif';
    let schedule=whenText();
    while(ctx.measureText(schedule).width>833&&schedule.length>1)schedule=schedule.slice(0,-1);
    ctx.fillText(schedule,120,691);
    // Abstract cinema screen: mountain scene and play symbol, all vector.
    ctx.save();rounded(92,750,896,286,27);ctx.clip();
    const sky=ctx.createLinearGradient(0,750,0,1040);
    sky.addColorStop(0,'#423069');sky.addColorStop(.65,'#80548f');sky.addColorStop(1,'#bd7c9a');
    ctx.fillStyle=sky;ctx.fillRect(92,750,896,290);
    ctx.beginPath();ctx.arc(785,825,74,0,Math.PI*2);ctx.fillStyle='#f3bda6';ctx.fill();
    ctx.beginPath();ctx.moveTo(92,1010);ctx.lineTo(310,802);ctx.lineTo(532,1028);ctx.lineTo(726,839);ctx.lineTo(988,1036);ctx.closePath();ctx.fillStyle='#38325e';ctx.fill();
    ctx.beginPath();ctx.moveTo(92,1029);ctx.lineTo(257,917);ctx.lineTo(476,1040);ctx.lineTo(751,876);ctx.lineTo(988,1019);ctx.closePath();ctx.fillStyle='#201e3f';ctx.fill();
    ctx.fillStyle='rgba(15,13,35,.7)';ctx.beginPath();ctx.arc(541,898,52,0,Math.PI*2);ctx.fill();
    ctx.fillStyle='#fff';ctx.beginPath();ctx.moveTo(526,867);ctx.lineTo(575,897);ctx.lineTo(526,929);ctx.closePath();ctx.fill();
    ctx.restore();
    ctx.fillStyle='#bba8da';ctx.font='700 22px system-ui,sans-serif';ctx.fillText('JOIN THE PARTY',96,1095);
    ctx.fillStyle='#fff';ctx.font='800 59px system-ui,sans-serif';ctx.fillText(code||'ROOM CODE',92,1164);
    ctx.font='500 21px system-ui,sans-serif';ctx.fillStyle='#cbbce3';
    const uri=joinURL();ctx.fillText(uri.length>50?uri.slice(0,49)+'…':uri,95,1210);
    ctx.fillText('Scan or use this code to join',95,1252);
    drawQR();
    ctx.fillStyle='#aa94d1';ctx.font='500 18px system-ui,sans-serif';
    ctx.fillText('Private room • Watch together, wherever you are',95,1300);
  }

  function setStatus(message){status.textContent=message;}
  function timeToLocal(ms){
    const d=new Date(ms);
    return new Date(ms-d.getTimezoneOffset()*60000).toISOString().slice(0,16);
  }
  function syncRoom(force=false){
    const schedule=roomInfo?.schedule;
    const key=schedule?String(schedule.at)+'|'+String(schedule.title||''):'none';
    if(force || (key!==lastScheduleKey && document.activeElement!==titleInput && document.activeElement!==timeInput)){
      titleInput.value=schedule?.title||roomInfo?.name||'Movie Night';
      timeInput.value=schedule?.at?timeToLocal(schedule.at):'';
    }
    lastScheduleKey=key;
    const host=typeof isHost==='function'&&isHost();
    scheduleBtn.classList.toggle('hidden',!host);
    titleInput.readOnly=!host;
    timeInput.disabled=!host;
    if(pendingSchedule && schedule &&
      Math.abs(schedule.at-pendingSchedule.at)<1000 && schedule.title===pendingSchedule.title){
      setStatus('Movie night schedule saved to the room.');
      pendingSchedule=null;
    }
    if(!builder.classList.contains('hidden'))drawCard();
  }

  reveal.addEventListener('click',()=>{
    const opening=builder.classList.contains('hidden');
    builder.classList.toggle('hidden',!opening);
    reveal.setAttribute('aria-expanded',String(opening));
    reveal.textContent=opening?'Hide invitation card':'✦ Design a movie night invitation';
    if(opening){syncRoom(true);drawCard();builder.scrollIntoView({block:'nearest',behavior:'auto'});}
  });
  titleInput.addEventListener('input',drawCard);
  timeInput.addEventListener('input',drawCard);
  get('invitebtn')?.addEventListener('click',()=>{
    // A new room may have a different code or schedule from the previous invite.
    syncRoom(true);
    setStatus('');
  });
  socket.on('room-info',()=>syncRoom(false));
  new MutationObserver(()=>{
    if(!builder.classList.contains('hidden'))drawCard();
  }).observe(qrContainer,{childList:true,subtree:true});

  scheduleBtn.addEventListener('click',()=>{
    if(!joined||!isHost()){setStatus('Only the room host can schedule a movie night.');return;}
    if(!socket.connected){setStatus('Connection unavailable. Try again when connected.');return;}
    const at=dateMs();
    if(!Number.isFinite(at)){setStatus('Select a date and time first.');return;}
    if(at<Date.now()-60000||at>Date.now()+14*86400000){
      setStatus('Choose a time within the next 14 days.');return;
    }
    const title=currentTitle();
    pendingSchedule={at:Math.round(at),title};
    socket.emit('set-schedule',pendingSchedule);
    setStatus('Saving schedule to the room…');
  });
  function savePNG(){
    drawCard();
    const el=document.createElement('a');
    el.download='watchify-movie-night-'+(code||'invite')+'.png';
    el.href=canvas.toDataURL('image/png');
    document.body.append(el);el.click();el.remove();
    setStatus('Invitation PNG saved. Share it with your friends!');
  }
  get('invite-card-download')?.addEventListener('click',()=>{
    try{savePNG();}catch{setStatus('Image download is not available in this browser.');}
  });
  function pngBlob(){
    return new Promise((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(new Error('Cannot export image')),'image/png'));
  }
  get('invite-card-share')?.addEventListener('click',async()=>{
    drawCard();
    try{
      const blob=await pngBlob();
      const file=new File([blob],'watchify-movie-night.png',{type:'image/png'});
      if(navigator.share && navigator.canShare?.({files:[file]})){
        await navigator.share({title:currentTitle(),text:'Join our Watchify movie night!',files:[file]});
        setStatus('Invitation image shared.');return;
      }
      savePNG();
      setStatus('Image sharing is not supported here. PNG downloaded; you can attach it to your message.');
    }catch(err){
      if(err?.name!=='AbortError')setStatus('Could not share the image. Try Download PNG.');
    }
  });
  get('invite-card-whatsapp')?.addEventListener('click',()=>{
    if(!code){setStatus('Join or create a room first.');return;}
    const url='https://wa.me/?text='+encodeURIComponent(eventText());
    window.open(url,'_blank','noopener,noreferrer');
    setStatus('WhatsApp opened with a link. Attach the saved PNG for the invitation image.');
  });
})();

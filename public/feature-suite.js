/* Opt-in Watchify collaboration features. The existing player UI remains intact. */
(() => {
'use strict';
const byId = id => document.getElementById(id);
const show = (id,visible) => byId(id)?.classList.toggle('hidden',!visible);
const button = (label,click,cls='ghost') => { const b=document.createElement('button');b.type='button';b.className=cls;b.textContent=label;b.onclick=click;return b; };
const safeRead=(key,fallback)=>{try {return JSON.parse(localStorage.getItem(key))??fallback;}catch{return fallback;}};
const safeSave=(key,value)=>{try{localStorage.setItem(key,JSON.stringify(value));}catch{}};
const featurePanel=byId('feature-panel');
const openPanel=on=>{show('feature-panel',on);byId('features-toggle')?.setAttribute('aria-expanded',String(on));};
byId('features-toggle')?.addEventListener('click',()=>openPanel(featurePanel.classList.contains('hidden')));
byId('features-close')?.addEventListener('click',()=>openPanel(false));
byId('feature-resync')?.addEventListener('click',()=>socket.emit('resync'));

/* Room-local friend requests: a friend is an accepted saved contact, not a Watchify account. */
let friends=safeRead('watchify-friends',[]);
if(!Array.isArray(friends))friends=[];
function saveFriend(id,name){if(!id||!name||id===clientId)return;friends=[...friends.filter(f=>f.id!==id),{id,name:String(name).slice(0,20)}].slice(-50);safeSave('watchify-friends',friends);renderFriends();}
function renderFriends(){
 const people=byId('friend-members'),saved=byId('friend-list');if(!people||!saved)return;
 people.replaceChildren();saved.replaceChildren();
 if(!joined){people.textContent='Join a room to see members.';return;}
 for(const m of (roomInfo.users||[])){
   if(m.id===clientId)continue;
   const row=document.createElement('div');row.className='feature-line';const name=document.createElement('span');name.textContent=m.name;row.append(name);
   row.append(button(friends.some(f=>f.id===m.id)?'Saved':'Add friend',()=>socket.emit('friend-request',m.id)));
   people.append(row);
 }
 if(!people.childNodes.length)people.textContent='No other members in this room.';
 for(const friend of friends){
   const row=document.createElement('div');row.className='feature-line';const label=document.createElement('span');label.textContent=friend.name;row.append(label);
   row.append(button('Remove',()=>{friends=friends.filter(f=>f.id!==friend.id);safeSave('watchify-friends',friends);renderFriends();}));saved.append(row);
 }
 if(!friends.length)saved.textContent='No saved friends yet.';
}
socket.on('room-info',renderFriends);
socket.on('joined',renderFriends);
socket.on('friend-request',({from,name}={})=>{
 if(!from||typeof name!=='string')return;
 if(confirm(name+' wants to add you as a Watchify friend. Accept?')){
   saveFriend(from,name);socket.emit('friend-response',{to:from,accept:true});
 }else socket.emit('friend-response',{to:from,accept:false});
});
socket.on('friend-response',({from,name,accept}={})=>{if(accept){saveFriend(from,name);toast(name+' added to friends.');}else toast('Friend request was declined.');});

/* Bounded device-local watch history, excluding private/media capability URLs. */
let history=safeRead('watchify-history',[]);
if(!Array.isArray(history))history=[];
function safeVideo(v){if(!v||!['youtube','vimeo','html5'].includes(v.provider))return null;
 if(v.provider==='html5' && (!/^https?:\/\//.test(v.url||'')||/token=|googleusercontent/i.test(v.url)))return null;
 return {provider:v.provider,id:String(v.id||'').slice(0,40),url:String(v.url||'').slice(0,1400),name:String(v.name||'').slice(0,100)};
}
let historyVideo='',lastHistoryAt=0,pendingResume=null;
function saveHistory(v,time){
 const safe=safeVideo(v);if(!safe)return;
 const key=safe.provider+':'+(safe.id||safe.url);const now=Date.now();
 if(historyVideo===key && now-lastHistoryAt<12000)return;lastHistoryAt=now;historyVideo=key;
 history=[{key,video:safe,time:Math.max(0,Math.floor(time||0)),at:now},...history.filter(x=>x.key!==key)].slice(0,25);
 safeSave('watchify-history',history);renderHistory();
}
function renderHistory(){
 const el=byId('watch-history');if(!el)return;el.replaceChildren();
 for(const item of history.slice(0,12)){
   const row=document.createElement('div');row.className='feature-line';
   const title=document.createElement('span');title.textContent=(item.video.name||item.video.provider)+' · '+Math.floor(item.time/60)+'m';
   row.append(title,button('Load',()=>{
     if(!joined||!canControl())return toast('Playback control required.');
     // Restore after the new video is mounted, then propagate a paused seek to the room.
     pendingResume={key:item.key,time:item.time,expires:Date.now()+12000};
     socket.emit('video',item.video);
     toast('Loading saved position…');
   }));el.append(row);
 }
 if(!history.length)el.textContent='No public videos watched yet.';
}
byId('history-clear')?.addEventListener('click',()=>{history=[];safeSave('watchify-history',history);renderHistory();});
setInterval(()=>{if(joined&&cur&&curKey){try{const v=JSON.parse(curKey);saveHistory(v,cur.time?.());}catch{}}},10000);
renderHistory();
socket.on('state',s=>{
 if(!pendingResume||Date.now()>pendingResume.expires){pendingResume=null;return;}
 const v=s?.video,safe=safeVideo(v);
 if(!safe || (safe.provider+':'+(safe.id||safe.url))!==pendingResume.key)return;
 const resume=pendingResume;pendingResume=null;
 Promise.resolve(cur?.ready).then(()=>{
   if(!joined||!canControl()||!cur||!Number.isFinite(resume.time))return;
   const t=Math.max(0,Math.min(cur.dur?.()||86400,resume.time));
   cur.seek(t);
   socket.emit('control',{playing:false,time:t,seq:s.seq});
 }).catch(()=>toast('Could not restore the saved position.'));
});

/* Provider-controlled quality selection. HTML5 HLS supports explicit levels where hls.js exposes them. */
const quality=byId('feature-quality');let lastQualityKey='';
setInterval(()=>{
 if(!quality)return;
 const available=cur?.qualities?.()||[];const key=curKey+':'+available.map(x=>x.label).join('|');
 if(key===lastQualityKey)return;lastQualityKey=key;
 quality.replaceChildren();
 quality.add(new Option(available.length?'Auto (adaptive)':'Auto · provider controlled','-1'));
 for(const q of available)quality.add(new Option(q.label,String(q.index)));
 quality.disabled=!available.length;
},2000);
quality?.addEventListener('change',()=>{if(cur?.setQuality)cur.setQuality(Number(quality.value));});
let rtt=null;
setInterval(()=>{
 if(!socket.connected||!joined)return;
 const sent=Date.now();
 socket.timeout(2500).emit('clock-ping',sent,(err,reply)=>{
   if(!err&&reply&&typeof reply.serverTime==='number')rtt=Date.now()-sent;
 });
},15000);
setInterval(()=>{
 const el=byId('player-diagnostics');if(!el)return;
 const parts=['Connection: '+(socket.connected?'online':'offline')];
 if(rtt!==null)parts.push('Ping: '+rtt+' ms');
 if(cur){parts.push('Playback: '+(cur.playing?.()?'playing':'paused'));parts.push('Buffering: '+(cur.buffering?.()?'yes':'no'));parts.push('Position: '+Math.floor(cur.time?.()||0)+'s');}
 el.textContent=parts.join(' · ');
},1200);

/* WebRTC small-room voice/video, explicit opt-in. This is a mesh, not a scalable SFU.
   ICE servers can be configured through /rtc-config; STUN-only networks may fail. */
const peers=new Map(),pending=new Map();let localStream=null,videoEnabled=false,micMuted=false,callActive=false;
let rtcConfig={iceServers:[{urls:'stun:stun.l.google.com:19302'}]};
async function fetchRtcConfig(){
 try {
   const response=await fetch('/rtc-config',{headers:{'X-Room-Code':code,'X-Socket-ID':socket.id},cache:'no-store'});
   if(response.ok){const config=await response.json();if(Array.isArray(config.iceServers))rtcConfig=config;}
 }catch{}
}
const callStatus=message=>{if(byId('call-status'))byId('call-status').textContent=message;};
const callRoot=byId('call-peers');
function updateCallButtons(){
 show('call-audio',!callActive);show('call-video',!callActive);show('call-leave',callActive);
 show('call-mute',callActive);show('call-camera',callActive);
 if(byId('call-mute'))byId('call-mute').textContent=micMuted?'Unmute mic':'Mute mic';
 if(byId('call-camera'))byId('call-camera').textContent=videoEnabled?'Camera off':'Camera on';
}
function removePeer(id){
 const pc=peers.get(id);if(pc){pc.close();peers.delete(id);}
 pending.delete(id);callRoot?.querySelector('[data-peer="'+CSS.escape(id)+'"]')?.remove();
}
function attachRemote(id,stream){
 if(!callRoot)return;
 let wrap=[...callRoot.children].find(e=>e.dataset.peer===id);
 if(!wrap){wrap=document.createElement('div');wrap.className='call-tile';wrap.dataset.peer=id;
 const label=document.createElement('span');label.textContent='Friend';wrap.append(label);
 const media=document.createElement('video');media.autoplay=true;media.playsInline=true;wrap.append(media);callRoot.append(wrap);}
 const element=wrap.querySelector('video');element.srcObject=stream;element.play().catch(()=>{});
}
function createPeer(id){
 if(!callActive||!localStream||id===clientId||peers.has(id))return peers.get(id);
 const pc=new RTCPeerConnection(rtcConfig);peers.set(id,pc);
 for(const track of localStream.getTracks())pc.addTrack(track,localStream);
 pc.onicecandidate=e=>{if(e.candidate)socket.emit('rtc-signal',{to:id,candidate:e.candidate.toJSON()});};
 pc.ontrack=e=>{if(e.streams[0])attachRemote(id,e.streams[0]);};
 pc.onconnectionstatechange=()=>{if(pc.connectionState==='failed')callStatus('Peer connection failed. A TURN relay may be required.');if(pc.connectionState==='closed')removePeer(id);};
 return pc;
}
async function offer(id){
 const pc=createPeer(id);if(!pc)return;
 try{await pc.setLocalDescription(await pc.createOffer());socket.emit('rtc-signal',{to:id,description:pc.localDescription.toJSON()});}
 catch(e){callStatus('Call negotiation failed: '+e.message);}
}
socket.on('call-members',members=>{
 if(!callActive||!Array.isArray(members))return;
 for(const m of members){if(m.id===clientId)continue;
   // Lexicographic initiator prevents double-offer glare.
   if(clientId<m.id && !peers.has(m.id))offer(m.id);
 }
 for(const id of [...peers.keys()])if(!members.some(m=>m.id===id))removePeer(id);
});
socket.on('rtc-signal',async data=>{
 if(!callActive||!data?.from)return;
 const id=data.from,pc=createPeer(id);if(!pc)return;
 try {
   if(data.description){
     if(data.description.type==='offer'){
       if(pc.signalingState!=='stable')await pc.setLocalDescription({type:'rollback'});
       await pc.setRemoteDescription(data.description);
       for(const candidate of pending.get(id)||[])await pc.addIceCandidate(candidate).catch(()=>{});
       pending.delete(id);
       await pc.setLocalDescription(await pc.createAnswer());
       socket.emit('rtc-signal',{to:id,description:pc.localDescription.toJSON()});
     }else if(data.description.type==='answer'){
       if(pc.signalingState==='have-local-offer')await pc.setRemoteDescription(data.description);
     }
   }else if(data.candidate){
     if(pc.remoteDescription)await pc.addIceCandidate(data.candidate);
     else pending.set(id,[...(pending.get(id)||[]),data.candidate].slice(-40));
   }
 }catch(e){callStatus('Connection issue: '+e.message);}
});
socket.on('call-member-left',({id}={})=>{if(id)removePeer(id);});
async function startCall(withVideo){
 if(!joined||!socket.connected)return toast('Join an active room first.');
 if(!navigator.mediaDevices?.getUserMedia||!window.RTCPeerConnection)return callStatus('This browser does not support secure WebRTC calling.');
 try{
   await fetchRtcConfig();
   localStream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true},video:withVideo});
   videoEnabled=withVideo;micMuted=false;callActive=true;updateCallButtons();
   callStatus('Connected to room call · device permission granted');
   socket.emit('call-state',{active:true,video:videoEnabled});
 }catch(e){callStatus('Permission or device unavailable: '+e.message);}
}
function leaveCall(){
 if(callActive&&socket.connected)socket.emit('call-state',{active:false});
 callActive=false;for(const id of [...peers.keys()])removePeer(id);
 for(const track of localStream?.getTracks()||[])track.stop();localStream=null;
 updateCallButtons();callStatus('Call ended. Camera and microphone are off.');
}
byId('call-audio')?.addEventListener('click',()=>startCall(false));
byId('call-video')?.addEventListener('click',()=>startCall(true));
byId('call-leave')?.addEventListener('click',leaveCall);
byId('call-mute')?.addEventListener('click',()=>{micMuted=!micMuted;for(const t of localStream?.getAudioTracks()||[])t.enabled=!micMuted;updateCallButtons();});
byId('call-camera')?.addEventListener('click',async()=>{
 if(!localStream)return;
 const video=localStream.getVideoTracks()[0];
 if(video){videoEnabled=!videoEnabled;video.enabled=videoEnabled;}
 else try{
   const stream=await navigator.mediaDevices.getUserMedia({video:true});const track=stream.getVideoTracks()[0];
   localStream.addTrack(track);videoEnabled=true;
   for(const pc of peers.values())pc.addTrack(track,localStream);
   // renegotiation necessary for new transceiver
   for(const id of peers.keys())if(clientId<id)offer(id);
 }catch(e){callStatus('Camera unavailable: '+e.message);}
 socket.emit('call-state',{active:true,video:videoEnabled});updateCallButtons();
});
socket.on('disconnect',leaveCall);socket.on('room-ended',leaveCall);socket.on('kicked',leaveCall);
window.addEventListener('pagehide',leaveCall);
updateCallButtons();
/* Ducking is conservative and opt-in per call. We don't alter global volume settings.
   Simple speech activity detection monitors received audio via WebAudio where supported. */
let audioCtx=null,analysers=new Map(),ducked=false;
setInterval(()=>{
 const enabled=callActive&&byId('call-duck')?.checked&&!muted&&!!cur&&!!peers.size;
 if(!enabled){if(ducked){ducked=false;applyAudio();}return;}
 try{
   if(!audioCtx)audioCtx=new (window.AudioContext||window.webkitAudioContext)();
   for(const [id,pc] of peers){
     if(analysers.has(id))continue;
     const receivers=pc.getReceivers().filter(r=>r.track?.kind==='audio');
     if(!receivers.length)continue;
     const stream=new MediaStream(receivers.map(r=>r.track));
     const source=audioCtx.createMediaStreamSource(stream),analyser=audioCtx.createAnalyser();analyser.fftSize=512;source.connect(analyser);analysers.set(id,{analyser,source});
   }
   let speaking=false;
   for(const [id,data] of analysers){
     if(!peers.has(id)){data.source.disconnect();analysers.delete(id);continue;}
     const values=new Uint8Array(data.analyser.fftSize);data.analyser.getByteTimeDomainData(values);
     let sum=0;for(const sample of values){const x=(sample-128)/128;sum+=x*x;}
     if(Math.sqrt(sum/values.length)>0.028)speaking=true;
   }
   if(speaking!==ducked){ducked=speaking;if(cur?.vol)cur.vol(ducked?vol*.35:vol);}
 }catch{}
},300);

/* Compact message bubbles. Secondary actions open only on an explicit tap. */
function closeMessageActions(except=null) {
 for(const menu of byId('msgs')?.querySelectorAll('.chat-actions.is-open')||[]) {
   if(menu===except)continue;
   menu.classList.remove('is-open');
   menu.closest('.m')?.querySelector('.chat-more')?.setAttribute('aria-expanded','false');
 }
}
function enrichMessage(el){
 if(el.dataset.enhanced||!el.dataset.messageId)return;
 el.dataset.enhanced='1';
 const id=el.dataset.messageId,mine=el.dataset.mine==='true';
 const meta=el.querySelector('.v2-message-meta');
 const actions=document.createElement('div');
 actions.className='chat-actions';
 actions.id='chat-actions-'+id;
 actions.setAttribute('role','group');
 actions.setAttribute('aria-label','Message actions');
 // Reuse the existing Reply control so its working handler is preserved.
 const reply=meta?.querySelector('button');
 if(reply)actions.append(reply);
 if(mine && Date.now()-Number(el.dataset.at||0)<15*60*1000)actions.append(button('Edit',()=>{
   const text=el.querySelector('.v2-message')?.textContent||'';
   const next=prompt('Edit message',text);
   if(next!==null&&next.trim())socket.emit('chat-edit',{id,text:next});
 }));
 if(mine||isHost())actions.append(button('Delete',()=>{
   if(confirm('Delete this message?'))socket.emit('chat-delete',{id});
 }));
 for(const emoji of ['👍','❤️','😂','😮','🎉']){
   const react=button(emoji,()=>socket.emit('chat-react',{id,emoji}));
   react.classList.add('chat-emoji-action');
   react.setAttribute('aria-label','React with '+emoji);
   actions.append(react);
 }
 if(meta){
   const more=button('⋯',()=>{
     const shouldOpen=!actions.classList.contains('is-open');
     closeMessageActions();
     actions.classList.toggle('is-open',shouldOpen);
     more.setAttribute('aria-expanded',String(shouldOpen));
     if(shouldOpen)actions.scrollIntoView?.({block:'nearest'});
   });
   more.className='chat-more';
   more.title='Message options';
   more.setAttribute('aria-label','Message options');
   more.setAttribute('aria-controls',actions.id);
   more.setAttribute('aria-expanded','false');
   meta.append(more);
 }
 actions.addEventListener('click',e=>{
   if(e.target.closest('button'))closeMessageActions();
 });
 const reactions=document.createElement('div');
 reactions.className='chat-reaction-counts';
 reactions.dataset.for=id;
 el.append(actions,reactions);
}
document.addEventListener('click',e=>{
 if(!e.target.closest?.('.chat-more') && !e.target.closest?.('.chat-actions'))closeMessageActions();
});
document.addEventListener('keydown',e=>{
 if(e.key==='Escape')closeMessageActions();
});
function scanMessages(){for(const el of byId('msgs')?.querySelectorAll('[data-message-id]')||[])enrichMessage(el);}
new MutationObserver(scanMessages).observe(byId('msgs'),{childList:true,subtree:false});
socket.on('chat-updated',data=>{
 const el=[...byId('msgs').querySelectorAll('[data-message-id]')].find(x=>x.dataset.messageId===data?.id);
 if(!el)return;
 if(typeof data.msg==='string'){const span=el.querySelector('.v2-message');if(span)span.textContent=data.msg;}
 if(data.edited){let label=el.querySelector('.chat-edited');if(!label){label=document.createElement('small');label.className='chat-edited';el.append(label);}label.textContent='Edited';}
 if(data.deleted){
   el.classList.add('chat-deleted');
   el.querySelector('.chat-actions')?.remove();
   el.querySelector('.chat-more')?.remove();
 }
 if(data.reactions){const node=el.querySelector('.chat-reaction-counts');if(node)node.textContent=Object.entries(data.reactions).map(([k,v])=>k+' '+v).join('  ');}
});
let lastRead=0;
byId('msgs')?.addEventListener('scroll',()=>{
 if(document.hidden||!joined||Date.now()-lastRead<2500)return;
 lastRead=Date.now();socket.emit('chat-seen',Date.now());
});
socket.on('chat-read',data=>{
 if(!data?.at)return;
 for(const el of byId('msgs').querySelectorAll('[data-message-id]')){
   if(el.dataset.mine!=='true'||Number(el.dataset.at)>data.at)continue;
   let label=el.querySelector('.chat-receipt');
   if(!label){label=document.createElement('small');label.className='chat-receipt';el.append(label);}
   label.textContent='Seen by '+String(data.by||'friend').slice(0,20);
 }
});
scanMessages();
})();

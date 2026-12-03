/* Optional enhancements must not block video startup. */
(() => {
  const privacy = document.getElementById('chat-privacy');
  let hidden = false;
  try { hidden = localStorage.getItem('wp-hide-alert-text') === '1'; } catch {}
  function paint(){ privacy.setAttribute('aria-pressed', String(hidden)); privacy.textContent = hidden ? 'Alert text hidden' : 'Hide alert text'; }
  if (privacy) { paint(); privacy.onclick = () => { hidden = !hidden; try { localStorage.setItem('wp-hide-alert-text',hidden?'1':'0'); } catch {} paint(); }; }
  if (isSecureContext && 'serviceWorker' in navigator) navigator.serviceWorker.register('/notifications-sw.js').catch(()=>{});
  const button = document.getElementById('install-app'); let install;
  window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); install=e; button?.classList.remove('hidden'); });
  if (button) button.onclick = async () => { if (!install) return; try { await install.prompt(); } finally { install=null; button.classList.add('hidden'); } };
  window.addEventListener('appinstalled',()=>button?.classList.add('hidden'));
})();

/* The resize handle only changes layout; never remounts the media player. */
(() => {
  const room=document.getElementById('room'), handle=document.getElementById('chat-resize');
  if (!room || !handle) return;
  let width=350, drag=null;
  try { const saved=Number(localStorage.getItem('wp-chat-width')); if(saved>=260&&saved<=520)width=saved; } catch {}
  function setWidth(value, persist=false) {
    const max=Math.max(260,Math.min(520,room.clientWidth-430));
    width=Math.max(260,Math.min(max,Math.round(value)));
    room.style.setProperty('--chat-width',width+'px');
    handle.setAttribute('aria-valuemax',String(max));handle.setAttribute('aria-valuenow',String(width));
    if(persist)try{localStorage.setItem('wp-chat-width',String(width));}catch{}
  }
  room.style.setProperty('--chat-width',width+'px');handle.setAttribute('aria-valuenow',String(width));
  handle.addEventListener('pointerdown',e=>{if(e.button!==0)return;drag={x:e.clientX,width};handle.setPointerCapture(e.pointerId);room.classList.add('chat-resizing');e.preventDefault();});
  handle.addEventListener('pointermove',e=>{if(drag)setWidth(drag.width+drag.x-e.clientX);});
  function stop(){if(!drag)return;drag=null;room.classList.remove('chat-resizing');setWidth(width,true);}
  handle.addEventListener('pointerup',stop);handle.addEventListener('pointercancel',stop);handle.addEventListener('lostpointercapture',stop);
  handle.addEventListener('keydown',e=>{const delta=e.key==='ArrowLeft'?20:e.key==='ArrowRight'?-20:0;if(delta){e.preventDefault();setWidth(width+delta,true);}});
  window.addEventListener('resize',()=>{if(room.clientWidth>860)setWidth(width);});
})();

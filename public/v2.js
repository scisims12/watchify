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

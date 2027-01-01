/* Browser-managed mini player and chat alerts. No playback is forced on tab switches. */
(function (root) {
  'use strict';
  function create(options) {
    const { getPlayer, getRoom, toast, openChat, overlay, autoToggle, notifyButton, isChatVisible = () => false } = options;
    let autoPip = read('wp-auto-pip', '1') !== '0';
    let notifications = read('wp-chat-alerts', '0') === '1';
    let video = null, cleanupVideo = () => {}, registrationPromise, desktopNotice;
    let alertEpoch = 0, disposed = false;
    let pendingPip = null, backgroundPip = null, hasPipAction = false;
    const cards = new Map();
    function read(key, fallback) { try { return localStorage.getItem(key) ?? fallback; } catch { return fallback; } }
    function save(key, value) { try { localStorage.setItem(key, value); } catch {} }
    function canPip(el) {
      return !!el && (!!(document.pictureInPictureEnabled && el.requestPictureInPicture) ||
        !!(el.webkitSupportsPresentationMode && el.webkitSupportsPresentationMode('picture-in-picture')));
    }
    function isPip(el) { return !!el && (document.pictureInPictureElement === el || el.webkitPresentationMode === 'picture-in-picture'); }
    async function exitPip(el) {
      if (document.pictureInPictureElement === el) await document.exitPictureInPicture();
      else if (el.webkitPresentationMode === 'picture-in-picture') el.webkitSetPresentationMode('inline');
    }
    // Only reverse a fallback request we made. The browser owns native auto PiP.
    function restoreInline() {
      const el = backgroundPip;
      backgroundPip = null;
      if (el && isPip(el)) exitPip(el).catch(() => {});
    }
    async function miniPlayer(automatic = false, background = false) {
      const el = getPlayer()?.el;
      if (disposed || pendingPip) return;
      if (automatic && (!autoPip || !getRoom() || !el || video !== el || el.paused ||
          el.ended || el.disablePictureInPicture || el.readyState === 0 ||
          document.pictureInPictureElement || isPip(el))) return;
      pendingPip = el;
      try {
        if (!canPip(el)) { if (!automatic) toast('Mini-player is available for uploaded, Drive and direct videos in supported browsers.'); return; }
        if (isPip(el)) {
          backgroundPip = null;
          await exitPip(el);
          return;
        }
        if (document.pictureInPictureEnabled && el.requestPictureInPicture) {
          await el.requestPictureInPicture();
        } else el.webkitSetPresentationMode('picture-in-picture');
        if (background) {
          backgroundPip = el;
          if (!document.hidden || !autoPip || video !== el || !getRoom()) restoreInline();
        }
      } catch {
        if (!automatic) toast('Mini-player could not open. Start the video, then try again or check browser permissions.');
      } finally {
        pendingPip = null;
      }
    }
    function mediaState() {
      if (!navigator.mediaSession) return;
      try { navigator.mediaSession.playbackState = !video ? 'none' : video.paused ? 'paused' : 'playing'; } catch {}
    }
    function setPlayer(player, title = 'Watchify') {
      if (video !== player?.el) restoreInline();
      cleanupVideo(); video = player?.el || null;
      if (video) {
        const el = video;
        const events = ['play', 'pause', 'ended'];
        events.forEach(e => el.addEventListener(e, mediaState));
        const onExit = () => { if (backgroundPip === el && !isPip(el)) backgroundPip = null; };
        el.addEventListener('leavepictureinpicture', onExit);
        el.addEventListener('webkitpresentationmodechanged', onExit);
        cleanupVideo = () => {
          events.forEach(e => el.removeEventListener(e, mediaState));
          el.removeEventListener('leavepictureinpicture', onExit);
          el.removeEventListener('webkitpresentationmodechanged', onExit);
          if ('autoPictureInPicture' in el) el.autoPictureInPicture = false;
        };
        // Safari may use this hint when the user leaves a playing video.
        if ('autoPictureInPicture' in el) el.autoPictureInPicture = autoPip;
      } else cleanupVideo = () => {};
      try {
        if (navigator.mediaSession && typeof MediaMetadata !== 'undefined')
          navigator.mediaSession.metadata = video ? new MediaMetadata({ title: title || 'Watchify', artist: 'Watchify watch party' }) : null;
      } catch {}
      mediaState();
      return canPip(video);
    }
    // The browser invokes this when its automatic PiP eligibility/permission rules permit.
    try {
      if (navigator.mediaSession?.setActionHandler) {
        navigator.mediaSession.setActionHandler('enterpictureinpicture', () => miniPlayer(true));
        hasPipAction = true;
      }
    } catch {}
    function onVisibility() {
      if (!document.hidden) return restoreInline();
      // Mobile browsers may accept the media action without firing it on Home.
      // Leave desktop Chrome's eligibility check and permission prompt to Chrome.
      const mobile = navigator.userAgentData?.mobile || root.matchMedia?.('(pointer: coarse)').matches;
      if (!hasPipAction || mobile) return miniPlayer(true, true);
    }
    document.addEventListener('visibilitychange', onVisibility);
    autoToggle.checked = autoPip;
    autoToggle.onchange = () => {
      autoPip = autoToggle.checked; save('wp-auto-pip', autoPip ? '1' : '0');
      if (!autoPip) restoreInline();
      if (video && 'autoPictureInPicture' in video) video.autoPictureInPicture = autoPip;
    };
    function hideAlertText() {
      const phone = root.matchMedia?.('(max-width:860px)').matches;
      return read('wp-hide-alert-text', phone ? '1' : '0') === '1';
    }
    function notificationSupport() { return root.isSecureContext && 'Notification' in root; }
    function paintNotifications() {
      notifyButton.textContent = notifications && notificationSupport() && Notification.permission === 'granted' ? 'Chat alerts: On' : 'Enable chat alerts';
      notifyButton.setAttribute('aria-pressed', String(notifications && notificationSupport() && Notification.permission === 'granted'));
    }
    async function worker() {
      if (!('serviceWorker' in navigator)) return null;
      if (!registrationPromise) registrationPromise = navigator.serviceWorker.register('/notifications-sw.js').then(async reg => {
        if (reg.active) return reg;
        const installing = reg.installing || reg.waiting;
        if (!installing) throw Error('No active worker');
        await new Promise((resolve, reject) => {
          const timer = setTimeout(() => { installing.removeEventListener('statechange', check); reject(Error('Worker timeout')); }, 8000);
          function check() {
            if (installing.state === 'activated' || installing.state === 'redundant') {
              clearTimeout(timer); installing.removeEventListener('statechange', check);
              installing.state === 'activated' ? resolve() : reject(Error('Worker unavailable'));
            }
          }
          installing.addEventListener('statechange', check); check();
        });
        return reg;
      }).catch(() => { registrationPromise = null; return null; });
      return registrationPromise;
    }
    notifyButton.onclick = async () => {
      if (!notificationSupport()) { toast('System chat alerts need HTTPS and a browser with notification support. Fullscreen chat previews stay on.'); return; }
      if (notifications && Notification.permission === 'granted') {
        notifications = false; save('wp-chat-alerts', '0'); closeNotifications(); paintNotifications(); return;
      }
      try {
        const permission = await Notification.requestPermission();
        notifications = permission === 'granted'; save('wp-chat-alerts', notifications ? '1' : '0');
        paintNotifications();
        if (notifications) { await worker(); toast(hideAlertText() ? 'Chat alerts on · Text hidden' : 'Chat alerts enabled while this party is open. Your device may show message previews.'); }
        else toast('Notifications are blocked or dismissed. You can allow them in browser site settings.');
      } catch { toast('This browser cannot enable system alerts here. Fullscreen chat previews stay on.'); }
    };
    function removeCard(card) { clearTimeout(cards.get(card)); cards.delete(card); card.remove(); }
    function preview(message) {
      const card = document.createElement('button');
      card.type = 'button'; card.className = 'watchify-chat-preview';
      const name = document.createElement('strong'), text = document.createElement('span');
      name.textContent = String(message.name || 'Friend').slice(0, 20);
      text.textContent = String(message.msg || '').slice(0, 500);
      card.append(name, text); card.onclick = () => { removeCard(card); openChat(); };
      overlay.append(card); cards.set(card, setTimeout(() => removeCard(card), 8000));
      while (cards.size > 3) removeCard(cards.keys().next().value);
    }
    const away = () => document.hidden || !document.hasFocus() || isPip(getPlayer()?.el);
    async function alertMessage(message) {
      if (!getRoom() || message.system || message.mine || !message.msg) return;
      // The chat panel already shows the message, so preview only while it is hidden.
      if (!isChatVisible()) preview(message);
      if (!away() || !notifications || !notificationSupport() || Notification.permission !== 'granted') return;
      const room = getRoom(), epoch = alertEpoch;
      const title = String(message.name || 'Friend').slice(0, 20) + ' · Watchify';
      const data = { url: location.origin + location.pathname + '#' + room };
      const opts = { body: hideAlertText() ? 'New message in your watch party' : String(message.msg).slice(0, 500), tag: 'watchify-chat-' + room, data };
      try {
        const reg = await worker();
        if (disposed || epoch !== alertEpoch || room !== getRoom() || !notifications || !away()) return;
        if (reg) await reg.showNotification(title, opts);
        else {
          desktopNotice?.close(); desktopNotice = new Notification(title, opts);
          desktopNotice.onclick = () => { root.focus(); desktopNotice?.close(); openChat(); };
        }
      } catch { /* Notification denial must never interrupt playback or chat. */ }
    }
    async function closeNotifications() {
      alertEpoch++; desktopNotice?.close(); desktopNotice = null;
      try { const reg = registrationPromise && await registrationPromise; if (reg) (await reg.getNotifications()).forEach(n => n.close()); } catch {}
    }
    function focusChanged() { if (!document.hidden && document.hasFocus()) closeNotifications(); }
    root.addEventListener('focus', focusChanged);
    document.addEventListener('visibilitychange', focusChanged);
    navigator.serviceWorker?.addEventListener('message', e => { if (e.data?.type === 'watchify-open-chat' && e.data.room === getRoom()) openChat(); });
    function clearPreviews() { for (const card of [...cards.keys()]) removeCard(card); }
    function reset() {
      closeNotifications(); clearPreviews();
      setPlayer(null);
    }
    paintNotifications();
    function dispose() {
      disposed = true;
      document.removeEventListener('visibilitychange', onVisibility);
      if (hasPipAction) {
        try { navigator.mediaSession.setActionHandler('enterpictureinpicture', null); } catch {}
      }
      reset();
    }
    return { setPlayer, miniPlayer, alertMessage, clearPreviews, reset, canPip, dispose };
  }
  root.WatchifyCompanion = { create };
})(typeof window === 'undefined' ? globalThis : window);

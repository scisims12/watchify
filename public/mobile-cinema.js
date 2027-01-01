/* The same form controls, socket listeners and player survive viewport changes. */
(() => {
  'use strict';
  const get = id => document.getElementById(id);
  const room = get('room'), main = room.querySelector('main');
  const header = room.querySelector('header'), menu = get('menuitems');
  const source = main.querySelector('.src'), tools = main.querySelector('.watch-options');
  const features = get('feature-panel'), featureAnchor = document.createComment('features');
  features.before(featureAnchor);
  const sourceAnchor = document.createComment('source'), toolsAnchor = document.createComment('tools');
  source.before(sourceAnchor);
  tools.before(toolsAnchor);
  const mq = window.matchMedia('(max-width:860px)');
  const empty = get('empty'), chat = get('chat-sidebar'), users = get('users');
  const make = (tag, cls, label) => {
    const node = document.createElement(tag);
    node.className = cls;
    if (label) node.textContent = label;
    return node;
  };
  const button = (cls, label, handler) => {
    const node = make('button', cls, label);
    node.type = 'button';
    node.onclick = handler;
    return node;
  };
  const paths = {
    dots: 'M4 12h.1M12 12h.1M20 12h.1',
    add: 'M12 5v14M5 12h14',
    restart: 'M4 11a8 8 0 1 1 2 7M4 5v6h6',
    close: 'M5 5l14 14M5 19 19 5',
    cinema: 'M4 5h16q2 0 2 2v10q0 2-2 2H4q-2 0-2-2V7q0-2 2-2Z',
    upload: 'M12 16V3m-5 5 5-5 5 5M3 15v4q0 2 2 2h14q2 0 2-2v-4',
    queue: 'M3 6h18M3 12h10M3 18h8M16 11v10l6-5z',
    end: 'M12 2v10M6 5a9 9 0 1 0 12 0',
    exit: 'M10 4H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h5M9 12h12m-5-5 5 5-5 5',
    invite: 'M15 20v-1a5 5 0 0 0-5-5H7a5 5 0 0 0-5 5v1M12.5 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0M19 7v7m-3.5-3.5h7',
    mini: 'M20 9V6q0-2-2-2H4Q2 4 2 6v11q0 2 2 2h5M6 8l4 4m-4 0h4V8M13 13h9v7h-9Z',
    tools: 'M3 7h5m4 0h9M3 17h10m4 0h4M12 7a2 2 0 1 1-4 0 2 2 0 0 1 4 0M17 17a2 2 0 1 1-4 0 2 2 0 0 1 4 0',
    grid: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z',
    bell: 'M18 9a6 6 0 1 0-12 0c0 5-2 6-2 8h16c0-2-2-3-2-8M10 20a2.3 2.3 0 0 0 4 0',
    expand: 'M4 10V4h6m4 0h6v6M4 14v6h6m4 0h6v-6',
    shrink: 'M10 4v6H4m10-6v6h6M4 14h6v6m4 0v-6h6',
    copy: 'M10 8h9q2 0 2 2v9q0 2-2 2h-9q-2 0-2-2v-9q0-2 2-2ZM15 5q0-2-2-2H5Q3 3 3 5v8q0 2 2 2',
    link: 'M10 14a5 5 0 0 0 7.2-.2l3-3a5 5 0 0 0-7-7l-1.9 1.9M14 10a5 5 0 0 0-7.2.2l-3 3a5 5 0 0 0 7 7l1.9-1.9'
  };
  const icon = key => '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + paths[key] + '"/></svg>';
  const iconButton = (key, label, handler) => {
    const node = button('phone-icon', '', handler);
    node.setAttribute('aria-label', label);
    node.innerHTML = icon(key);
    return node;
  };
  let active = null, previous = null, mobile = false;
  const scrim = button('mobile-sheet-scrim', '', closeLayers);
  scrim.setAttribute('aria-label', 'Close panel');
  const sheet = (id, title, cls) => {
    const panel = make('section','mobile-sheet ' + cls);
    panel.id = id;
    panel.setAttribute('role','dialog');
    panel.setAttribute('aria-modal','true');
    panel.setAttribute('aria-label',title);
    panel.setAttribute('aria-hidden','true');
    const head = make('div','mobile-sheet-head');
    head.append(make('h2','',title),iconButton('close','Close',closeLayers));
    panel.append(head);
    return panel;
  };
  const sources = sheet('mobile-source-sheet','Add a video','mobile-source-drawer');
  const options = sheet('mobile-tools-sheet','Player tools','mobile-tools-drawer');
  const videoMenu = sheet('mobile-video-menu','Video options','phone-video-menu');
  const sourceHint = make('p','mobile-source-hint','Add a link, upload a file or choose a video from Drive.');
  const phoneMenu = sheet('mobile-room-menu','Room menu','phone-room-menu');
  const people = sheet('mobile-members','Room members','phone-people');
  const share = sheet('mobile-share','Invite friends','phone-share');
  const confirmLeave = sheet('mobile-leave','Leave room?','phone-leave');
  const trigger = get('menubtn'), desktopMenu = trigger.onclick;
  const originalMenuParent = menu.parentNode;
  document.body.append(scrim, sources, options, videoMenu, phoneMenu, people, share, confirmLeave);
  function closeLayers() {
    if (!active) return;
    if (extras.contains(get('moretools'))) get('bmore').before(get('moretools'));
    if (active === features) {
      features.classList.add('hidden');
      get('features-toggle').setAttribute('aria-expanded','false');
    }
    active.classList.remove('is-open');
    active.setAttribute('aria-hidden','true');
    scrim.classList.remove('is-open');
    room.classList.remove('phone-tools-open');
    room.inert = false;
    trigger.removeAttribute('aria-expanded');
    active = null;
    previous?.focus({preventScroll:true});
  }
  function openSheet(panel) {
    if (!mobile) return;
    // Moving between sheets keeps the original trigger for focus restoration.
    if (!active) previous = document.activeElement;
    else {
      active.classList.remove('is-open');
      active.setAttribute('aria-hidden','true');
    }
    active = panel;
    room.classList.toggle('phone-tools-open',panel === options || panel === features);
    trigger.setAttribute('aria-expanded',String(panel === phoneMenu));
    if (panel === options) {
      extras.open = false;
      // Use the existing media controls, including available audio tracks.
      if (room.classList.contains('phone-playback') && !get('ui').classList.contains('hidden'))
        extras.querySelector('summary').after(get('moretools'));
    }
    room.inert = true;
    panel.setAttribute('aria-hidden','false');
    panel.classList.add('is-open');
    panel.scrollTop = 0;
    scrim.classList.add('is-open');
    const focus = panel === sources && !get('url').disabled ? get('url') : panel.querySelector('button');
    focus.focus({preventScroll:true});
  }
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && active) closeLayers();
    else if (e.key === 'Escape' && mobile) {
      setExpanded(false);
    }
  });
  // Read the link before the existing load handler clears the field.
  get('load').addEventListener('click',()=>{
    if (mobile && active === sources && get('url').value.trim()) closeLayers();
  },true);
  for (const id of ['pick','drivepick','queuebtn']) {
    get(id).addEventListener('click', () => {
      if (mobile) closeLayers();
    });
  }
  // feature-suite toggles the original controls first. Keep them out of the room flow.
  get('features-toggle').addEventListener('click', () => {
    if (mobile && !features.classList.contains('hidden')) openSheet(features);
  });
  get('features-close').addEventListener('click', () => {
    if (active === features) closeLayers();
  });
  const meta = make('div','phone-meta'), bar = make('div','phone-bar');
  const label = make('span','phone-code-label','Room');
  const codeGroup = make('div','phone-code');
  codeGroup.append(label);
  codeGroup.insertAdjacentHTML('beforeend',icon('copy'));
  codeGroup.onclick = e => { if (e.target !== get('roomcode')) get('roomcode').click(); };
  const showLeave = () => openSheet(confirmLeave);
  const showInvite = () => {
    copyCode.lastElementChild.textContent = get('roomcode').textContent;
    openSheet(share);
  };
  const showMembers = () => openSheet(people);
  const leave = iconButton('exit','Leave room',showLeave);
  const invite = iconButton('invite','Invite friends',showInvite);
  invite.classList.add('phone-invite');
  invite.append('Invite');
  const now = make('div','phone-now');
  const title = get('vtitle'), status = get('sync-status');
  const change = iconButton('dots','Video options',()=>{
    replaceVideo.disabled = restart.disabled = get('load').disabled;
    openSheet(videoMenu);
  });
  now.append(change);
  function paintStatus() {
    meta.classList.toggle('connected',status.textContent.includes('●'));
    meta.title = status.textContent;
  }
  const statusObserver = new MutationObserver(paintStatus);
  const mini = iconButton('mini','Mini-player',()=>get('open-mini-player').click());
  const playerTools = iconButton('tools','Player tools',()=>openSheet(options));
  bar.append(mini,playerTools);
  const members = button('phone-members','',showMembers);
  const featuresIcon = make('span','phone-features-icon');
  featuresIcon.innerHTML = icon('grid');
  // Keep a single permission handler and use its state for the chat bell.
  const notificationControl = get('enable-chat-alerts');
  const bell = iconButton('bell','Chat alerts',()=>notificationControl.click());
  bell.classList.add('phone-alerts');
  function paintBell() {
    const on = notificationControl.getAttribute('aria-pressed') === 'true';
    bell.setAttribute('aria-pressed',String(on));
    bell.title = on ? 'Turn off chat alerts' : 'Enable chat alerts';
  }
  const bellObserver = new MutationObserver(paintBell);
  const expand = iconButton('expand','Expand chat',()=>setExpanded(!room.classList.contains('phone-chat')));
  // Keyboards can shrink just the visual viewport, leaving the room height intact.
  const composer = get('chatin');
  const messages = get('msgs');
  function revealComposer() {
    if (!mobile || document.activeElement !== composer) return;
    if (!room.classList.contains('phone-chat')) messages.scrollTop = messages.scrollHeight;
    get('chatform').scrollIntoView({block:'nearest'});
  }
  composer.addEventListener('focus',revealComposer);
  window.addEventListener('resize',revealComposer);
  window.visualViewport?.addEventListener('resize',revealComposer);
  function setExpanded(on) {
    room.classList.toggle('phone-chat',on);
    expand.innerHTML = icon(on?'shrink':'expand');
    expand.setAttribute('aria-label',on?'Restore player':'Expand chat');
    if (mobile) {
      room.scrollTop = 0;
      messages.scrollTop = messages.scrollHeight;
    }
  }
  const memberTitle = people.querySelector('h2');
  function paintMembers() {
    const people = users.querySelectorAll('.room-member');
    const face = people[0]?.querySelector('.member-initial');
    members.textContent = people.length + ' watching';
    memberTitle.textContent = members.textContent;
    if (face) members.prepend(face.cloneNode(true));
  }
  const memberObserver = new MutationObserver(() => queueMicrotask(paintMembers));
  const option = (key, title, run) => {
    const node = button('phone-option','',run);
    node.innerHTML = icon(key);
    node.append(make('span','',title));
    return node;
  };
  const runControl = id => () => {
    closeLayers();
    get(id).click();
  };
  const hint = text => make('p','phone-hint',text);
  const exit = option('exit','Leave room',showLeave);
  exit.classList.add('phone-danger');
  phoneMenu.append(
    option('invite','Room members',showMembers),
    option('tools','Player tools',()=>openSheet(options)),
    option('link','Invite friends',showInvite),
    exit,
    hint('Open Player tools for the video queue, playback controls and room settings.')
  );
  people.append(option('invite','Invite friends',showInvite));
  const copyCode = option('copy','',runControl('roomcode'));
  const copyLink = option('link','Copy invite link',runControl('copy'));
  copyLink.classList.add('phone-primary');
  share.append(make('p','phone-note','Room code'),copyCode,copyLink,
    button('phone-secondary','QR code and sharing options',runControl('invitebtn')));
  confirmLeave.append(make('p','phone-note','You can rejoin with the room code while the party is active.'),
    button('phone-option phone-primary','Leave room',runControl('gohome')),
    button('phone-secondary','Stay here',closeLayers));

  function toggleTheatre() {
    closeLayers();
    setExpanded(false);
    if (room.classList.contains('chat-collapsed')) window.setChatCollapsed?.(false);
    else window.setChatCollapsed?.(true);
  }
  const theatre = option('cinema','Theatre mode',toggleTheatre);
  const movieTheatre = option('cinema','Theatre mode',toggleTheatre);
  const replaceVideo = option('add','Change video',()=>openSheet(sources));
  const restart = option('restart','Restart video',()=>{
    closeLayers();
    sendControl(true,0,'seek');
  });
  videoMenu.append(replaceVideo,movieTheatre,restart);
  function paintTheatre() {
    const text = room.classList.contains('chat-collapsed') ? 'Show chat' : 'Theatre mode';
    theatre.lastElementChild.textContent = movieTheatre.lastElementChild.textContent = text;
  }
  const extras = make('details','phone-extras');
  extras.append(make('summary','','More controls'));
  options.append(theatre,option('upload','Choose a video',runControl('empty-upload')),extras);
  const menuQueue = option('queue','Video queue',runControl('queuebtn'));
  const menuEnd = option('end','End party',runControl('endparty'));
  menuEnd.classList.add('phone-danger');
  const paintEnd = () => menuEnd.classList.toggle('hidden',get('endparty').classList.contains('hidden'));
  const endObserver = new MutationObserver(paintEnd);
  const theatreObserver = new MutationObserver(paintTheatre);
  menu.addEventListener('click',e=>{
    if (mobile && e.target.closest('button')) closeLayers();
  });
  for (const id of ['settings','bnote','bcc']) {
    get(id).addEventListener('click', () => { if (mobile) closeLayers(); }, true);
  }
  const input = get('url'), originalPlaceholder = input.placeholder;
  // Keep the real link form inline until playback starts. Never reparent the media.
  function placeSource() {
    if (!mobile) return;
    const playing = empty.classList.contains('hidden');
    room.classList.toggle('phone-playback',playing);
    now.hidden = !playing;
    if (playing) {
      sources.insertBefore(source,sourceHint);
      invite.before(meta);
      now.prepend(title);
    } else {
      if (active === videoMenu || active === sources) closeLayers();
      empty.querySelector('.empty-content').append(source);
      main.prepend(meta);
      get('shield').after(title);
    }
  }
  const sourceObserver = new MutationObserver(placeSource);
  const star = make('div','phone-art');
  star.innerHTML = '<svg aria-hidden="true" viewBox="0 0 278 130"><path d="M223 5Q224 17 235 18Q225 20 223 32Q221 20 211 18Q221 17 223 5M244 23Q245 30 251 31Q245 32 244 39Q243 32 237 31Q243 30 244 23"/><path d="M75 21 65 11M66 31 53 27M86 16 83 6" stroke="currentColor" stroke-width="3.7"/></svg>';
  const mascot = room.querySelector('.room-mascots');
  const movieTitle = empty.querySelector('strong');
  const fullTitle = movieTitle.textContent;
  const popcorn = () => {
    const img = make('img','phone-pop');
    img.src = '/mascot-popcorn.png';
    img.alt = '🍿';
    return img;
  };
  const linkIcon = make('span','phone-link');
  linkIcon.innerHTML = icon('link');
  let quietText;
  let ready = false;
  function decorate() {
    const quick = chat.querySelector('.quick-messages');
    if (!quick) return;
    if (mobile) {
      const quiet = chat.querySelector('.room-quiet p');
      quietText = [...quiet.childNodes];
      quiet.replaceChildren(quietText.at(-1));
      chat.querySelector('.room-copy-invite').prepend(linkIcon);
      movieTitle.replaceChildren(fullTitle.replace('🍿',''), popcorn());
      quick.firstElementChild.replaceChildren('Ready? ',popcorn());
      bar.prepend(get('reactbar'));
      get('chatform').before(quick);
      paintMembers();
      memberObserver.observe(users,{childList:true});
    } else {
      if (quietText) chat.querySelector('.room-quiet p').replaceChildren(...quietText);
      linkIcon.remove();
      movieTitle.textContent = fullTitle;
      quick.firstElementChild.textContent = 'Ready? 🍿';
      chat.querySelector('.room-quiet').append(quick);
      memberObserver.disconnect();
    }
  }
  function restore() {
    closeLayers();
    setExpanded(false);

    mobile = false;
    for (const observer of [statusObserver,sourceObserver,memberObserver,theatreObserver,endObserver,bellObserver]) observer.disconnect();
    sourceAnchor.after(source);
    toolsAnchor.after(tools);
    featureAnchor.after(features);
    features.classList.remove('mobile-sheet');
    for (const attr of ['role','aria-modal','aria-hidden']) features.removeAttribute(attr);
    star.before(mascot);
    get('shield').after(title);
    get('roomtitle').after(get('roomcode'),get('sync-status'));
    get('typing').after(get('reactbar'));
    trigger.onclick = desktopMenu;
    originalMenuParent.append(menu);
    chat.querySelector('.v2-chat-heading').before(users);
    for (const el of [meta,bar,star,leave,invite,now,expand,members,bell,featuresIcon]) el.remove();
    room.classList.remove('mobile-cinema','phone-playback');
    input.placeholder = originalPlaceholder;
    window.setChatCollapsed?.(false);
    if (ready) decorate();
  }
  function applyMode() {
    if (mobile === mq.matches) return;
    if (!mq.matches) return restore();
    mobile = true;
    // The original settings dialog remains available if the phone module cannot load.
    import('/phone-settings.js').catch(error => console.warn('Phone settings unavailable', error));
    room.classList.add('mobile-cinema');
    get('menumodal').classList.add('hidden');
    sources.append(source,sourceHint);
    if (!features.classList.contains('hidden')) get('features-close').click();
    features.classList.add('mobile-sheet');
    features.setAttribute('role','dialog');
    features.setAttribute('aria-modal','true');
    features.setAttribute('aria-hidden','true');
    document.body.append(features);

    header.append(invite,leave);
    label.after(get('roomcode'));
    meta.append(codeGroup,get('sync-status'));
    main.prepend(meta);
    mascot.before(star);
    star.append(mascot);
    get('stage').after(now,bar);
    paintStatus();
    statusObserver.observe(status,{childList:true});
    paintBell();
    bellObserver.observe(notificationControl,{attributes:true,attributeFilter:['aria-pressed']});
    chat.querySelector('.v2-chat-heading').append(members,bell,expand);
    // Preserve the existing host/guest controls and handlers in the secondary group.
    trigger.onclick = () => openSheet(phoneMenu);
    people.querySelector('.mobile-sheet-head').after(users);
    extras.append(menuQueue,menu,tools,menuEnd);
    extras.before(get('settings'));
    get('features-toggle').prepend(featuresIcon);
    input.placeholder = 'Paste a video link';
    window.setChatCollapsed?.(false);
    paintEnd();
    paintTheatre();
    placeSource();
    const watchClass = {attributes:true,attributeFilter:['class']};
    sourceObserver.observe(empty,watchClass);
    theatreObserver.observe(room,watchClass);
    endObserver.observe(get('endparty'),watchClass);
  }
  mq.addEventListener('change',applyMode);
  applyMode();
  // room-refresh builds quick replies and positions reactions after this script.
  document.addEventListener('DOMContentLoaded',()=>{
    ready = true;
    if (mobile) decorate();
    mq.addEventListener('change',()=>{if (mobile) decorate();});
  });
})();

/* Preserve the desktop artwork and copy when the phone layout is removed. */
(() => {
  const mq = matchMedia('(max-width:860px)');
  const name = document.getElementById('display-name');
  const guest = () => name.parentElement.classList.toggle('guest-face',mq.matches && name.textContent === 'Guest');
  new MutationObserver(guest).observe(name, {childList:true});
  const hero = document.querySelector('.lounge-hero');
  const photo = document.getElementById('lounge-friends');
  const heading = hero.querySelector('h1');
  const original = [...heading.childNodes];
  const scene = document.createElement('div');
  scene.className = 'phone-scene';
  scene.innerHTML = '<svg viewBox="0 0 390 260" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="4.5"><path d="M91 48 78 32M78 59 57 53M110 42 106 25"/></g><path d="M289 7Q291 23 304 24Q290 27 289 42Q286 27 274 25Q287 22 289 7ZM314 28Q315 36 322 37Q315 38 314 46Q313 38 306 37Q313 36 314 28Z"/></svg>';
  function layout() {
    guest();
    if (mq.matches) {
      heading.innerHTML = 'Movie night,<br><span>sorted.<svg aria-hidden="true" viewBox="0 0 192 14" preserveAspectRatio="none"><path d="M2 11Q45 -1 119 1Q161 2 188 9C191 10 190 12 187 12Q110 1 6 14Q-2 14 2 11Z"/></svg></span>';
      hero.append(scene);
      scene.prepend(photo);
    } else if (scene.isConnected) {
      scene.replaceWith(photo);
      heading.replaceChildren(...original);
    }
  }
  mq.addEventListener('change', layout);
  layout();
})();

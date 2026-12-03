/* Watchify cinema-first mobile UI. Desktop DOM and player code are retained. */
(() => {
  'use strict';
  const get = id => document.getElementById(id);
  const room = get('room'), main = room?.querySelector('main');
  const header = room?.querySelector('header');
  const source = main?.querySelector('.src'), tools = main?.querySelector('.watch-options');
  const chat = get('chat-sidebar'), chatToggle = get('chat-toggle'), emptyAdd = get('empty-add');
  const menu = get('menuitems');
  if (!room || !main || !header || !source || !tools || !chat || !chatToggle || !menu) return;
  const mq = window.matchMedia('(max-width:860px)');
  const sourceAnchor = document.createComment('Watchify source controls original location');
  const toolsAnchor = document.createComment('Watchify viewing controls original location');
  source.before(sourceAnchor);
  tools.before(toolsAnchor);
  let mobile = false, active = '';
  const make = (tag, cls, text) => {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text) node.textContent = text;
    return node;
  };
  const scrim = make('button','mobile-sheet-scrim');
  scrim.type='button';
  scrim.setAttribute('aria-label','Close panel');
  const createSheet = (id,title,cls) => {
    const panel=make('section','mobile-sheet '+cls);
    panel.id=id;
    panel.setAttribute('role','dialog');
    panel.setAttribute('aria-modal','true');
    panel.setAttribute('aria-label',title);
    panel.setAttribute('aria-hidden','true');
    const head=make('div','mobile-sheet-head');
    head.append(make('h2','',title));
    const close=make('button','ghost','Close');
    close.type='button';
    close.addEventListener('click',closeLayers);
    head.append(close);
    panel.append(head);
    return panel;
  };
  const sources=createSheet('mobile-source-sheet','Add a video','mobile-source-drawer');
  const options=createSheet('mobile-tools-sheet','Player tools','mobile-tools-drawer');
  const sourceHint=make('p','mobile-source-hint','Paste a supported video link, upload your own video, or choose from Google Drive. Queue keeps the next videos ready.');
  const mobileActions=make('div','mobile-cinema-actions');
  const actionSource=make('button','mobile-source-trigger','＋ Add video');
  const actionPip=make('button','mobile-pip-trigger','▣ Mini-player');
  actionSource.type=actionPip.type='button';
  actionSource.onclick=()=>openSheet('source');
  actionPip.onclick=()=>get('open-mini-player')?.click();
  mobileActions.append(actionSource,actionPip);
  main.querySelector('#stage')?.after(mobileActions);
  const closeChat=make('button','ghost mobile-chat-close','×');
  closeChat.type='button';
  closeChat.setAttribute('aria-label','Close chat');
  closeChat.onclick=()=>{if(mobile)window.setChatCollapsed?.(true); syncLayers();};
  chat.querySelector('.v2-chat-heading')?.append(closeChat);
  const badge=make('span','mobile-chat-badge');
  badge.setAttribute('aria-hidden','true');
  chatToggle.append(badge);
  const unread=get('unread');
  function paintBadge(){
    if(!unread || unread.classList.contains('hidden')){badge.textContent='';return;}
    const n=Number((unread.textContent||'').match(/^\d+/)?.[0]||0);
    badge.textContent=n>99?'99+':n>0?String(n):'';
  }
  if(unread){
    new MutationObserver(paintBadge).observe(unread,{attributes:true,attributeFilter:['class'],characterData:true,childList:true,subtree:true});
    paintBadge();
  }
  const addMenuItem=(title,fn,extra='')=>{
    const node=make('button','ghost mobile-menu-action '+extra,title);
    node.type='button';
    node.onclick=()=>{get('closemenu')?.click();fn();};
    return node;
  };
  const menuSource=addMenuItem('＋ Add a video',()=>openSheet('source'));
  const menuTools=addMenuItem('⚙ Player tools',()=>openSheet('tools'));
  const menuInvite=addMenuItem('Invite friends',()=>get('invitebtn')?.click());
  const menuEnd=addMenuItem('End party',()=>get('endparty')?.click(),'mobile-menu-danger');
  const endBtn=get('endparty');
  function updateEndAction(){
    menuEnd.classList.toggle('hidden',endBtn?.classList.contains('hidden')??true);
  }
  if(endBtn) new MutationObserver(updateEndAction).observe(endBtn,{attributes:true,attributeFilter:['class']});
  updateEndAction();
  function chatOpen(){return mobile && !room.classList.contains('chat-collapsed');}
  function syncLayers(){
    if(!mobile) return;
    const open=active!=='' || chatOpen();
    scrim.classList.toggle('is-open',open);
    document.body.classList.toggle('mobile-sheet-active',open);
    chatToggle.setAttribute('aria-label',chatOpen()?'Close live chat':'Open live chat');
    chatToggle.title=chatOpen()?'Close chat':'Open chat';
    sources.classList.toggle('is-open',active==='source');
    options.classList.toggle('is-open',active==='tools');
    sources.setAttribute('aria-hidden',String(active!=='source'));
    options.setAttribute('aria-hidden',String(active!=='tools'));
  }
  function closeLayers(){
    active='';
    if(mobile && chatOpen())window.setChatCollapsed?.(true);
    syncLayers();
  }
  function openSheet(kind){
    if(!mobile)return;
    if(chatOpen())window.setChatCollapsed?.(true);
    active=kind;
    syncLayers();
    const focus=kind==='source'?get('url'):options.querySelector('.mobile-sheet-head button');
    requestAnimationFrame(()=>focus?.focus({preventScroll:true}));
  }
  scrim.onclick=closeLayers;
  document.addEventListener('keydown',event=>{
    if(mobile && event.key==='Escape'&&(active||chatOpen())){event.preventDefault();closeLayers();}
  });
  const originalEmptyAction=emptyAdd?.onclick;
  if(emptyAdd)emptyAdd.addEventListener('click',event=>{
    if(!mobile)return;
    event.preventDefault();
    event.stopImmediatePropagation();
    openSheet('source');
  },true);
  // Unchanged original media handlers run before these passive close handlers.
  get('load')?.addEventListener('click',()=>{if(mobile && get('url')?.value.trim())closeLayers();});
  get('pick')?.addEventListener('click',()=>{if(mobile)closeLayers();});
  get('drivepick')?.addEventListener('click',()=>{if(mobile)closeLayers();});
  get('queuebtn')?.addEventListener('click',()=>{if(mobile)closeLayers();});
  get('features-toggle')?.addEventListener('click',()=>{
    if(!mobile)return;
    closeLayers();
    const pane=get('feature-panel');
    if(pane && !pane.classList.contains('hidden'))
      requestAnimationFrame(()=>pane.scrollIntoView({behavior:'smooth',block:'start'}));
  });
  chatToggle.addEventListener('click',()=>{
    if(!mobile)return;
    active='';
    syncLayers();
    if(chatOpen())requestAnimationFrame(()=>get('chatin')?.focus({preventScroll:true}));
  });
  get('menubtn')?.addEventListener('click',()=>{
    if(mobile)closeLayers();
  });
  const restore=()=>{
    active='';mobile=false;
    sources.classList.remove('is-open');
    options.classList.remove('is-open');
    sourceAnchor.after(source);
    toolsAnchor.after(tools);
    menuSource.remove();menuTools.remove();menuInvite.remove();menuEnd.remove();
    room.classList.remove('mobile-cinema');
    document.body.classList.remove('mobile-sheet-active');
    scrim.classList.remove('is-open');
    // The regular desktop sidebar should be visible after switching modes.
    window.setChatCollapsed?.(false);
  };
  const applyMode=()=>{
    if(mq.matches){
      if(mobile)return;
      mobile=true;
      room.classList.add('mobile-cinema');
      sources.append(source,sourceHint);
      options.append(tools);
      menu.prepend(menuEnd);
      menu.prepend(menuInvite);
      menu.prepend(menuTools);
      menu.prepend(menuSource);
      window.setChatCollapsed?.(true);
      syncLayers();
    }else if(mobile){
      restore();
    }
  };
  document.body.append(scrim,sources,options);
  window.addEventListener('pagehide',()=>{active='';});
  if(mq.addEventListener)mq.addEventListener('change',applyMode);
  else mq.addListener(applyMode);
  applyMode();
})();

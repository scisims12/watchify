/* Watchify desktop controls — move the existing buttons, never clone the player.
   Below 861px, restore controls to their original parents for Mobile Cinema. */
(() => {
  'use strict';
  const byId = id => document.getElementById(id);
  const room = byId('room');
  // At mobile startup the same nodes have already moved into the bottom sheets.
  const source = room?.querySelector('main .src') || byId('mobile-source-sheet')?.querySelector('.src');
  const tools = room?.querySelector('main .watch-options') || byId('mobile-tools-sheet')?.querySelector('.watch-options');
  const header = room?.querySelector('header');
  const menu = byId('menuitems');
  const menuButton = byId('menubtn');
  const endParty = byId('endparty');
  if(!room || !source || !tools || !header || !menu || !menuButton || !endParty) return;

  const mq = window.matchMedia('(min-width:861px)');
  const sourceButtons = ['pick','drivepick','queuebtn'].map(byId);
  const mini = byId('open-mini-player');
  const auto = byId('auto-mini-player')?.closest('label');
  const optionItems = [auto,byId('enable-chat-alerts'),byId('features-toggle'),tools.querySelector('.watch-help')];
  const headerItems = ['brbbtn','recapbtn','requestremote','settings','readylaunch','resync'].map(byId);
  const videoFile = byId('file');
  if(sourceButtons.some(x=>!x) || optionItems.some(x=>!x) || headerItems.some(x=>!x) || !mini || !videoFile) return;

  const create = (tag, className, label) => {
    const el=document.createElement(tag);
    if(className)el.className=className;
    if(label)el.textContent=label;
    return el;
  };
  const sourceControl=create('div','desktop-menu-holder');
  const sourceTrigger=create('button','ghost desktop-source-trigger','＋ Add source');
  const sourcePopup=create('div','desktop-control-pop hidden');
  sourcePopup.id='desktop-source-popup';
  sourcePopup.setAttribute('role','group');
  sourcePopup.setAttribute('aria-label','More video sources');
  const toolsControl=create('div','desktop-menu-holder');
  const toolsTrigger=create('button','ghost desktop-tools-trigger','⚙ Tools');
  const toolsPopup=create('div','desktop-control-pop desktop-tools-pop hidden');
  toolsPopup.id='desktop-tools-popup';
  toolsPopup.setAttribute('role','group');
  toolsPopup.setAttribute('aria-label','Viewing tools');
  const endProxy=create('button','ghost desktop-menu-end hidden','End party');
  endProxy.type='button';
  endProxy.onclick=()=>endParty.click();

  for(const [btn,control,popup] of [[sourceTrigger,sourceControl,sourcePopup],[toolsTrigger,toolsControl,toolsPopup]]){
    btn.type='button';
    btn.setAttribute('aria-haspopup','true');
    btn.setAttribute('aria-controls',popup.id);
    btn.setAttribute('aria-expanded','false');
    control.append(btn,popup);
  }
  const syncEnd=()=>endProxy.classList.toggle('hidden',endParty.classList.contains('hidden'));
  new MutationObserver(syncEnd).observe(endParty,{attributes:true,attributeFilter:['class']});
  syncEnd();

  let desktop=false, opened=null;
  function closePopup(){
    for(const [trigger,popup] of [[sourceTrigger,sourcePopup],[toolsTrigger,toolsPopup]]){
      popup.classList.add('hidden');
      trigger.setAttribute('aria-expanded','false');
    }
    opened=null;
  }
  function togglePopup(which){
    if(!desktop)return;
    const opening=opened!==which;
    closePopup();
    if(!opening)return;
    const trigger=which==='source'?sourceTrigger:toolsTrigger;
    const pop=which==='source'?sourcePopup:toolsPopup;
    pop.classList.remove('hidden');
    trigger.setAttribute('aria-expanded','true');
    opened=which;
    pop.querySelector('button, input, summary')?.focus({preventScroll:true});
  }
  sourceTrigger.onclick=()=>togglePopup('source');
  toolsTrigger.onclick=()=>togglePopup('tools');
  sourceButtons.forEach(btn=>btn.addEventListener('click',()=>{if(desktop)closePopup();}));
  optionItems.slice(1,3).forEach(btn=>btn.addEventListener('click',()=>{if(desktop)closePopup();}));
  document.addEventListener('pointerdown',event=>{
    if(desktop && opened && !event.target.closest('.desktop-menu-holder'))closePopup();
  });
  document.addEventListener('keydown',event=>{
    if(!desktop)return;
    if(event.key==='Escape' && opened){
      event.preventDefault();
      const focus=opened==='source'?sourceTrigger:toolsTrigger;
      closePopup();focus.focus();
    }
  });

  function useDesktop(){
    desktop=true;
    closePopup();
    // The real Upload/Drive/Queue buttons retain their original event listeners.
    sourceButtons.forEach(btn=>sourcePopup.append(btn));
    source.append(sourceControl);
    optionItems.forEach(node=>toolsPopup.append(node));
    tools.append(toolsControl);
    headerItems.forEach(btn=>menu.append(btn));
    menu.append(endProxy);
    syncEnd();
  }
  function useMobile(){
    desktop=false;
    closePopup();
    // Return all original controls before mobile sheets are used.
    for(const btn of sourceButtons)source.insertBefore(btn,videoFile);
    sourceControl.remove();
    tools.insertBefore(auto,mini);
    optionItems.slice(1).forEach(el=>tools.append(el));
    toolsControl.remove();
    header.insertBefore(byId('recapbtn'),endParty);
    endProxy.remove();
    byId('menumodal')?.classList.add('hidden');
    // Existing responsive placeMenu() manages the other original header actions.
  }
  const update=()=>{
    if(mq.matches===desktop)return;
    if(mq.matches)useDesktop();
    else useMobile();
  };
  if(mq.addEventListener)mq.addEventListener('change',update);
  else mq.addListener(update);
  update();
})();

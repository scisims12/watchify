(() => {
 const $ = id => document.getElementById(id);
 $('empty-upload').onclick = () => $('pick').click();
 $('empty-drive').onclick = () => $('drivepick').click();
 $('save-settings-all').onclick = () => {
   if ($('roomlock').checked && !$('lockpassword').value.trim() && !roomInfo.locked) { toast('Enter a password to lock the room.'); return; }
   if (!isHost()) return;
   const lockChanged = $('roomlock').checked !== !!roomInfo.locked || ($('roomlock').checked && $('lockpassword').value.trim());
   if (lockChanged) $('savelock').click();
   $('saveroom').click();
   $('closesettings').click();
 };
 const room = $('room');
 const theater = document.createElement('button'); theater.type='button'; theater.className='ghost room-theater'; theater.textContent='Theater mode'; theater.setAttribute('aria-pressed','false');
 theater.onclick=()=>{const next=!room.classList.contains('chat-collapsed'); window.setChatCollapsed?.(next);};
 new MutationObserver(()=>theater.setAttribute('aria-pressed',String(room.classList.contains('chat-collapsed')))).observe(room,{attributes:true,attributeFilter:['class']});
 $('open-mini-player').after(theater);
 const copy=document.createElement('button'); copy.type='button'; copy.className='ghost room-copy-invite'; copy.textContent='Copy invite link'; copy.onclick=()=>$('copy').click(); const quiet=document.createElement('div'); quiet.className='room-quiet'; quiet.innerHTML='<p>It’s quiet here.<br>Invite friends to start chatting.</p>'; quiet.append(copy); $('msgs').before(quiet);
 const msgs=$('msgs'); const updateQuiet=()=>quiet.hidden=!!msgs.querySelector('.m:not(.sys)'); new MutationObserver(updateQuiet).observe(msgs,{childList:true,subtree:true}); updateQuiet();
 const source=room.querySelector('main .src') || $('mobile-source-sheet')?.querySelector('.src'); const tools=room.querySelector('main .watch-options') || $('mobile-tools-sheet')?.querySelector('.watch-options');
 const mq=matchMedia('(min-width:861px)'); const react=$('reactbar'); const anchor=document.createComment('reactions original position'); react.before(anchor);
 // Mobile Cinema owns the reaction row on phones, including after a resize.
 const layout=()=>{
   if(mq.matches) tools.prepend(react);
   else if(!room.querySelector('.phone-bar')) anchor.after(react);
 };
 mq.addEventListener('change',layout); layout();
 const paths={ 'empty-add':'M10 14a4 4 0 0 0 6 0l3-3a4 4 0 0 0-6-6l-1 1M14 10a4 4 0 0 0-6 0l-3 3a4 4 0 0 0 6 6l1-1','empty-upload':'M12 16V3m-5 5 5-5 5 5M4 17v4h16v-4','empty-drive':'M9 3h6l7 12-3 5H5l-3-5L9 3zm0 0 7 12M15 3 5 20M2 15h20', 'brbbtn':'M10 2v2M14 2v2M6 6h12v9a4 4 0 0 1-4 4h-4a4 4 0 0 1-4-4V6zM18 7h2a2 2 0 0 1 0 4h-2','settings':'M3 7h11M18 7h3M15 4v6M3 17h3M10 17h11M9 14v6','readylaunch':'M10 2h4M12 6a8 8 0 1 0 0 16 8 8 0 0 0 0-16M12 10v4l2 2M18 5l2 2','resync':'M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8M21 3v5h-5M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16M8 16H3v5' };
 const svg=p=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${p}"/></svg>`;
 for(const [id,path] of Object.entries(paths)){const b=$(id); if(id.startsWith('empty-'))b.querySelector('span').innerHTML=svg(path);else { b.insertAdjacentHTML('afterbegin',svg(path)); if(id==='brbbtn'){const label=document.createElement('span'); label.className='brb-label'; for(const n of [...b.childNodes]) if(n.nodeType===3) label.append(n); b.append(label); } }}
 for(const b of document.querySelectorAll('.desktop-menu-end,.mobile-menu-danger')) b.insertAdjacentHTML('afterbegin',svg('M12 2v10M6 5a9 9 0 1 0 12 0'));
 // Room settings: matching outline icons on every card heading.
 const settingIcons={ 'Buffering':'M21 12a9 9 0 1 1-6.2-8.56', 'Playback controls':'M7 4l13 8-13 8z', 'Movie night':'M4 5h16v16H4zM4 10h16M8 3v4M16 3v4', 'Privacy & access':'M5 11h14v10H5zM8 11V7a4 4 0 0 1 8 0v4', 'Room details':'M3 11l9-8 9 8M5 10v10h14V10', 'Chat settings':'M4 4h16v13H8l-4 4z', 'Members & host':'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75' };
 for(const h of document.querySelectorAll('#settingsmodal .settings-card h3')){
   const title=h.textContent.replace(/^[^A-Za-z]+/,'').trim();
   if(settingIcons[title]){ h.textContent=title; h.insertAdjacentHTML('afterbegin',svg(settingIcons[title])); }
 }
 // Privacy & access lives inside Room details.
 const details=$('roomname').closest('.settings-card'), access=$('roomlock').closest('.settings-card');
 details.append($('roomlock').closest('label'), $('lockfields')); access.remove();
 const mascot=document.createElement('div'); mascot.className='settings-mascot';
 mascot.innerHTML='<p>We are watching...</p><img src="/settings-mascots.png" alt="">';
 $('chatmute').closest('.settings-card').after(mascot);
 // Members & host spans both columns, as in the reference.
 const members=$('membertools').closest('.settings-card'); members.classList.add('settings-wide'); document.querySelector('#settingsmodal .settings-content').append(members);
 // Members card: live count in the heading, invite tile after the last member.
 const list=$('membertools'), count=document.createElement('span'); count.className='member-count';
 list.closest('.settings-card').querySelector('h3').append(count);
 const invite=document.createElement('button'); invite.type='button'; invite.className='member-invite'; invite.textContent='+ Copy invite link'; invite.onclick=()=>$('copy').click();
 list.after(invite);
 const wrap=document.createElement('div'); wrap.className='member-grid'; list.before(wrap); wrap.append(list,invite);
 new MutationObserver(()=>count.textContent=list.children.length+' watching').observe(list,{childList:true});
 $('roomname').placeholder='Room name (optional)'; $('maxmembers').placeholder='Member limit: no limit';
 const stage=$('stage'), empty=$('empty'); const sourceAnchor=document.createComment('desktop source original'); if(mq.matches)source.before(sourceAnchor); else stage.after(sourceAnchor);
 // While a video is loaded, the link bar lives behind one button so the player gets the space.
 const change=document.createElement('button'); change.type='button'; change.className='ghost'; change.textContent='＋ Change video'; change.setAttribute('aria-expanded','false');
 const pop=document.createElement('div'); pop.className='change-pop hidden';
 const holder=document.createElement('div'); holder.className='change-holder'; holder.append(change,pop);
 const showPop=on=>{pop.classList.toggle('hidden',!on);change.setAttribute('aria-expanded',String(on));};
 change.onclick=()=>{showPop(pop.classList.contains('hidden'));$('url').focus();};
 document.addEventListener('pointerdown',e=>{if(!holder.contains(e.target))showPop(false);});
 document.addEventListener('keydown',e=>{if(e.key==='Escape')showPop(false);});
 $('load').addEventListener('click',()=>showPop(false));
 const updateSource=()=>{showPop(false); if(!mq.matches){if(holder.contains(source))sourceAnchor.after(source);holder.remove();return;} if(!empty.classList.contains('hidden')){holder.remove();empty.querySelector('.empty-content').append(source);} else {pop.append(source);tools.prepend(holder);if(react.parentNode===tools)tools.prepend(react);}};
 new MutationObserver(updateSource).observe(empty,{attributes:true,attributeFilter:['class']}); mq.addEventListener('change',updateSource); updateSource();
})();

(() => {
 const mascot = document.createElement('span');
 mascot.className = 'header-mascot'; mascot.setAttribute('aria-hidden', 'true');
 for (const file of ['mascot-left.svg', 'mascot-popcorn.png', 'mascot-right.svg']) {
   const img = document.createElement('img'); img.src = '/' + file; img.alt = ''; mascot.append(img);
 }
 document.querySelector('#room > header').append(mascot);
})();

(() => {
 const $ = id => document.getElementById(id);
 // The same name always gets the same face, on every device.
 const face = name => { let h = 0; for (const c of String(name)) h = (h * 31 + c.codePointAt(0)) >>> 0; return `url("/avatars/${h % 12}.svg")`; };
 const paint = () => {
   for (const el of document.querySelectorAll('#users .room-member')) {
     const name = [...el.childNodes].find(n => n.nodeType === 3)?.textContent || '';
     el.querySelector('.member-initial')?.style.setProperty('--face', face(name));
   }
   for (const el of document.querySelectorAll('#msgs .m:not(.sys):not(.mine)'))
     el.style.setProperty('--face', face(el.querySelector(':scope > b')?.textContent || ''));
 };
 for (const id of ['users', 'msgs']) new MutationObserver(paint).observe($(id), {childList: true, subtree: true});
 paint();
 const quick = document.createElement('div'); quick.className = 'quick-messages';
 for (const text of ['Ready? 🍿', 'Pause karo', 'Wapas chalao']) {
   const b = document.createElement('button'); b.type = 'button'; b.className = 'ghost'; b.textContent = text;
   // Send through the normal chat form, keeping anything already typed.
   b.onclick = () => { const input = $('chatin'), draft = input.value; input.value = text; $('chatform').requestSubmit(); input.value = draft; };
   quick.append(b);
 }
 document.querySelector('.room-quiet')?.append(quick);
})();

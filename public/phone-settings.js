// Loaded on phones only. The desktop panel remains mounted with its original handlers.
const modal = $('settingsmodal');
const phone = matchMedia('(max-width:860px)');
const memberList = $('membertools');
const panel = document.createElement('div');
panel.id = 'phoneSettings';
panel.innerHTML = `
  <div class="head"><h2>Room settings</h2><button type="button" id="phoneSettingsClose" aria-label="Close settings"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5l14 14M5 19 19 5"/></svg></button></div>
  <div class="setform">
    <div class="settabs" role="tablist" aria-label="Room settings">
      <button type="button" role="tab" id="tab0" aria-controls="view0">Playback</button>
      <button type="button" role="tab" id="tab1" aria-controls="view1">Room &amp; chat</button>
      <button type="button" role="tab" id="tab2" aria-controls="view2">Members</button>
    </div>
    <div class="setscroll" id="setscroll">
      <section role="tabpanel" id="view0" aria-labelledby="tab0">
        <div class="sgroup">
          <h3><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3A9 9 0 1 0 21 12 M16 4l.3.15 M19.5 7.2l.2.3 M12 8v4l3 2"/></svg> Buffering</h3>
          <div class="setseg" data-key="buffer" role="group" aria-label="Buffering">
            <button type="button">Smart</button><button type="button">Together</button><button type="button">Uninterrupted</button>
          </div>
          <p id="bufferHint"></p>
        </div>
        <div class="sgroup">
          <h3><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 4q0-1.5 1.5-.7l13 7.8q1.5.9 0 1.8l-13 7.8Q6 21.5 6 20Z"/></svg> Playback controls</h3>
          <div class="setseg" data-key="control" role="group" aria-label="Playback controls">
            <button type="button">Everyone</button><button type="button">Host only</button><button type="button">Ask host</button>
          </div><p id="controlHint"></p>
        </div>
        <div class="schedcard">
          <strong><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 5h12q3 0 3 3v10q0 3-3 3H6q-3 0-3-3V8q0-3 3-3M7 3v4m10-4v4M3 10h18M8 14h.1m4 0h.1m4 0h.1M8 17h.1m4 0h.1"/></svg> Movie night</strong>
          <p id="movieHint">Pick a date and time.</p>
          <button type="button" id="scheduleBtn" aria-expanded="false" aria-controls="scheduleFields"><span>Schedule</span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14m-6-6 6 6-6 6"/></svg></button>
          <img src="/room-mascots.png" alt="">
          <svg class="glint" viewBox="0 0 42 42" aria-hidden="true"><path d="M14 1Q16 14 25 15Q15 17 14 29Q12 17 2 15Q12 14 14 1M31 13Q32 21 39 22Q32 23 31 31Q30 23 24 22Q30 21 31 13"/></svg>
        </div>
        <div id="scheduleFields" hidden>
          <label class="setfield">Movie night title<input id="movieTitle" placeholder="Saturday movie night" maxlength="60"></label>
          <label class="setfield">Date and time<input id="movieDate" type="datetime-local"></label>
          <p>Choose a time within the next 14 days. Friends can join early.</p>
          <button id="removeDate" class="setdanger" type="button">Clear schedule</button>
        </div>
      </section>
      <section role="tabpanel" id="view1" aria-labelledby="tab1" hidden>
        <div class="sgroup"><h3><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 11l10-8 10 8M5 9v11h14V9M10 20v-6h4v6"/></svg> Room details</h3>
          <div class="setfields">
            <label class="setfield">Room name<input id="setName" placeholder="Optional" maxlength="40"></label>
            <label class="setfield">Member limit<input id="setLimit" type="text" inputmode="numeric" maxlength="2" placeholder="No limit"></label>
          </div>
          <label class="settoggle">Lock room<input id="setLock" role="switch" type="checkbox"></label>
          <p id="lockNote">Anyone with the link can join.</p>
          <label class="setfield" id="passField" hidden>Room password<input id="setPass" type="password" autocomplete="new-password" placeholder="For new members" maxlength="64"></label>
        </div>
        <div class="sgroup">
          <h3><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 4h12q3 0 3 3v8q0 3-3 3H9l-6 4V7q0-3 3-3M8 9h8M8 13h5"/></svg> Chat settings</h3>
          <label class="settoggle">Mute chat for members<input id="setMute" role="switch" type="checkbox"></label>
          <p id="muteNote">Members can send messages while watching.</p>
          <button type="button" id="clearAsk" class="setdanger"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7"/></svg> Clear all chat</button>
          <div id="clearconfirm" hidden><p>Clear all messages for everyone in this room?</p><div>
              <button type="button" id="noClear">Cancel</button><button type="button" id="yesClear" class="setdanger">Clear chat</button>
            </div></div>
        </div>
      </section>
      <section role="tabpanel" id="view2" aria-labelledby="tab2" hidden>
        <div class="sgroup">
          <h3><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 20v-1a5 5 0 0 0-5-5H7a5 5 0 0 0-5 5v1M12.5 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0M16 3.5a4 4 0 0 1 0 7.5m1 3q5 .5 5 6"/></svg> Members &amp; host <span class="watchcount"></span></h3>
          <div id="phoneMemberList"></div>
        </div>
        <div class="sgroup"><h3><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 2h6q3 0 3 3v14q0 3-3 3H9q-3 0-3-3V5q0-3 3-3M10 7a2 2 0 1 0 4 0 2 2 0 0 0-4 0M10 14h.1m4 0h.1M10 17h.1m4 0h.1"/></svg> Pass remote duration</h3>
          <div class="setseg" data-key="duration" role="group" aria-label="Pass remote duration">
            <button type="button">5 min</button><button type="button">10 min</button><button type="button">20 min</button><button type="button">30 min</button>
          </div><p id="durationHint"></p></div>
        <div class="sgroup"><h3><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 20v-1a5 5 0 0 0-5-5H7a5 5 0 0 0-5 5v1M12.5 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0M19 7v7m-3.5-3.5h7"/></svg> Invite friends</h3>
          <p>Share this room code with a friend.</p>
          <button type="button" class="option" id="copyRoom"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 8h9q2 0 2 2v9q0 2-2 2h-9q-2 0-2-2v-9q0-2 2-2ZM15 5q0-2-2-2H5Q3 3 3 5v8q0 2 2 2"/></svg> Copy room code · <span id="activeRoomCode"></span></button>
        </div>
      </section>
      <p role="alert" class="formerror" id="settingError" hidden></p>
    </div>
    <div class="setfoot"><button type="button" id="saveAll"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12l5 5L20 7"/></svg> Save changes</button></div>
  </div>`;

const modes = {
  buffer: ['smart', 'together', 'uninterrupted'],
  control: ['everyone', 'host', 'ask'],
  duration: ['5', '10', '20', '30']
};
const notes={
 buffer:['Wait up to 5 seconds for others to catch up. Google Drive buffering only affects you.','Pause until everyone is ready. Google Drive buffering only affects you.','Keep the movie playing when someone buffers.'],
 control:['Anyone in the room can play, pause or skip ahead for everyone.','Only the host can play, pause or seek for everyone.','Members must ask the host for control before changing playback.'],
 duration:[5,10,20,30].map(n=>'When you pass the remote, control returns to you after '+n+' minutes.')
};

const field = id => panel.querySelector('#' + id);
const tabs = [...panel.querySelectorAll('[role=tab]')];
const error = field('settingError');
const scroll = field('setscroll');
const draft = {};
let initial;
let previousFocus;
const close = () => $('closesettings').click();

function resetError() {
  error.hidden = true;
  panel.querySelectorAll('[aria-invalid]').forEach(input => input.removeAttribute('aria-invalid'));
}
function switchPage(index) {
  tabs.forEach((tab, i) => {
    tab.setAttribute('aria-selected', String(i === index));
    tab.tabIndex = i === index ? 0 : -1;
    field('view'+i).hidden = i !== index;
  });
  resetError();
  scroll.scrollTop = 0;
}
tabs.forEach((tab, i) => {
  tab.onclick = () => switchPage(i);
  tab.onkeydown = event => {
    const target = {ArrowLeft:(i+2)%3, ArrowRight:(i+1)%3, Home:0, End:2}[event.key];
    if (target === undefined) return;
    event.preventDefault();
    switchPage(target);
    tabs[target].focus();
  };
});
function select(key, value) {
  draft[key] = value;
  // The shared Pass remote button reads this select at the moment of the click.
  if (key === 'duration') $('passmin').value = value;
  const choices = panel.querySelector('[data-key="'+key+'"]').children;
  modes[key].forEach((item,i) => choices[i].setAttribute('aria-pressed',String(item === value)));
  field(key+'Hint').textContent = notes[key][modes[key].indexOf(value)];
}
for (const group of panel.querySelectorAll('.setseg')) {
  const key = group.dataset.key;
  [...group.children].forEach((button,i) => button.onclick = () => select(key,modes[key][i]));
}
function paintToggles() {
  const locked = field('setLock').checked;
  field('passField').hidden = !locked;
  field('lockNote').textContent = locked ? 'New members will need a password.' : 'Anyone with the link can join.';
  field('muteNote').textContent = field('setMute').checked
    ? 'Only the host can send messages. Everyone can still watch.'
    : 'Members can send messages while watching.';
}
function scheduleOpen(open) {
  field('scheduleFields').hidden = !open;
  field('scheduleBtn').setAttribute('aria-expanded', String(open));
  const date = field('movieDate').value;
  field('movieHint').textContent = date
    ? new Date(date).toLocaleString(undefined,{day:'numeric',month:'short',hour:'numeric',minute:'2-digit'})
    : 'Pick a date and time.';
  field('scheduleBtn').firstElementChild.textContent = open ? 'Back to playback' : date ? 'Edit schedule' : 'Schedule';
}
function clearPrompt(on) {
  field('clearAsk').hidden = on;
  field('clearconfirm').hidden = !on;
}
panel.oninput = resetError;
field('phoneSettingsClose').onclick = close;
field('setLock').onchange = field('setMute').onchange = paintToggles;
field('scheduleBtn').onclick = () => {
  scheduleOpen(field('scheduleFields').hidden);
  scroll.scrollTop = 0;
};
field('movieDate').oninput = () => scheduleOpen(true);
field('removeDate').onclick = () => {
  field('movieTitle').value = field('movieDate').value = '';
  resetError();
  scheduleOpen(false);
  field('scheduleBtn').focus();
};
field('clearAsk').onclick = () => { clearPrompt(true); field('noClear').focus(); };
field('noClear').onclick = () => { clearPrompt(false); field('clearAsk').focus(); };
field('yesClear').onclick = () => {
  if (isHost() && socket.connected) socket.emit('clear-chat');
  else toast('Reconnect as host to clear chat.');
  field('noClear').click();
};
field('copyRoom').onclick = () => $('roomcode').click();

function invalid(page, id, text) {
  switchPage(page);
  if (page === 0) scheduleOpen(true);
  const input = field(id);
  input.setAttribute('aria-invalid','true');
  error.hidden = false;
  error.textContent = text;
  input.focus();
  error.scrollIntoView({block:'nearest'});
}

// Do not re-send unchanged settings. Reapplying the control mode cancels a passed remote.
field('saveAll').onclick = () => {
  if (!isHost() || !socket.connected) return toast('Reconnect as host to save changes.');
  const name = field('setName').value.trim();
  const limit = field('setLimit').value.trim();
  const locked = field('setLock').checked;
  const password = field('setPass').value;
  const muted = field('setMute').checked;
  const title = field('movieTitle').value.trim();
  const date = field('movieDate').value;
  const at = new Date(date).getTime();
  const reschedule = title !== initial.title || date !== initial.date;
  if (field('movieDate').validity.badInput || (reschedule && (title || date) &&
      (!date || at <= serverNow() || at > serverNow() + 14*86400000))) {
    return invalid(0,'movieDate','Choose a future time within the next 14 days.');
  }
  if (limit && (!/^\d+$/.test(limit) || Number(limit)<2 || Number(limit)>50))
    return invalid(1,'setLimit','Enter 2 to 50 members, or leave the limit empty.');
  if (locked && !initial.locked && !password.trim())
    return invalid(1,'setPass','Enter a password to lock the room.');

  if (draft.buffer !== initial.buffer) socket.emit('set-buffer-mode',draft.buffer);
  if (draft.control !== initial.control) socket.emit('set-mode',draft.control);
  if (name !== initial.name) socket.emit('set-room-name',name);
  if (Number(limit) !== initial.limit) socket.emit('set-max',Number(limit));
  if (locked !== initial.locked || (locked && password.trim()))
    socket.emit('set-lock',{locked,password:locked ? password : ''});
  if (muted !== initial.muted) socket.emit('set-chat-muted',muted);
  if (reschedule) socket.emit('set-schedule',date ? {title,at} : {clear:true});
  initial.duration = draft.duration;
  close();
  toast('Room settings saved');
};

// Reuse the live member rows and their host controls, including timed remote access.
const memberHome = memberList.parentElement;
function paintConnection(status) {
  status.textContent = socket.connected ? 'Connected' : 'Reconnecting';
  status.classList.toggle('offline', !socket.connected);
}
const connectionObserver = new MutationObserver(() => {
  const status = panel.querySelector('.phone-host-status');
  if (status) paintConnection(status);
});
const updateMembers = () => {
  panel.querySelector('.watchcount').textContent = memberList.children.length + ' watching';
  const faces = $('users').querySelectorAll('.member-initial');
  [...memberList.children].forEach((row,i) => {
    const face = faces[i]?.style.getPropertyValue('--face');
    if (face) row.style.setProperty('--face',face);
    if (roomInfo.users[i]?.host) {
      const status = document.createElement('span');
      status.className = 'phone-host-status';
      paintConnection(status);
      row.querySelector('.member-identity').append(status);
    }
  });
};
const membersObserver = new MutationObserver(updateMembers);
function mount() {
  initial = {
    duration:$('passmin').value,
    buffer:roomInfo.bufferMode || 'smart', control:roomInfo.mode, name:roomInfo.name || '',
    limit:roomInfo.maxMembers || 0, locked:!!roomInfo.locked, muted:!!roomInfo.chatMuted,
    title:roomInfo.schedule?.title || '', date:$('schedat').value
  };
  select('buffer',initial.buffer);
  select('control',initial.control);
  select('duration',initial.duration);
  field('setName').value = initial.name;
  field('setLimit').value = initial.limit || '';
  field('setLock').checked = initial.locked;
  field('setPass').placeholder = initial.locked ? 'Leave blank to keep password' : 'For new members';
  field('setMute').checked = initial.muted;
  field('movieTitle').value = initial.title;
  field('movieDate').value = initial.date;
  field('activeRoomCode').textContent = $('roomcode').textContent;
  paintToggles();
  clearPrompt(false);
  scheduleOpen(false);
  previousFocus = document.activeElement;
  field('phoneMemberList').append(memberList);
  membersObserver.observe(memberList,{childList:true});
  connectionObserver.observe($('sync-status'),{childList:true});
  updateMembers();
  modal.append(panel);
  switchPage(0);
  field('phoneSettingsClose').focus({preventScroll:true});
}
function unmount() {
  membersObserver.disconnect();
  connectionObserver.disconnect();
  $('passmin').value = initial.duration;
  memberList.querySelectorAll('details').forEach(item => item.open = false);
  [...memberList.children].forEach(row => row.style.removeProperty('--face'));
  memberList.querySelectorAll('.phone-host-status').forEach(status => status.remove());
  memberHome.prepend(memberList);
  field('setPass').value = '';
  panel.remove();
  if (phone.matches && previousFocus?.isConnected) previousFocus.focus({preventScroll:true});
  initial = previousFocus = null;
}
function syncPanel() {
  const visible = phone.matches && !modal.classList.contains('hidden') && isHost();
  if (visible && !panel.isConnected) mount();
  if (!visible && panel.isConnected) unmount();
}
panel.addEventListener('keydown',event => {
  if (event.key === 'Escape') { event.stopPropagation(); close(); }
  if (event.key !== 'Tab') return;
  const first = field('phoneSettingsClose'), last = field('saveAll');
  if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
  else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
});
new MutationObserver(syncPanel).observe(modal,{attributes:true,attributeFilter:['class']});
phone.addEventListener('change',syncPanel);
syncPanel();

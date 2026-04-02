'use strict';

/* ════════════════════════════════════
   STATE
════════════════════════════════════ */
let clients       = JSON.parse(localStorage.getItem('daftar_clients') || '[]');
let currentId     = null;
let pendingDebt   = 0;
let lpTimer       = null;
let ctxClientId   = null;

/* ════════════════════════════════════
   DOM
════════════════════════════════════ */
const splash         = document.getElementById('splash');
const screenHome     = document.getElementById('screen-home');
const screenAdd      = document.getElementById('screen-add');
const screenProfile  = document.getElementById('screen-profile');

const searchInput    = document.getElementById('search-input');
const clientsList    = document.getElementById('clients-list');
const emptyState     = document.getElementById('empty-state');

const btnOpenAdd     = document.getElementById('btn-open-add');
const btnCloseAdd    = document.getElementById('btn-close-add');
const sheetBackdrop  = document.getElementById('sheet-backdrop');
const btnConfirmAdd  = document.getElementById('btn-confirm-add');
const newName        = document.getElementById('new-client-name');
const newPhone       = document.getElementById('new-client-phone');
const newNote        = document.getElementById('new-client-note');

const btnBack        = document.getElementById('btn-back');
const profileAvatar  = document.getElementById('profile-avatar');
const profileName    = document.getElementById('profile-name');
const profilePhone   = document.getElementById('profile-phone');
const profileNote    = document.getElementById('profile-note');
const debtAmount     = document.getElementById('debt-amount');
const debtStatus     = document.getElementById('debt-status');
const btnSave        = document.getElementById('btn-save-debt');

const ctxMenu        = document.getElementById('ctx-menu');
const ctxDelete      = document.getElementById('ctx-delete');
const delModal       = document.getElementById('del-modal');
const delMsg         = document.getElementById('del-msg');
const btnCancelDel   = document.getElementById('btn-cancel-del');
const btnConfirmDel  = document.getElementById('btn-confirm-del');
const toastEl        = document.getElementById('toast');

/* ════════════════════════════════════
   SPLASH
════════════════════════════════════ */
window.addEventListener('load', () => {
  setTimeout(() => {
    splash.classList.add('hide');
    showScreen('screen-home');
    setTimeout(() => splash.classList.add('gone'), 750);
  }, 2200);
});

/* ════════════════════════════════════
   SCREENS
════════════════════════════════════ */
function showScreen(id) {
  document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
  document.getElementById(id).classList.add('active');
}

/* ════════════════════════════════════
   STORAGE
════════════════════════════════════ */
function save() {
  localStorage.setItem('daftar_clients', JSON.stringify(clients));
}

/* ════════════════════════════════════
   HELPERS
════════════════════════════════════ */
function uid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
}

function initials(name) {
  const p = name.trim().split(/\s+/);
  return p.length >= 2 ? p[0][0] + p[1][0] : name.slice(0, 2).toUpperCase();
}

function gradClass(idx) {
  return 'g' + (idx % 6);
}

function fmtDebt(v) {
  // show 0.5 as "0.5", integers without decimal
  return Number.isInteger(v) ? String(v) : v.toFixed(1);
}

/* ════════════════════════════════════
   TOAST
════════════════════════════════════ */
let toastTid;
function showToast(msg, color) {
  toastEl.textContent = msg;
  toastEl.style.borderColor = color || 'var(--blue-line)';
  toastEl.classList.remove('hidden');
  void toastEl.offsetWidth;
  toastEl.classList.add('show');
  clearTimeout(toastTid);
  toastTid = setTimeout(() => {
    toastEl.classList.remove('show');
    setTimeout(() => toastEl.classList.add('hidden'), 420);
  }, 2500);
}

/* ════════════════════════════════════
   RIPPLE
════════════════════════════════════ */
function ripple(el, e) {
  const r   = document.createElement('span');
  r.className = 'ripple';
  const rect = el.getBoundingClientRect();
  r.style.left = ((e.clientX || rect.left + rect.width / 2) - rect.left - 5) + 'px';
  r.style.top  = ((e.clientY || rect.top + rect.height / 2) - rect.top - 5) + 'px';
  el.appendChild(r);
  setTimeout(() => r.remove(), 550);
}

/* ════════════════════════════════════
   RENDER LIST
════════════════════════════════════ */
function renderList(filter = '') {
  clientsList.querySelectorAll('.client-item').forEach(el => el.remove());

  const filtered = clients.filter(c =>
    c.name.toLowerCase().includes(filter.toLowerCase())
  );

  emptyState.style.display = filtered.length === 0 ? 'flex' : 'none';

  filtered.forEach((c, idx) => {
    const div = document.createElement('div');
    div.className = 'client-item';
    div.dataset.id = c.id;
    div.style.animationDelay = (idx * 0.045) + 's';

    const d = c.debt || 0;
    const badgeClass = d === 0 ? 'zero' : d > 0 ? 'pos' : 'neg';
    const badgeText  = d === 0 ? 'لا دين' : `${fmtDebt(Math.abs(d))} د.ع`;

    div.innerHTML = `
      <div class="ci-avatar ${gradClass(idx)}">${initials(c.name)}</div>
      <div class="ci-info">
        <div class="ci-name">${c.name}</div>
        <div class="ci-sub">${c.phone || c.note || 'لا ملاحظة'}</div>
      </div>
      <span class="ci-badge ${badgeClass}">${badgeText}</span>
    `;

    // tap
    div.addEventListener('click', e => {
      ripple(div, e);
      clearTimeout(lpTimer);
      if (!div.dataset.lp) openProfile(c.id);
      delete div.dataset.lp;
    });

    // long-press
    div.addEventListener('pointerdown', e => {
      lpTimer = setTimeout(() => {
        div.dataset.lp = '1';
        showCtxMenu(e, c.id);
      }, 550);
    });
    ['pointerup', 'pointerleave', 'pointermove'].forEach(ev =>
      div.addEventListener(ev, () => clearTimeout(lpTimer))
    );

    clientsList.appendChild(div);
  });
}

/* ════════════════════════════════════
   ADD CLIENT
════════════════════════════════════ */
btnOpenAdd.addEventListener('click', () => {
  newName.value = ''; newPhone.value = ''; newNote.value = '';
  showScreen('screen-add');
  setTimeout(() => newName.focus(), 450);
});

function closeAdd() { showScreen('screen-home'); }
btnCloseAdd.addEventListener('click', closeAdd);
sheetBackdrop.addEventListener('click', closeAdd);

btnConfirmAdd.addEventListener('click', () => {
  const name = newName.value.trim();
  if (!name) {
    newName.style.borderColor = 'var(--red)';
    newName.focus();
    setTimeout(() => newName.style.borderColor = '', 1200);
    return;
  }
  clients.unshift({
    id:    uid(),
    name,
    phone: newPhone.value.trim(),
    note:  newNote.value.trim(),
    debt:  0,
    createdAt: new Date().toISOString()
  });
  save();
  renderList(searchInput.value);
  closeAdd();
  showToast(`✅ تم إضافة ${name}`);
});

[newName, newPhone, newNote].forEach(inp =>
  inp.addEventListener('keydown', e => { if (e.key === 'Enter') btnConfirmAdd.click(); })
);

/* ════════════════════════════════════
   PROFILE
════════════════════════════════════ */
function openProfile(id) {
  const c = clients.find(x => x.id === id);
  if (!c) return;
  currentId   = id;
  pendingDebt = c.debt || 0;

  profileAvatar.textContent = initials(c.name);
  profileName.textContent   = c.name;
  profilePhone.textContent  = c.phone || '';
  profileNote.textContent   = c.note  || '';

  updateDebtDisplay();
  showScreen('screen-profile');
  screenProfile.scrollTop = 0;
}

function updateDebtDisplay() {
  debtAmount.textContent = fmtDebt(pendingDebt);

  if (pendingDebt > 0) {
    debtStatus.textContent = '🔴 يوجد دين مستحق';
    debtStatus.style.color = 'var(--red)';
    debtAmount.style.background = 'linear-gradient(135deg,#ffd0da,var(--red))';
  } else if (pendingDebt < 0) {
    debtStatus.textContent = '💰 رصيد زائد';
    debtStatus.style.color = 'var(--gold)';
    debtAmount.style.background = 'linear-gradient(135deg,#ffe88a,var(--gold))';
  } else {
    debtStatus.textContent = '✅ لا يوجد دين';
    debtStatus.style.color = 'var(--green)';
    debtAmount.style.background = 'linear-gradient(135deg,#e4eeff,var(--blue-b))';
  }
  debtAmount.style.webkitBackgroundClip = 'text';
  debtAmount.style.webkitTextFillColor  = 'transparent';
  debtAmount.style.backgroundClip       = 'text';
}

function bumpAnim() {
  debtAmount.classList.remove('bump');
  void debtAmount.offsetWidth;
  debtAmount.classList.add('bump');
  setTimeout(() => debtAmount.classList.remove('bump'), 380);
}

// control buttons
document.querySelectorAll('.cb').forEach(btn => {
  btn.addEventListener('click', e => {
    ripple(btn, e);
    const val = parseFloat(btn.dataset.v);
    if (btn.dataset.a === 'add') pendingDebt += val;
    else                         pendingDebt -= val;
    // round to avoid floating point drift
    pendingDebt = Math.round(pendingDebt * 10) / 10;
    updateDebtDisplay();
    bumpAnim();
  });
});

// save
btnSave.addEventListener('click', () => {
  const c = clients.find(x => x.id === currentId);
  if (!c) return;
  const diff = pendingDebt - (c.debt || 0);
  c.debt = pendingDebt;
  save();
  renderList(searchInput.value);

  if (diff === 0) {
    showToast('✅ لا تغييرات');
  } else if (diff > 0) {
    showToast(`➕ تمت إضافة ${fmtDebt(Math.abs(diff))} د.ع`, 'var(--red)');
  } else {
    showToast(`➖ تم خصم ${fmtDebt(Math.abs(diff))} د.ع`, 'var(--green)');
  }
});

btnBack.addEventListener('click', () => showScreen('screen-home'));

/* ════════════════════════════════════
   SEARCH
════════════════════════════════════ */
searchInput.addEventListener('input', () => renderList(searchInput.value));

/* ════════════════════════════════════
   CONTEXT MENU
════════════════════════════════════ */
function showCtxMenu(e, id) {
  ctxClientId = id;
  ctxMenu.classList.remove('hidden');
  const x = e.clientX || window.innerWidth / 2;
  const y = e.clientY || window.innerHeight / 2;
  ctxMenu.style.left = Math.min(x, window.innerWidth  - 180) + 'px';
  ctxMenu.style.top  = Math.min(y, window.innerHeight -  60) + 'px';
}

document.addEventListener('click', e => {
  if (!ctxMenu.contains(e.target)) ctxMenu.classList.add('hidden');
});

ctxDelete.addEventListener('click', () => {
  ctxMenu.classList.add('hidden');
  const c = clients.find(x => x.id === ctxClientId);
  if (!c) return;
  delMsg.textContent = `هل أنت متأكد من حذف "${c.name}"؟ سيتم حذف جميع بياناته.`;
  delModal.classList.remove('hidden');
});

btnCancelDel.addEventListener('click',  () => delModal.classList.add('hidden'));

btnConfirmDel.addEventListener('click', () => {
  const c = clients.find(x => x.id === ctxClientId);
  if (c) {
    clients = clients.filter(x => x.id !== ctxClientId);
    save();
    renderList(searchInput.value);
    showToast(`🗑️ تم حذف ${c.name}`, 'var(--red)');
    if (currentId === ctxClientId) showScreen('screen-home');
  }
  delModal.classList.add('hidden');
});

/* ════════════════════════════════════
   INIT
════════════════════════════════════ */
renderList();

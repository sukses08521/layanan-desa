const app = document.querySelector('#app');
const identity = document.querySelector('#identity');
const dialog = document.querySelector('#dialog');
const alerts = document.querySelector('#alerts');
const letter = document.querySelector('#letter');
const dateFormat = new Intl.DateTimeFormat('id-ID',{dateStyle:'long',timeZone:'Asia/Jakarta'});
let user, services, profile, settings, dusunList=[], ownResident, announcementCategories=[];
let timer, known, allItems=[], filter='all', query='', page='dashboard';
let announcements=[], cultureItems=[], residentsData=[];
let bantuanAccess=false, bantuanData=null;
let statData=null;
const statView = {topicId:''};
const bantuanView = {type:'all', q:''};
let notifications=[], appVersionInfo=null, notifReadIds=new Set();
const wargaView = {dusun:'all', rt:'', rw:'', q:'', sortKey:'name', sortDir:1};
const icons={
 domisili:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z"/></svg>',
 usaha:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 9l1.7-5h14.6L21 9M3 9v11a1 1 0 0 0 1 1h16a1 1 0 0 0 1-1V9M3 9h18M9 21v-6h6v6"/></svg>',
 pengantar:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 3h7v7M21 3l-9 9M19 14v6a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1h6"/></svg>'};
const navIcons={
 dashboard:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="3" y="3" width="7" height="9" rx="1.5"/><rect x="14" y="3" width="7" height="5" rx="1.5"/><rect x="14" y="12" width="7" height="9" rx="1.5"/><rect x="3" y="16" width="7" height="5" rx="1.5"/></svg>',
 layanan:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6M9 13h6M9 17h6"/></svg>',
 profil:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 21h18M5 21V8l7-5 7 5v13M9 21v-6h6v6"/></svg>',
 pengumuman:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m3 11 18-7v16L3 13v-2zM11.6 16.8a3 3 0 1 1-5.8-1.6"/></svg>',
 warga:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-3.2 3.4-5 6.5-5s5.7 1.8 6.5 5M16 5.2a3.5 3.5 0 0 1 0 5.6M17.8 15.3c2 .6 3.3 2.2 3.7 4.7"/></svg>',
 kearifan:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 21c-4 0-7-3-7-7V5c4 0 7 3 7 7 0-4 3-7 7-7v9c0 4-3 7-7 7zM12 21v-9"/></svg>',
 statistik:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/></svg>',
 bantuan:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 21s-7.5-4.6-9.7-9A5.4 5.4 0 0 1 12 6.2 5.4 5.4 0 0 1 21.7 12C19.5 16.4 12 21 12 21z"/></svg>',
 pengaturan:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3.2"/><path d="M19 12a7 7 0 0 0-.1-1.2l2-1.5-2-3.4-2.3 1a7 7 0 0 0-2-1.2L14.2 3h-4l-.4 2.7a7 7 0 0 0-2 1.2l-2.3-1-2 3.4 2 1.5A7 7 0 0 0 5 12c0 .4 0 .8.1 1.2l-2 1.5 2 3.4 2.3-1a7 7 0 0 0 2 1.2l.4 2.7h4l.4-2.7a7 7 0 0 0 2-1.2l2.3 1 2-3.4-2-1.5c.1-.4.1-.8.1-1.2z"/></svg>'};
const initials=name=>String(name||'?').split(/\s+/).slice(0,2).map(w=>w[0]).join('').toUpperCase();
const relative=value=>{const mins=Math.round((Date.now()-new Date(value))/60000);if(mins<1)return'baru saja';if(mins<60)return mins+' menit lalu';const h=Math.round(mins/60);if(h<24)return h+' jam lalu';const d=Math.round(h/24);return d<30?d+' hari lalu':formatDate(value)};
const greeting=()=>{const h=Number(new Intl.DateTimeFormat('id-ID',{hour:'numeric',hour12:false,timeZone:'Asia/Jakarta'}).format(new Date()));return h<11?'Selamat pagi':h<15?'Selamat siang':h<19?'Selamat sore':'Selamat malam'};
const titles = {pending:'Menunggu verifikasi',approved:'Disetujui',rejected:'Ditolak'};
const escape = value => String(value ?? '').replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const formatDate = value => dateFormat.format(new Date(value));
const formatDateTime = value => new Intl.DateTimeFormat('id-ID',{day:'numeric',month:'long',year:'numeric',hour:'2-digit',minute:'2-digit',hour12:false,timeZone:'Asia/Jakarta'}).format(new Date(value)).replace(' pukul ',' · ') + ' WIB';
const formatBirth = value => value ? new Intl.DateTimeFormat('id-ID',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'}).format(new Date(value+'T00:00:00Z')) : '';
const serviceFor = id => services.find(service => service.id === id);
const formData = form => Object.fromEntries(new FormData(form));
const requestKey = () => Array.from(crypto.getRandomValues(new Uint8Array(16)),byte => byte.toString(16).padStart(2,'0')).join('');
const isAdmin = () => user && user.role === 'admin';

/* Logika murni tabel warga (diuji terpisah): saring dusun/RT/RW/cari, lalu urutkan. */
function filterResidents(list, view) {
  const q = String(view.q || '').trim().toLowerCase();
  return list.filter(item =>
    (view.dusun === 'all' || item.dusun === view.dusun) &&
    (!view.rt || item.rt === view.rt) &&
    (!view.rw || item.rw === view.rw) &&
    (!q || [item.name,item.nik,item.dusun,item.birthPlace,item.job,item.education].join(' ').toLowerCase().includes(q)));
}
function sortResidents(list, key, dir) {
  const value = item => {
    if (key === 'photo') return item.photo ? 0 : 1;
    if (key === 'ttl') return (item.birthDate || '9999') + ' ' + (item.birthPlace || '');
    return String(item[key] ?? '').toLowerCase();
  };
  return [...list].sort((a,b) => {
    const va = value(a), vb = value(b);
    const cmp = typeof va === 'number' ? va - vb : String(va).localeCompare(String(vb),'id',{numeric:true});
    return (cmp || String(a.name).localeCompare(String(b.name),'id')) * (dir < 0 ? -1 : 1);
  });
}

/* Tab bawah warga di HP: halaman mana menyalakan tab mana. */
function wargaTabForPage(current) {
  if (current === 'pengajuan') return 'pengajuan';
  if (current === 'status' || current === 'layanan') return 'status';
  if (current === 'bantuan') return 'bantuan';
  return 'berita';
}

/* Notifikasi diturunkan dari data yang sudah ada (tanpa tabel baru).
   Status baca disimpan per akun di localStorage perangkat ini. */
function buildNotifications(input) {
  const items = [];
  const serviceName = id => (input.services || []).find(item => item.id === id)?.name || 'Surat';
  const snippet = text => String(text || '').replace(/\s+/g,' ').trim().slice(0,120);
  for (const item of input.announcements || []) {
    items.push({id:'ann:'+item.id, kind:'pengumuman', icon:'pengumuman',
      title:(item.category || 'Pengumuman')+': '+item.title, body:snippet(item.body),
      date:item.created, page:'pengumuman'});
  }
  for (const item of input.culture || []) {
    items.push({id:'culture:'+item.id, kind:'kearifan', icon:'kearifan',
      title:'Kearifan lokal: '+item.title, body:snippet(item.body),
      date:item.created, page:'kearifan'});
  }
  for (const item of input.requests || []) {
    if (input.admin) {
      if (item.status === 'pending') items.push({id:'req-pending:'+item.id, kind:'pengajuan', icon:'layanan',
        title:'Pengajuan baru menunggu verifikasi',
        body:item.resident.name+' · '+serviceName(item.service)+' · '+item.purpose,
        date:item.created, page:'layanan', requestId:item.id});
    } else {
      const label = {pending:'Pengajuan menunggu verifikasi', approved:'Pengajuan disetujui',
        rejected:'Pengajuan ditolak'}[item.status] || 'Status pengajuan berubah';
      items.push({id:'req:'+item.id+':'+item.status, kind:'status', icon:'layanan',
        title:label,
        body:serviceName(item.service)+(item.number ? ' · Nomor '+item.number : '')+
          (item.status === 'rejected' && item.reason ? ' · '+item.reason : ''),
        date:item.reviewed || item.created, page:'status', requestId:item.id});
    }
  }
  const bantuan = input.bantuan;
  if (bantuan) {
    const typeName = id => (bantuan.types || []).find(item => item.id === id)?.name || 'Bantuan';
    if (!input.admin) {
      for (const type of bantuan.types || []) {
        items.push({id:'bantuan-info:'+type.id+':'+(type.updated || ''), kind:'bantuan', icon:'bantuan',
          title:'Info bantuan '+type.name,
          body:type.pickupDate ? 'Tanggal pengambilan '+type.pickupDate : 'Ketuk untuk info pengambilan',
          date:type.updated || type.created, page:'bantuan'});
      }
      for (const item of bantuan.queues || []) {
        if (item.status === 'batal') continue;
        const label = {menunggu:'Nomor antrian Anda '+item.number,
          dipanggil:'Nomor antrian Anda '+item.number+' dipanggil',
          selesai:'Pengambilan bantuan selesai'}[item.status];
        if (!label) continue;
        items.push({id:'antrian:'+item.id+':'+item.status, kind:'antrian', icon:'bantuan',
          title:label, body:typeName(item.typeId)+' · '+item.date+' · perkiraan '+item.estimatedTime+' WIB',
          date:item.updated || item.created, page:'bantuan'});
      }
    } else {
      for (const item of bantuan.queues || []) {
        if (item.status !== 'menunggu') continue;
        items.push({id:'antrian-baru:'+item.id, kind:'antrian', icon:'bantuan',
          title:'Pendaftaran antrian bantuan baru',
          body:(item.resident?.name || item.nik)+' · '+typeName(item.typeId)+' · nomor '+item.number,
          date:item.created, page:'bantuan'});
      }
    }
  }
  const version = input.appVersion;
  if (version && version.versionCode) {
    const installed = Number(input.installedVersionCode);
    const hasBridge = Number.isFinite(installed) && installed > 0;
    if (hasBridge && Number(version.versionCode) > installed) {
      items.push({id:'app-update:'+version.versionCode, kind:'pembaruan', icon:'pengaturan',
        title:'Pembaruan aplikasi tersedia v'+(version.versionName || version.versionCode),
        body:version.notes || 'Ketuk untuk mengunduh versi aplikasi terbaru.',
        date:version.date || new Date().toISOString(), action:'update', apkUrl:version.apkUrl});
    }
  }
  return items.sort((a,b) => String(b.date).localeCompare(String(a.date))).slice(0,50);
}
function notifStorageKey() { return 'ld-notif-read-'+(user ? user.nik : ''); }
function loadNotifRead() {
  try { notifReadIds = new Set(JSON.parse(localStorage.getItem(notifStorageKey()) || '[]')); }
  catch { notifReadIds = new Set(); }
}
function saveNotifRead() {
  try { localStorage.setItem(notifStorageKey(), JSON.stringify([...notifReadIds].slice(-200))); } catch {}
}
/* Jembatan notifikasi perangkat Android (hanya ada di aplikasi HP). */
function deviceNotifBridge() {
  try {
    const bridge = window.LayananDesaApp;
    return bridge && typeof bridge.getDeviceNotificationsEnabled === 'function' ? bridge : null;
  } catch { return null; }
}
function pageFromHash() {
  const match = String(location.hash || '').match(/halaman=([a-z]+)/);
  const allowed = ['dashboard','pengajuan','status','layanan','profil','pengumuman','bantuan','warga','kearifan','pengaturan'];
  return match && allowed.includes(match[1]) ? match[1] : null;
}
window.addEventListener('hashchange', () => {
  const target = pageFromHash();
  if (target && user) showPage(target).catch(error => notify(error.message));
});
function installedVersionCode() {
  try { return window.LayananDesaApp?.getVersionCode?.(); } catch { return undefined; }
}
function recomputeNotifications() {
  if (!user) { notifications = []; return; }
  notifications = buildNotifications({admin:isAdmin(), services, announcements,
    culture:cultureItems, requests:allItems, appVersion:appVersionInfo,
    bantuan:bantuanData, installedVersionCode:installedVersionCode()})
    .filter(item => !(['status','pengajuan','pembaruan','antrian'].includes(item.kind) && notifReadIds.has(item.id)));
  renderNotifBadge();
  if (document.querySelector('#notifPanel')?.classList.contains('open')) renderNotifPanel();
}
async function loadNotificationSources() {
  const [ann, culture, version, bantuan] = await Promise.allSettled([
    api('announcements'), api('culture'),
    fetch('/api/app-version').then(r => r.ok ? r.json() : null),
    bantuanAccess ? api('bantuan') : Promise.resolve(null)
  ]);
  if (ann.status === 'fulfilled') announcements = ann.value;
  if (culture.status === 'fulfilled') cultureItems = culture.value;
  if (bantuan.status === 'fulfilled' && bantuan.value) bantuanData = bantuan.value;
  if (version.status === 'fulfilled' && version.value) {
    appVersionInfo = {...version.value, date:appVersionInfo?.date || new Date().toISOString()};
  }
  recomputeNotifications();
}
function unreadCount() { return notifications.filter(item => !notifReadIds.has(item.id)).length; }
function renderNotifBadge() {
  const badge = document.querySelector('#notifBadge');
  const bell = document.querySelector('#notifBell');
  if (!badge || !bell) return;
  const count = unreadCount();
  badge.hidden = count === 0;
  badge.textContent = count > 99 ? '99+' : String(count);
  bell.setAttribute('aria-label', count ? 'Notifikasi, '+count+' belum dibaca' : 'Notifikasi');
}
function renderNotifPanel() {
  const panel = document.querySelector('#notifPanel');
  if (!panel) return;
  const count = unreadCount();
  panel.innerHTML = '<div class="notif-head"><strong>Notifikasi</strong>'
    + (count ? '<button type="button" class="notif-mark-all" id="notifMarkAll">Tandai semua dibaca</button>' : '')
    + '</div><div class="notif-list">'
    + (notifications.length ? notifications.map(item =>
        '<button type="button" class="notif-item'+(notifReadIds.has(item.id) ? '' : ' unread')+'" data-notif="'+escape(item.id)+'">'
        + '<span class="notif-icon" aria-hidden="true">'+(navIcons[item.icon] || navIcons.pengumuman)+'</span>'
        + '<span class="notif-text"><strong>'+escape(item.title)+'</strong>'
        + (item.body ? '<small>'+escape(item.body)+'</small>' : '')
        + '<small class="notif-time">'+relative(item.date)+'</small></span>'
        + (notifReadIds.has(item.id) ? '' : '<span class="notif-dot" aria-hidden="true"></span>')
        + '</button>').join('')
      : '<p class="empty">Belum ada notifikasi.</p>')
    + '</div>';
  const markAll = panel.querySelector('#notifMarkAll');
  if (markAll) markAll.onclick = () => {
    for (const item of notifications) notifReadIds.add(item.id);
    saveNotifRead(); renderNotifBadge(); renderNotifPanel();
  };
  for (const button of panel.querySelectorAll('[data-notif]')) {
    button.onclick = () => openNotification(button.dataset.notif);
  }
}
function closeNotifPanel() {
  document.querySelector('#notifPanel')?.classList.remove('open');
  document.querySelector('#notifBell')?.setAttribute('aria-expanded','false');
}
async function openNotification(id) {
  const item = notifications.find(entry => entry.id === id);
  if (!item) return;
  notifReadIds.add(item.id); saveNotifRead(); renderNotifBadge(); closeNotifPanel();
  if (item.action === 'update') {
    try {
      if (window.LayananDesaApp?.startUpdate) { window.LayananDesaApp.startUpdate(); return; }
    } catch {}
    if (item.apkUrl) window.location.href = item.apkUrl;
    return;
  }
  if (item.page) await showPage(item.page).catch(error => notify(error.message));
  if (item.requestId) openRequest(item.requestId);
}
async function api(path, body) {
  const response = await fetch('/api/'+path, body === undefined ? {} : {method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
  const result = await response.json();
  if (!response.ok) throw Object.assign(new Error(result.error),{status:response.status});
  return result;
}
function bindForm(form, handler) {
  form.onsubmit = async event => {
    event.preventDefault();
    const button = event.submitter;
    const error = form.querySelector('.error');
    if (error) error.textContent = '';
    if (button) button.disabled = true;
    try { await handler(formData(form),form,event); }
    catch (failure) { if (error) error.textContent = failure.message; else notify(failure.message); }
    finally { if (button) button.disabled = false; }
  };
}
/* Kecilkan gambar di browser sebelum dikirim: maks sisi terpanjang,
   JPEG untuk foto/gambar konten, PNG untuk logo agar transparan tetap. */
async function compressImage(file, maxSide=800, quality=0.82, keepPng=false) {
  if (!file || !file.size) return undefined;
  if (!file.type.startsWith('image/')) throw new Error('Berkas harus berupa gambar.');
  if (file.size > 8*1024*1024) throw new Error('Gambar terlalu besar (maks 8 MB).');
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, maxSide/Math.max(bitmap.width,bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1,Math.round(bitmap.width*scale));
  canvas.height = Math.max(1,Math.round(bitmap.height*scale));
  const context = canvas.getContext('2d');
  if (!keepPng) { context.fillStyle = '#ffffff'; context.fillRect(0,0,canvas.width,canvas.height); }
  context.drawImage(bitmap,0,0,canvas.width,canvas.height);
  return canvas.toDataURL(keepPng ? 'image/png' : 'image/jpeg', quality);
}
function openDialog(title, content) {
  dialog.innerHTML = '<div class="dialog-head"><h2>'+escape(title)+'</h2><button class="secondary close" aria-label="Tutup" type="button">×</button></div>'+content;
  dialog.querySelector('.close').onclick = () => dialog.close();
  if (!dialog.open) dialog.showModal();
}
function notify(message, item) {
  const notice = document.createElement('div');
  notice.className = 'toast';
  notice.textContent = message;
  if (item) {
    const open = document.createElement('button');
    open.textContent = 'Buka';
    open.onclick = () => { notice.remove(); openRequest(item.id); };
    notice.append(open);
  }
  const close = document.createElement('button');
  close.textContent = '×';
  close.setAttribute('aria-label','Tutup notifikasi');
  close.onclick = () => notice.remove();
  notice.append(close);
  alerts.append(notice);
  if (!item) setTimeout(() => notice.remove(),5000);
}

function login() {
  document.querySelectorAll('body > .bottom-tabs').forEach(el => el.remove());
  clearInterval(timer);
  user = undefined;
  bantuanAccess = false; bantuanData = null; statData = null; surveyData = null;
  notifications = []; appVersionInfo = null; notifReadIds = new Set();
  identity.textContent = '';
  alerts.replaceChildren();
  if (dialog.open) dialog.close();
  app.innerHTML = `<div class="login-grid"><section class="hero"><p class="eyebrow">Portal pelayanan desa</p><h1>Urus surat desa, cukup dari HP</h1><p>Tidak perlu antre di balai desa. Ajukan surat, pantau verifikasi, dan terima hasilnya.</p>
  <ul class="feature-list"><li><span class="tick">✓</span> Pengajuan domisili, usaha, dan pengantar</li><li><span class="tick">✓</span> Pengumuman dan informasi desa terbaru</li><li><span class="tick">✓</span> Status verifikasi terpantau langsung</li></ul></section>
  <section class="panel login-card"><h2>Masuk</h2><p class="sub">Gunakan NIK dan kata sandi yang terdaftar. Belum punya akun? Hubungi petugas desa.</p><form id="login"><label>NIK / akun petugas<input name="nik" autocomplete="username" placeholder="16 digit NIK" required></label>
  <label>Kata sandi<span class="password-wrap"><input name="password" type="password" autocomplete="current-password" required><button type="button" id="showPassword" aria-label="Tampilkan kata sandi">Lihat</button></span></label><p class="error" role="alert"></p><button>Masuk</button></form></section></div>`;
  const form = document.querySelector('#login');
  document.querySelector('#showPassword').onclick = event => { const input=form.elements.password; const show=input.type==='password'; input.type=show?'text':'password'; event.target.textContent=show?'Sembunyi':'Lihat'; };
  bindForm(form,async values => { await api('login',values); await startApp(); });
}

async function startApp() {
  const session = await api('session');
  user = session.user;
  services = session.services;
  profile = session.profile;
  settings = session.settings;
  dusunList = session.dusun || [];
  ownResident = session.resident;
  announcementCategories = session.announcementCategories || ['Pengumuman'];
  bantuanAccess = session.bantuanAccess === true;
  bantuanData = null;
  known = null;
  page = 'dashboard';
  loadNotifRead();
  identity.innerHTML = '<span class="avatar" aria-hidden="true">'+escape(initials(user.name))+'</span><span class="identity-text">'+escape(user.name)+'<small>'+(isAdmin()?'Petugas desa':'Warga')+'</small></span>'
    + '<span class="notif-wrap"><button class="icon-button" id="notifBell" aria-label="Notifikasi" aria-expanded="false" aria-haspopup="true">'
    + '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/></svg>'
    + '<span class="notif-badge" id="notifBadge" hidden></span></button>'
    + '<div class="notif-panel" id="notifPanel" role="dialog" aria-label="Daftar notifikasi"></div></span>'
    + ' <button class="secondary" id="logout">Keluar</button>'
    + '<button class="icon-button header-settings" id="headerSettings" aria-label="Pengaturan" title="Pengaturan">'+navIcons.pengaturan+'</button>';
  document.querySelector('#logout').onclick = async () => {
    try { await api('logout',{}); try { window.LayananDesaApp?.onLoggedOut?.(); } catch {} login(); } catch (error) { notify(error.message); }
  };
  const headerSettings = document.querySelector('#headerSettings');
  if (headerSettings) headerSettings.onclick = event => {
    event.preventDefault(); event.stopPropagation();
    closeNotifPanel(); showPage('pengaturan').catch(error => notify(error.message));
  };
  document.querySelector('#notifBell').onclick = async event => {
    event.stopPropagation();
    const panel = document.querySelector('#notifPanel');
    const open = panel.classList.toggle('open');
    event.currentTarget.setAttribute('aria-expanded', String(open));
    if (open) { renderNotifPanel(); loadNotificationSources().catch(() => {}); }
  };
  document.querySelector('#notifPanel').onclick = event => event.stopPropagation();
  renderShell();
  try { window.LayananDesaApp?.onLoggedIn?.(); } catch {}
  await showPage(pageFromHash() || 'dashboard');
  await refresh();
  loadNotificationSources().catch(() => {});
  clearInterval(timer);
  timer = setInterval(refresh,2500);
}
function navItems() {
  const items = [
    ['dashboard','Dashboard'],['layanan','Layanan Surat'],['profil','Profil Desa'],
    ['pengumuman','Pengumuman'],['statistik','Statistik Desa']];
  if (isAdmin() || bantuanAccess) items.push(['bantuan','Bantuan']);
  if (isAdmin()) items.push(['warga','Data Warga Desa']);
  items.push(['kearifan','Kearifan Lokal Desa'],['pengaturan','Pengaturan']);
  return items;
}
function renderShell() {
  app.innerHTML = `<div class="layout ${isAdmin() ? 'role-admin' : 'role-warga'}">
    ${isAdmin() ? '<button class="drawer-toggle" id="drawerToggle" aria-label="Buka menu navigasi" aria-expanded="false">☰<span>Menu</span></button><div class="drawer-overlay" id="drawerOverlay" hidden></div>' : ''}
    <aside class="sidenav" id="sidenav" aria-label="Menu utama">
      <div class="side-brand">${profile.logo ? '<img src="'+profile.logo+'" alt="">' : '<img src="/icon.png" alt="">'}
        <span>${escape(profile.name)}<small>${isAdmin()?'Web petugas':'Portal warga'}</small></span></div>
      <nav>${navItems().map(([id,label]) =>
        '<button class="nav-item" data-page="'+id+'" aria-current="'+(page===id?'page':'false')+'">'+navIcons[id]+'<span>'+label+'</span></button>').join('')}
      </nav>
    </aside>
    <section class="page" id="page" tabindex="-1"></section>
  </div>
  ${isAdmin() ? '' : `<nav class="bottom-tabs${bantuanAccess ? ' has-bantuan' : ''}" aria-label="Navigasi warga">
    <button class="bottom-tab" data-tab="berita">${navIcons.pengumuman}<span>Berita Desa</span></button>
    <button class="bottom-tab main" data-tab="pengajuan"><span class="tab-plus" aria-hidden="true">+</span><span>Pengajuan</span></button>
    ${bantuanAccess ? '<button class="bottom-tab" data-tab="bantuan">'+navIcons.bantuan+'<span>Bantuan</span></button>' : ''}
    <button class="bottom-tab" data-tab="status">${navIcons.layanan}<span>Status Pengajuan</span></button>
  </nav>`}`;
  for (const button of app.querySelectorAll('[data-page]')) {
    button.onclick = () => { closeDrawer(); showPage(button.dataset.page).catch(error => notify(error.message)); };
  }
  const toggle = app.querySelector('#drawerToggle');
  if (toggle) {
    toggle.onclick = () => {
      const open = app.querySelector('#sidenav').classList.toggle('open');
      toggle.setAttribute('aria-expanded', String(open));
      app.querySelector('#drawerOverlay').hidden = !open;
    };
    app.querySelector('#drawerOverlay').onclick = closeDrawer;
  }
  for (const button of app.querySelectorAll('[data-tab]')) {
    button.onclick = () => {
      const target = {berita:'dashboard', pengajuan:'pengajuan', bantuan:'bantuan', status:'status'}[button.dataset.tab];
      showPage(target).catch(error => notify(error.message));
    };
  }
  // Tab bawah freeze: pindah ke <body> agar position:fixed benar-benar
  // menempel ke layar, tidak terikat kontainer beranimasi di dalam <main>.
  document.querySelectorAll('body > .bottom-tabs').forEach(el => el.remove());
  const tabs = app.querySelector('.bottom-tabs');
  if (tabs) document.body.appendChild(tabs);
}
function closeDrawer() {
  app.querySelector('#sidenav')?.classList.remove('open');
  const overlay = app.querySelector('#drawerOverlay');
  if (overlay) overlay.hidden = true;
  app.querySelector('#drawerToggle')?.setAttribute('aria-expanded','false');
}
async function showPage(next) {
  page = next;
  for (const button of app.querySelectorAll('[data-page]')) {
    button.setAttribute('aria-current', String(button.dataset.page === page ? 'page' : 'false'));
    button.classList.toggle('active', button.dataset.page === page);
  }
  const box = document.querySelector('#page');
  if (!box) return;
  box.innerHTML = '<p class="empty">Memuat…</p>';
  for (const button of document.querySelectorAll('[data-tab]')) {
    const active = button.dataset.tab === wargaTabForPage(page);
    button.classList.toggle('active', active);
    button.setAttribute('aria-current', active ? 'page' : 'false');
  }
  if (page === 'dashboard') await pageDashboard(box);
  else if (page === 'pengajuan') pagePengajuan(box);
  else if (page === 'status') pageStatus(box);
  else if (page === 'layanan') pageLayanan(box);
  else if (page === 'profil') pageProfil(box);
  else if (page === 'pengumuman') await pagePengumuman(box);
  else if (page === 'statistik') await pageStatistik(box);
  else if (page === 'bantuan') await pageBantuan(box);
  else if (page === 'warga') await pageWarga(box);
  else if (page === 'kearifan') await pageKearifan(box);
  else if (page === 'pengaturan') pagePengaturan(box);
  window.scrollTo({top:0});
}

const statsMarkup = '<section class="stats" id="stats" aria-label="Ringkasan pengajuan"></section>';
function announcementCard(item) {
  return `<article class="content-card">${item.image ? '<button type="button" class="content-image" data-zoom-image aria-label="Perbesar gambar pengumuman"><img src="'+item.image+'" alt=""></button>' : ''}
    <div class="content-body"><span class="badge">${escape(item.category)}</span>${item.pinned ? ' <span class="badge pin">Disematkan</span>' : ''}
    <h3>${escape(item.title)}</h3><p>${escape(item.body)}</p>
    <small>${formatDateTime(item.created)} · ${relative(item.created)}</small>
    ${isAdmin() ? '<div class="actions"><button class="secondary" data-edit-ann="'+item.id+'">Edit</button><button class="secondary danger" data-del-ann="'+item.id+'">Hapus</button></div>' : ''}
    </div></article>`;
}
async function pageDashboard(box) {
  announcements = await api('announcements');
  recomputeNotifications();
  if (!isAdmin()) {
    const terbaru = [...announcements].sort((a,b) => new Date(b.created) - new Date(a.created));
    box.innerHTML = `<div class="dashboard-name">${ownResident && ownResident.photo
      ? '<img class="dashboard-photo" src="'+ownResident.photo+'" alt="Foto '+escape(user.name)+'">'
      : '<span class="dashboard-photo avatar" aria-hidden="true">'+escape(initials(user.name))+'</span>'}
      <h1 class="page-title">${escape(user.name)}</h1></div>
      <section><div class="section-heading"><h2>Pengumuman desa</h2></div>
      ${terbaru.length ? '<div class="content-grid">'+terbaru.map(announcementCard).join('')+'</div>'
        : '<p class="empty panel">Belum ada pengumuman dari desa.</p>'}</section>`;
    bindAnnouncementActions(box);
    return;
  }
  box.innerHTML = `<section class="hero compact"><p class="eyebrow">${isAdmin()?'Web petugas':'Portal warga'} · ${escape(profile.name)}</p>
    <h1>${greeting()}, ${escape(user.name)}</h1>
    <p>${isAdmin() ? 'Verifikasi pengajuan warga, kelola data dan pengumuman desa.' : 'Pilih surat yang ingin Anda ajukan, pantau hasilnya, dan ikuti informasi terbaru desa.'}</p>
    <div class="actions">${isAdmin()
      ? '<button id="counter">Pengajuan loket</button><button id="goQueue" class="secondary">Antrean pengajuan</button>'
      : '<button id="goLayanan">Ajukan surat</button><button id="goAnn" class="secondary">Lihat pengumuman</button>'}</div></section>
    ${statsMarkup}
    ${isAdmin() ? '' : `<section class="quick-menu" aria-label="Menu desa">
      ${[['profil','Profil Desa'],['pengumuman','Pengumuman'],['kearifan','Kearifan Lokal'],['pengaturan','Pengaturan']]
        .map(([id,label]) => '<button class="quick-item" data-go="'+id+'">'+navIcons[id]+'<span>'+label+'</span></button>').join('')}
    </section>`}
    <section><div class="section-heading"><h2>Pengumuman terbaru</h2>
    ${isAdmin() ? '<button class="secondary" id="newAnn">+ Pengumuman</button>' : ''}</div>
    ${announcements.length ? '<div class="content-grid">'+announcements.slice(0,3).map(announcementCard).join('')+'</div>'
      : '<p class="empty panel">Belum ada pengumuman dari desa.</p>'}</section>`;
  if (isAdmin()) {
    box.querySelector('#counter').onclick = counter;
    box.querySelector('#goQueue').onclick = () => showPage('layanan');
    box.querySelector('#newAnn').onclick = () => announcementForm();
  } else {
    box.querySelector('#goLayanan').onclick = () => showPage('pengajuan');
    box.querySelector('#goAnn').onclick = () => showPage('pengumuman');
    for (const button of box.querySelectorAll('[data-go]')) {
      button.onclick = () => showPage(button.dataset.go).catch(error => notify(error.message));
    }
  }
  bindAnnouncementActions(box);
  renderRows();
}
function bindAnnouncementActions(box) {
  for (const button of box.querySelectorAll('[data-edit-ann]')) {
    button.onclick = () => announcementForm(announcements.find(item => item.id === button.dataset.editAnn));
  }
  for (const button of box.querySelectorAll('[data-del-ann]')) {
    button.onclick = async () => {
      if (!confirm('Hapus pengumuman ini?')) return;
      try { await api('announcements/'+button.dataset.delAnn+'/delete',{}); notify('Pengumuman dihapus.'); await showPage(page); }
      catch (error) { notify(error.message); }
    };
  }
}
function announcementForm(item) {
  openDialog(item ? 'Edit pengumuman' : 'Pengumuman baru', `<form>
    <label>Judul<input name="title" maxlength="160" required value="${item ? escape(item.title) : ''}"></label>
    <label>Kategori<select name="category">${announcementCategories.map(cat =>
      '<option'+(item && item.category===cat ? ' selected' : '')+'>'+escape(cat)+'</option>').join('')}</select></label>
    <label>Isi pengumuman<textarea name="body" maxlength="5000" required>${item ? escape(item.body) : ''}</textarea></label>
    <label>Gambar (opsional)<input name="image" type="file" accept="image/*"><small>Gambar dikecilkan otomatis sebelum disimpan.</small></label>
    ${item && item.image ? '<img class="form-preview" src="'+item.image+'" alt=""><label class="check"><input type="checkbox" name="removeImage"> Hapus gambar</label>' : ''}
    <label class="check"><input type="checkbox" name="pinned" ${item && item.pinned ? 'checked' : ''}> Sematkan di atas</label>
    <p class="error" role="alert"></p><button>${item ? 'Simpan perubahan' : 'Terbitkan pengumuman'}</button></form>`);
  const form = dialog.querySelector('form');
  bindForm(form, async (values, formElement) => {
    const image = await compressImage(formElement.elements.image.files[0], 800, 0.82);
    const payload = {title:values.title, category:values.category, body:values.body, pinned:values.pinned === 'on'};
    if (image) payload.image = image;
    else if (values.removeImage === 'on') payload.image = '';
    await api(item ? 'announcements/'+item.id : 'announcements', payload);
    dialog.close();
    notify(item ? 'Pengumuman diperbarui.' : 'Pengumuman diterbitkan.');
    await showPage(page);
  });
}
async function pagePengumuman(box) {
  announcements = await api('announcements');
  recomputeNotifications();
  box.innerHTML = `<div class="section-heading"><div><h1 class="page-title">Pengumuman</h1>
    <p class="sub">Berita desa, himbauan, dan informasi penting dari pemerintah ${escape(profile.name)}.</p></div>
    ${isAdmin() ? '<button id="newAnn">+ Pengumuman baru</button>' : ''}</div>
    ${announcements.length ? '<div class="content-grid">'+announcements.map(announcementCard).join('')+'</div>'
      : '<p class="empty panel">Belum ada pengumuman.</p>'}`;
  if (isAdmin()) box.querySelector('#newAnn').onclick = () => announcementForm();
  bindAnnouncementActions(box);
}

function servicesMarkup() {
  return '<div class="services">'+services.map(service =>
    `<button class="service" data-service="${service.id}"><span class="service-icon" aria-hidden="true">${icons[service.id]||''}</span><strong>${service.name}</strong><small>${service.description}</small><span class="arrow" aria-hidden="true">→</span></button>`).join('')+'</div>';
}
function bindServices(box) {
  for (const button of box.querySelectorAll('[data-service]')) {
    button.onclick = () => submission(null,button.dataset.service);
  }
}
function pagePengajuan(box) {
  box.innerHTML = `<h1 class="page-title">Pengajuan Surat</h1>
    <p class="sub">Pilih jenis surat yang ingin Anda ajukan. Petugas desa akan memverifikasi pengajuan Anda.</p>
    ${servicesMarkup()}
    <section class="panel action-panel"><h2>Sudah mengajukan?</h2>
    <p class="sub">Pantau hasil verifikasi petugas di tab Status Pengajuan.</p>
    <div class="actions"><button class="secondary" id="goStatus">Lihat status pengajuan</button></div></section>`;
  bindServices(box);
  box.querySelector('#goStatus').onclick = () => showPage('status');
}
function queueToolbar() {
  return `<div class="toolbar"><label class="search"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/></svg><input id="search" type="search" placeholder="Cari nama, layanan, atau keperluan…" aria-label="Cari pengajuan"></label>
    <div class="chips" role="group" aria-label="Saring status">${[['all','Semua'],['pending','Menunggu'],['approved','Disetujui'],['rejected','Ditolak']].map(([value,label])=>'<button class="chip" data-filter="'+value+'" aria-pressed="'+(filter===value)+'">'+label+'</button>').join('')}</div></div>`;
}
function bindQueueToolbar(box) {
  const search = box.querySelector('#search');
  search.value = query;
  search.oninput = () => { query = search.value.trim().toLowerCase(); renderRows(); };
  for (const chip of box.querySelectorAll('[data-filter]')) chip.onclick = () => {
    filter = chip.dataset.filter;
    for (const other of box.querySelectorAll('[data-filter]')) other.setAttribute('aria-pressed', String(other===chip));
    renderRows();
  };
}
function pageStatus(box) {
  for (const item of notifications) if (item.kind === 'status') notifReadIds.add(item.id);
  saveNotifRead(); recomputeNotifications();
  box.innerHTML = `<h1 class="page-title">Status Pengajuan</h1>${statsMarkup}
    <section class="history" style="margin-top:0"><div class="section-heading"><h2>Riwayat pengajuan</h2><span class="count" id="count"></span></div>
    <p class="sub">Cek riwayat semua pengajuan Anda, dari yang terbaru. Ketuk Lihat untuk rincian dan linimasa statusnya.</p>
    ${queueToolbar()}<div id="requests" class="panel queue"></div></section>`;
  bindQueueToolbar(box);
  renderRows();
}
function pageLayanan(box) {
  const toolbar = `<div class="toolbar"><label class="search"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/></svg><input id="search" type="search" placeholder="Cari nama, layanan, atau keperluan…" aria-label="Cari pengajuan"></label>
    <div class="chips" role="group" aria-label="Saring status">${[['all','Semua'],['pending','Menunggu'],['approved','Disetujui'],['rejected','Ditolak']].map(([value,label])=>'<button class="chip" data-filter="'+value+'" aria-pressed="'+(filter===value)+'">'+label+'</button>').join('')}</div></div>`;
  box.innerHTML = `<h1 class="page-title">Layanan Surat</h1>${statsMarkup}
    ${isAdmin() ? `<section class="panel action-panel"><h2>Pelayanan loket</h2>
      <p class="sub">Buat pengajuan atas nama warga yang datang ke balai desa, atau daftarkan warga baru.</p>
      <div class="actions"><button id="counter">Pengajuan loket</button><button id="register" class="secondary">Daftarkan warga</button></div></section>`
    : `<section><h2>Layanan tersedia</h2><div class="services">${services.map(service =>
        `<button class="service" data-service="${service.id}"><span class="service-icon" aria-hidden="true">${icons[service.id]||''}</span><strong>${service.name}</strong><small>${service.description}</small><span class="arrow" aria-hidden="true">→</span></button>`).join('')}</div></section>`}
    <section class="history"><div class="section-heading"><h2>${isAdmin() ? 'Antrean pengajuan' : 'Pengajuan saya'}</h2><span class="count" id="count"></span></div>
    ${toolbar}<div id="requests" class="panel queue"></div></section>`;
  if (isAdmin()) {
    box.querySelector('#counter').onclick = counter;
    box.querySelector('#register').onclick = () => residentForm();
  } else {
    for (const button of box.querySelectorAll('[data-service]')) button.onclick = () => submission(null,button.dataset.service);
  }
  const search = box.querySelector('#search');
  search.value = query;
  search.oninput = () => { query = search.value.trim().toLowerCase(); renderRows(); };
  for (const chip of box.querySelectorAll('[data-filter]')) chip.onclick = () => {
    filter = chip.dataset.filter;
    for (const other of box.querySelectorAll('[data-filter]')) other.setAttribute('aria-pressed', String(other===chip));
    renderRows();
  };
  renderRows();
}

/* Kop surat bertingkat, urutan persis:
   PEMERINTAH KABUPATEN <kabupaten> / KECAMATAN <kecamatan> / DESA <desa>.
   Kata awalan yang sudah ditulis pengguna (Kabupaten/Kecamatan/Desa/
   Pemerintah) tidak didobelkan. Field kosong: baris disembunyikan di
   cetakan; di pratinjau (preview=true) tampil placeholder rapi. */
function kopNamePart(value, prefixes) {
  let text = String(value || '').trim().replace(/\s+/g,' ');
  let changed = true;
  while (changed) {
    changed = false;
    for (const prefix of prefixes) {
      const match = text.match(new RegExp('^'+prefix+'\\s+','i'));
      if (match) { text = text.slice(match[0].length).trim(); changed = true; }
    }
  }
  return text.toUpperCase();
}
function kopLines(source, preview) {
  const regencyRaw = String(source.regency || '').trim();
  const isKota = /^kota\s+/i.test(regencyRaw.replace(/^pemerintah\s+/i,''));
  const regency = kopNamePart(regencyRaw, ['pemerintah','kabupaten','kota']);
  const district = kopNamePart(source.district, ['pemerintah','kecamatan']);
  const village = kopNamePart(source.name, ['pemerintah','desa']);
  const lines = [
    regency ? 'PEMERINTAH '+(isKota ? 'KOTA ' : 'KABUPATEN ')+regency
      : (preview ? 'PEMERINTAH KABUPATEN …' : ''),
    district ? 'KECAMATAN '+district : (preview ? 'KECAMATAN …' : ''),
    village ? 'DESA '+village : (preview ? 'DESA …' : '')
  ].filter(Boolean);
  return lines;
}
function kopMarkup(preview) {
  const lines = kopLines(profile, preview);
  const contact = [profile.address, profile.phone ? 'Telp. '+profile.phone : '', profile.email].filter(Boolean).join(' · ');
  return `<div class="letterhead kop">${profile.logo ? '<img class="kop-logo" src="'+profile.logo+'" alt="">' : ''}
    <div>${lines.map((line,index) => '<div class="'+(index===lines.length-1 ? 'kop-name' : 'kop-line')+'">'+escape(line)+'</div>').join('')}
    ${contact ? '<div class="kop-address">'+escape(contact)+'</div>' : ''}</div></div>`;
}
function pageProfil(box) {
  box.innerHTML = `<h1 class="page-title">Profil Desa</h1>
    <section class="panel profile-card">
      ${profile.logo ? '<img class="profile-logo" src="'+profile.logo+'" alt="Logo '+escape(profile.name)+'">' : '<img class="profile-logo" src="/icon.png" alt="">'}
      <div><h2>${escape(profile.name)}</h2>
      <dl>
        ${profile.district ? '<dt>Kecamatan</dt><dd>'+escape(profile.district)+'</dd>' : ''}
        ${profile.regency ? '<dt>Kabupaten/Kota</dt><dd>'+escape(profile.regency)+'</dd>' : ''}
        ${profile.address ? '<dt>Alamat</dt><dd>'+escape(profile.address)+'</dd>' : ''}
        ${profile.phone ? '<dt>Telepon</dt><dd>'+escape(profile.phone)+'</dd>' : ''}
        ${profile.email ? '<dt>Email</dt><dd>'+escape(profile.email)+'</dd>' : ''}
        ${profile.headName ? '<dt>Kepala Desa</dt><dd>'+escape(profile.headName)+'</dd>' : ''}
      </dl></div>
    </section>
    <section class="panel"><h2>Model kop surat</h2><p class="sub">Kop ini dipakai pada surat yang dicetak.</p>
      <div class="sheet kop-preview">${kopMarkup(true)}<p class="number">Nomor 001/SKD/XII/2026</p></div></section>
    ${isAdmin() ? `<section class="panel"><h2>Edit profil desa</h2>
      <form id="profileForm">
        <label>Logo desa<input name="logo" type="file" accept="image/*"><small>PNG transparan disarankan; dikecilkan otomatis.</small></label>
        <div class="form-grid">
        <label>Nama desa<input name="name" maxlength="120" required value="${escape(profile.name)}"></label>
        <label>Kepala desa<input name="headName" maxlength="120" value="${escape(profile.headName)}"></label>
        <label>Kecamatan<input name="district" maxlength="120" value="${escape(profile.district)}"></label>
        <label>Kabupaten/Kota<input name="regency" maxlength="120" value="${escape(profile.regency)}"></label>
        <label>Telepon<input name="phone" maxlength="40" value="${escape(profile.phone)}"></label>
        <label>Email<input name="email" type="email" maxlength="120" value="${escape(profile.email)}"></label>
        </div>
        <label>Alamat kantor desa<textarea name="address" maxlength="300">${escape(profile.address)}</textarea></label>
        <p class="error" role="alert"></p><button>Simpan profil</button></form></section>` : ''}`;
  if (!isAdmin()) return;
  bindForm(box.querySelector('#profileForm'), async (values, form) => {
    const logo = await compressImage(form.elements.logo.files[0], 400, 0.9, true);
    const payload = {name:values.name, headName:values.headName, district:values.district,
      regency:values.regency, phone:values.phone, email:values.email, address:values.address};
    if (logo) payload.logo = logo;
    profile = await api('profile', payload);
    renderShell();
    await showPage('profil');
    notify('Profil desa disimpan. Kop surat ikut diperbarui.');
  });
}

async function pageWarga(box) {
  const result = await api('residents');
  residentsData = result.residents;
  dusunList = result.dusun;
  box.innerHTML = `<div class="section-heading"><div><h1 class="page-title">Data Warga Desa</h1>
    <p class="sub" id="wargaCount"></p></div>
    <button id="addResident">+ Tambah warga</button></div>
    <div class="tabs" role="tablist" aria-label="Saring dusun" id="dusunTabs"></div>
    <div class="toolbar warga-toolbar">
      <label>RT<select id="filterRt" aria-label="Saring RT"></select></label>
      <label>RW<select id="filterRw" aria-label="Saring RW"></select></label>
      <label class="search"><input id="wargaSearch" type="search" placeholder="Cari nama / NIK…" aria-label="Cari warga"></label>
    </div>
    <div class="panel table-wrap"><table class="warga-table" id="wargaTable"></table></div>`;
  box.querySelector('#addResident').onclick = () => residentForm();
  const search = box.querySelector('#wargaSearch');
  search.value = wargaView.q;
  search.oninput = () => { wargaView.q = search.value; renderWargaTable(); };
  box.querySelector('#filterRt').onchange = event => { wargaView.rt = event.target.value; renderWargaTable(); };
  box.querySelector('#filterRw').onchange = event => { wargaView.rw = event.target.value; renderWargaTable(); };
  renderWargaTable();
}
function renderWargaTable() {
  const tabs = document.querySelector('#dusunTabs');
  const table = document.querySelector('#wargaTable');
  if (!tabs || !table) return;
  tabs.innerHTML = [['all','Semua Dusun'], ...dusunList.map(name => [name,name])].map(([value,label]) =>
    '<button class="tab" role="tab" data-dusun="'+escape(value)+'" aria-selected="'+(wargaView.dusun===value)+'">'+escape(label)+'</button>').join('')
    + '<button class="tab add" id="addDusun">+ Dusun</button>';
  for (const tab of tabs.querySelectorAll('[data-dusun]')) {
    tab.onclick = () => { wargaView.dusun = tab.dataset.dusun; wargaView.rt=''; wargaView.rw=''; renderWargaTable(); };
  }
  tabs.querySelector('#addDusun').onclick = () => {
    openDialog('Tambah dusun', `<form><label>Nama dusun<input name="name" maxlength="80" placeholder="mis. Dusun Krajan" required></label>
      <p class="error" role="alert"></p><button>Tambah dusun</button></form>`);
    bindForm(dialog.querySelector('form'), async values => {
      const result = await api('dusun', values);
      dusunList = result.dusun;
      wargaView.dusun = values.name.trim();
      dialog.close();
      notify('Dusun ditambahkan.');
      renderWargaTable();
    });
  };
  const inDusun = residentsData.filter(item => wargaView.dusun === 'all' || item.dusun === wargaView.dusun);
  const fillSelect = (selector, key, label) => {
    const select = document.querySelector(selector);
    const values = [...new Set(inDusun.map(item => item[key]).filter(Boolean))].sort();
    select.innerHTML = '<option value="">Semua '+label+'</option>' +
      values.map(value => '<option value="'+escape(value)+'"'+(wargaView[key]===value?' selected':'')+'>'+label+' '+escape(value)+'</option>').join('');
  };
  fillSelect('#filterRt','rt','RT');
  fillSelect('#filterRw','rw','RW');
  const rows = sortResidents(filterResidents(residentsData, wargaView), wargaView.sortKey, wargaView.sortDir);
  document.querySelector('#wargaCount').textContent =
    rows.length+' dari '+residentsData.length+' warga'+(wargaView.dusun==='all' ? '' : ' · '+wargaView.dusun);
  const columns = [['photo','Foto'],['nik','NIK'],['name','Nama'],['ttl','TTL'],['gender','JK'],['rt','RT'],['rw','RW'],['dusun','Dusun'],['job','Pekerjaan'],['education','Pendidikan']];
  table.innerHTML = '<thead><tr>' + columns.map(([key,label]) => {
      const active = wargaView.sortKey === key;
      return '<th aria-sort="'+(active ? (wargaView.sortDir>0?'ascending':'descending') : 'none')+'">'
        + '<button class="sort" data-sort="'+key+'" title="Urutkan menurut '+label+'">'+label
        + '<span aria-hidden="true">'+(active ? (wargaView.sortDir>0?' ▲':' ▼') : ' ↕')+'</span></button></th>';
    }).join('') + '<th><span class="sr-only">Aksi</span></th></tr></thead><tbody>'
    + (rows.length ? rows.map(item => `<tr>
        <td>${item.photo ? '<img class="resident-photo" src="'+item.photo+'" alt="">' : '<span class="avatar" aria-hidden="true">'+escape(initials(item.name))+'</span>'}</td>
        <td class="mono">${escape(item.nik)}</td>
        <td><strong>${escape(item.name)}</strong>${item.hasAccount ? '' : '<small class="muted"> · belum ada akun</small>'}</td>
        <td>${escape([item.birthPlace, formatBirth(item.birthDate)].filter(Boolean).join(', ') || '—')}</td>
        <td>${item.gender === 'Laki-laki' ? 'L' : item.gender === 'Perempuan' ? 'P' : '—'}</td>
        <td>${escape(item.rt || '—')}</td><td>${escape(item.rw || '—')}</td>
        <td>${escape(item.dusun || '—')}</td>
        <td>${escape(item.job || '—')}</td><td>${escape(item.education || '—')}</td>
        <td><button class="secondary" data-edit-resident="${item.nik}">Edit</button></td></tr>`).join('')
      : '<tr><td colspan="11" class="empty">Tidak ada warga yang cocok dengan saringan ini.</td></tr>')
    + '</tbody>';
  for (const button of table.querySelectorAll('[data-sort]')) {
    button.onclick = () => {
      if (wargaView.sortKey === button.dataset.sort) wargaView.sortDir *= -1;
      else { wargaView.sortKey = button.dataset.sort; wargaView.sortDir = 1; }
      renderWargaTable();
    };
  }
  for (const button of table.querySelectorAll('[data-edit-resident]')) {
    button.onclick = () => residentForm(residentsData.find(item => item.nik === button.dataset.editResident));
  }
}
function residentForm(item) {
  openDialog(item ? 'Edit warga' : 'Tambah warga', `<form>
    ${item && item.photo ? '<img class="form-preview round" src="'+item.photo+'" alt="">' : ''}
    <label>Foto warga (opsional)<input name="photo" type="file" accept="image/*"><small>Dikecilkan otomatis.</small></label>
    <div class="form-grid">
    <label>NIK<input name="nik" inputmode="numeric" pattern="[0-9]{16}" maxlength="16" required ${item?'disabled':''} value="${item?escape(item.nik):''}"></label>
    <label>Nama lengkap<input name="name" maxlength="160" required value="${item?escape(item.name):''}"></label>
    <label>Tempat lahir<input name="birthPlace" maxlength="80" value="${item?escape(item.birthPlace):''}"></label>
    <label>Tanggal lahir<input name="birthDate" type="date" value="${item?escape(item.birthDate):''}"></label>
    <label>Jenis kelamin<select name="gender"><option value="">—</option>
      ${['Laki-laki','Perempuan'].map(value => '<option'+(item && item.gender===value?' selected':'')+'>'+value+'</option>').join('')}</select></label>
    <label>Dusun<select name="dusun"><option value="">—</option>
      ${dusunList.map(name => '<option'+(item && item.dusun===name?' selected':'')+'>'+escape(name)+'</option>').join('')}</select></label>
    <label>RT<input name="rt" inputmode="numeric" maxlength="3" placeholder="001" value="${item?escape(item.rt):''}"></label>
    <label>RW<input name="rw" inputmode="numeric" maxlength="3" placeholder="001" value="${item?escape(item.rw):''}"></label>
    <label>Pekerjaan (opsional)<input name="job" maxlength="80" placeholder="mis. Petani" value="${item?escape(item.job):''}"><small>Untuk statistik pekerjaan desa.</small></label>
    <label>Pendidikan terakhir (opsional)<input name="education" maxlength="80" placeholder="mis. SMA" value="${item?escape(item.education):''}"><small>Untuk statistik pendidikan desa.</small></label>
    </div>
    <label>Alamat<textarea name="address" maxlength="300" placeholder="Kosongkan untuk memakai dusun + RT/RW">${item?escape(item.address):''}</textarea></label>
    <label>${item ? 'Atur ulang kata sandi akun (opsional)' : 'Kata sandi akun warga (opsional)'}<input name="password" type="password" minlength="8" maxlength="128" autocomplete="new-password">
    <small>${item ? 'Isi hanya bila warga lupa kata sandi.' : 'Isi agar warga bisa masuk aplikasi; kosongkan bila hanya data kependudukan.'}</small></label>
    <p class="error" role="alert"></p><button>${item ? 'Simpan perubahan' : 'Tambah warga'}</button></form>`);
  const form = dialog.querySelector('form');
  bindForm(form, async (values, formElement) => {
    const photo = await compressImage(formElement.elements.photo.files[0], 400, 0.82);
    const payload = {nik:item ? item.nik : values.nik, name:values.name, birthPlace:values.birthPlace,
      birthDate:values.birthDate, gender:values.gender, dusun:values.dusun, rt:values.rt, rw:values.rw,
      address:values.address, job:values.job, education:values.education, password:values.password || undefined};
    if (photo) payload.photo = photo;
    await api(item ? 'residents/'+item.nik : 'residents', payload);
    dialog.close();
    notify(item ? 'Data warga diperbarui.' : 'Warga ditambahkan.');
    if (page === 'warga') await showPage('warga');
  });
}



/* ===== Statistik Desa (Desa Cantik): agregat otomatis + topik potensi
   + pendataan kuesioner per blok. Warga hanya melihat angka gabungan
   dan data potensi; catatan pendataan perorangan khusus petugas. ===== */
let surveyData = null;
const formatNumber = value => new Intl.NumberFormat('id-ID').format(Number(value) || 0);
function barChart(rows, valueKey='count', unit='') {
  const list = (rows || []).filter(row => row && row.label !== undefined);
  if (!list.length) return '<p class="empty">Belum ada data.</p>';
  const max = Math.max(1, ...list.map(row => Number(row[valueKey]) || 0));
  return '<div class="bar-chart">' + list.map(row => {
    const value = Number(row[valueKey]) || 0;
    const pct = Math.round(value / max * 100);
    return '<div class="bar-row"><span class="bar-label">'+escape(row.label)+'</span>'
      + '<span class="bar-track"><span class="bar-fill" style="width:'+pct+'%"></span></span>'
      + '<strong class="bar-value">'+formatNumber(value)+(unit ? ' '+escape(unit) : '')+'</strong></div>';
  }).join('') + '</div>';
}
function statPanel(title, inner, note='') {
  return '<section class="panel stat-panel"><h2>'+escape(title)+'</h2>'
    + (note ? '<p class="sub">'+escape(note)+'</p>' : '') + inner + '</section>';
}
function snapshotSection(d, admin) {
  const snap = d.snapshot;
  const rows = list => (list || []).map(row => ({label:row.label ?? row.name, count:row.total}));
  const head = `<div class="section-heading"><div><h2>Statistik resmi desa</h2>
    <p class="sub">${snap
      ? 'Sumber: '+escape(snap.source || 'data resmi desa')
        +(snap.updatedAt ? ' · diperbarui '+escape(formatDate(snap.updatedAt)) : '')
        +'. Angka gabungan resmi, tanpa data perorangan.'
      : 'Belum ada snapshot statistik resmi. Petugas dapat memasukkannya dari data resmi desa (mis. OpenSID).'}</p></div>
    ${admin ? '<div class="actions"><button type="button" class="secondary" id="editSnapshot">'
      +(snap ? 'Perbarui snapshot' : 'Masukkan snapshot')+'</button></div>' : ''}</div>`;
  if (!snap) return '<section class="panel stat-panel">'+head+'</section>';
  const panel = (title,list) => list && list.length ? statPanel(title, barChart(rows(list))) : '';
  return `<section class="panel stat-panel">${head}
    <section class="stats" aria-label="Angka utama statistik resmi">
      <article class="stat"><strong>${formatNumber(snap.total)}</strong><span>Total penduduk</span></article>
      <article class="stat"><strong>${formatNumber(snap.male)}</strong><span>Laki-laki</span></article>
      <article class="stat"><strong>${formatNumber(snap.female)}</strong><span>Perempuan</span></article>
      <article class="stat"><strong>${formatNumber(snap.families)}</strong><span>Keluarga (KK)</span></article>
    </section>
    <div class="stat-grid">
      ${panel('Penduduk per dusun', snap.dusun)}
      ${panel('Kelompok umur', snap.ageGroups)}
      ${panel('Pendidikan', snap.education)}
      ${panel('Pekerjaan', snap.jobs)}
      ${panel('Status kawin', snap.marital)}
    </div>
    ${snap.dusun && snap.dusun.length ? `<div class="table-wrap"><table class="warga-table">
      <thead><tr><th>Dusun</th><th>Penduduk</th><th>Keluarga (KK)</th></tr></thead>
      <tbody>${snap.dusun.map(row=>'<tr><td><strong>'+escape(row.name)+'</strong></td><td>'
        +formatNumber(row.total)+'</td><td>'+formatNumber(row.families)+'</td></tr>').join('')}
      </tbody></table></div>` : ''}
    ${snap.notes && snap.notes.length
      ? '<ul class="sub">'+snap.notes.map(note=>'<li>'+escape(note)+'</li>').join('')+'</ul>' : ''}
  </section>`;
}
function snapshotForm() {
  const current = statData?.snapshot || {
    source:'OpenSID', updatedAt:new Date().toISOString().slice(0,10),
    total:0, male:0, female:0, families:0,
    dusun:[{name:'Nama dusun',total:0,families:0}],
    ageGroups:[{label:'0–14 tahun',total:0}], education:[], jobs:[], marital:[], notes:[]};
  openDialog('Snapshot statistik resmi desa', `<form>
    <p class="sub">Tempel data gabungan dalam format JSON. Hanya angka ringkasan —
    jangan masukkan nama atau NIK warga. Angka tidak boleh negatif.</p>
    <label>Data snapshot (JSON)<textarea name="snapshot" rows="16" required>${
      escape(JSON.stringify(current,null,2))}</textarea></label>
    <p class="error" role="alert"></p><button>Simpan snapshot</button></form>`);
  bindForm(dialog.querySelector('form'), async values => {
    let parsed;
    try { parsed = JSON.parse(values.snapshot); }
    catch { throw new Error('JSON tidak valid. Periksa koma dan tanda kurungnya.'); }
    await api('statistik/snapshot', parsed);
    dialog.close();
    notify('Snapshot statistik resmi disimpan.');
    await showPage('statistik');
  });
}
async function pageStatistik(box) {
  statData = await api('statistik');
  surveyData = isAdmin() ? await api('statistik/surveys') : null;
  if (statView.topicId && !statData.topics.some(item => item.id === statView.topicId)) statView.topicId = '';
  renderStatistik(box);
}
function renderStatistik(box) {
  const d = statData;
  if (!d) return;
  const admin = isAdmin();
  const topic = d.topics.find(item => item.id === statView.topicId) || d.topics[0] || null;
  box.innerHTML = `<div class="section-heading"><div>
      <h1 class="page-title">Statistik Desa</h1>
      <p class="sub">Data ${escape(d.village)} dalam angka, semangat Desa Cantik (Desa Cinta Statistik).
      Grafik terbentuk otomatis dari data warga, bantuan, dan pengajuan yang sudah ada.</p></div>
    <div class="actions">
      <button type="button" class="secondary" id="statToAnnouncements">Buletin &amp; Pengumuman</button>
      ${admin ? '<button type="button" class="secondary" id="statDownloadCsv">Unduh CSV ringkasan</button>'
        + '<button type="button" class="secondary" id="statImportCsv">Impor CSV warga</button>' : ''}
    </div></div>
    ${snapshotSection(d, admin)}
    <div class="section-heading"><div><h2>Statistik data aplikasi</h2>
      <p class="sub">Dihitung dari data yang terdaftar di aplikasi ini (warga, bantuan,
      pengajuan). Terpisah dari statistik resmi di atas.</p></div></div>
    <section class="stats" aria-label="Angka utama desa">
      <article class="stat"><strong>${formatNumber(d.totalResidents)}</strong><span>Warga terdaftar</span></article>
      <article class="stat"><strong>${formatNumber(d.byDusun.length)}</strong><span>Dusun</span></article>
      <article class="stat"><strong>${formatNumber(d.bantuan.reduce((sum,item)=>sum+item.recipients,0))}</strong><span>Penerima bantuan</span></article>
      <article class="stat"><strong>${formatNumber(d.requests.total)}</strong><span>Pengajuan surat</span></article>
      <article class="stat"><strong>${formatNumber(d.survey.total)}</strong><span>Rumah tangga terdata kuesioner</span></article>
    </section>
    <div class="stat-grid">
      ${statPanel('Warga per dusun', barChart(d.byDusun.map(row=>({label:row.dusun,count:row.total}))))}
      ${statPanel('Jenis kelamin', barChart([
        {label:'Laki-laki',count:d.gender.male},{label:'Perempuan',count:d.gender.female},
        ...(d.gender.unknown ? [{label:'Belum diisi',count:d.gender.unknown}] : [])]))}
      ${statPanel('Kelompok umur', barChart(d.ageGroups))}
      ${statPanel('Pekerjaan', barChart(d.jobs), 'Dari field pekerjaan pada data warga.')}
      ${statPanel('Pendidikan terakhir', barChart(d.education), 'Dari field pendidikan pada data warga.')}
      ${statPanel('Penerima bantuan per jenis', d.bantuan.length
        ? barChart(d.bantuan.map(row=>({label:row.name,count:row.recipients})))
        : '<p class="empty">Belum ada jenis bantuan.</p>')}
      ${statPanel('Pengajuan surat per layanan', barChart(d.requests.byService.map(row=>({label:row.name,count:row.total}))))}
      ${statPanel('Status pengajuan surat', barChart(d.requests.byStatus))}
    </div>
    ${statPanel('Tabel warga per dusun', `<div class="table-wrap"><table class="warga-table">
      <thead><tr><th>Dusun</th><th>Warga</th><th>Laki-laki</th><th>Perempuan</th><th>Penerima bantuan</th></tr></thead>
      <tbody>${d.byDusun.map(row=>'<tr><td><strong>'+escape(row.dusun)+'</strong></td><td>'+formatNumber(row.total)
        +'</td><td>'+formatNumber(row.male)+'</td><td>'+formatNumber(row.female)+'</td><td>'
        +formatNumber(row.bantuanRecipients)+'</td></tr>').join('')}</tbody></table></div>`)}
    ${statPanel('Tabel warga per RT/RW', d.byRtRw.length ? `<div class="table-wrap"><table class="warga-table">
      <thead><tr><th>Dusun</th><th>RT</th><th>RW</th><th>Warga</th><th>Laki-laki</th><th>Perempuan</th><th>Penerima bantuan</th></tr></thead>
      <tbody>${d.byRtRw.map(row=>'<tr><td>'+escape(row.dusun)+'</td><td>'+escape(row.rt)+'</td><td>'+escape(row.rw)
        +'</td><td>'+formatNumber(row.total)+'</td><td>'+formatNumber(row.male)+'</td><td>'+formatNumber(row.female)
        +'</td><td>'+formatNumber(row.bantuanRecipients)+'</td></tr>').join('')}</tbody></table></div>`
      : '<p class="empty">Belum ada data RT/RW.</p>')}
    <div class="stat-grid">
      ${statPanel('Hasil pendataan kuesioner', d.survey.total ? `
        <p class="sub">${formatNumber(d.survey.total)} rumah tangga · ${formatNumber(d.survey.totalMembers)} anggota ·
        ${formatNumber(d.survey.withBusiness)} punya usaha/potensi.</p>
        <h3>Status rumah</h3>${barChart(d.survey.housingStatus)}
        <h3>Sumber air</h3>${barChart(d.survey.waterSource)}
        <h3>Jamban</h3>${barChart(d.survey.toilet)}`
        : '<p class="empty">Belum ada catatan pendataan kuesioner.</p>')}
    </div>
    ${admin ? surveySection() : ''}
    <section class="panel stat-panel">
      <div class="section-heading"><div><h2>Data potensi per topik</h2>
      <p class="sub">Topik bebas sesuai tema desa: UMKM, pohon kelengkeng, sayuran, stunting, dan lain-lain.
      Entri adalah data potensi yang memang untuk ditampilkan.</p></div>
      ${admin ? '<div class="actions"><button type="button" id="addStatTopic">+ Topik</button></div>' : ''}</div>
      <div class="tabs" role="tablist" aria-label="Topik statistik" id="statTopicTabs">
        ${d.topics.map(item=>'<button class="tab" role="tab" data-stat-topic="'+item.id+'" aria-selected="'
          +(topic && topic.id===item.id)+'">'+escape(item.name)+'</button>').join('')
          || '<p class="empty">Belum ada topik statistik.'+(admin?' Klik + Topik untuk mulai.':'')+'</p>'}
      </div>
      <div id="statTopicBody">${topic ? statTopicSection(topic) : ''}</div>
    </section>`;
  box.querySelector('#statToAnnouncements').onclick = () => showPage('pengumuman');
  const download = box.querySelector('#statDownloadCsv');
  if (download) download.onclick = downloadStatistikCsv;
  const importButton = box.querySelector('#statImportCsv');
  if (importButton) importButton.onclick = importResidentsCsvForm;
  const editSnapshot = box.querySelector('#editSnapshot');
  if (editSnapshot) editSnapshot.onclick = snapshotForm;
  const addTopic = box.querySelector('#addStatTopic');
  if (addTopic) addTopic.onclick = () => statTopicForm();
  for (const tab of box.querySelectorAll('[data-stat-topic]')) {
    tab.onclick = () => { statView.topicId = tab.dataset.statTopic; renderStatistik(box); };
  }
  bindStatistikActions(box);
}
function statTopicSection(topic) {
  const admin = isAdmin();
  const unit = topic.unit || '';
  return `<div class="section-heading"><div>
      <h3>${escape(topic.name)}</h3>
      ${topic.description ? '<p class="sub">'+escape(topic.description)+'</p>' : ''}
      <p class="sub">${formatNumber(topic.entryCount)} entri · total ${formatNumber(topic.totalValue)}${unit?' '+escape(unit):''}
      · ${formatNumber(topic.withCoordinates)} titik berkoordinat</p></div>
      ${admin ? '<div class="actions"><button type="button" class="secondary" data-edit-topic="'+topic.id+'">Edit topik</button>'
        + '<button type="button" class="secondary danger" data-del-topic="'+topic.id+'">Hapus topik</button>'
        + '<button type="button" data-add-entry="'+topic.id+'">+ Entri</button></div>' : ''}
    </div>
    <div class="stat-grid">
      <div><h3>Per dusun</h3>${topic.byDusun.length
        ? barChart(topic.byDusun.map(row=>({label:row.label+' ('+row.entries+' entri)',count:row.value})),'count',unit)
        : '<p class="empty">Belum ada entri.</p>'}</div>
      <div><h3>Peta tematik</h3>${statTopicMap(topic)}</div>
    </div>
    ${topic.entries.length ? `<div class="table-wrap"><table class="warga-table">
      <thead><tr><th>Nama</th><th>Dusun</th><th>RT/RW</th><th>Jumlah${unit?' ('+escape(unit)+')':''}</th><th>Keterangan</th>${admin?'<th><span class="sr-only">Aksi</span></th>':''}</tr></thead>
      <tbody>${topic.entries.map(entry=>'<tr><td><strong>'+escape(entry.name)+'</strong>'
        +(entry.lat!==null&&entry.lng!==null?'<small class="muted"> · '+entry.lat+', '+entry.lng+'</small>':'')
        +'</td><td>'+escape(entry.dusun||'—')+'</td><td>'+escape([entry.rt,entry.rw].filter(Boolean).join('/')||'—')
        +'</td><td>'+formatNumber(entry.value)+'</td><td>'+escape(entry.note||'—')+'</td>'
        +(admin?'<td><div class="actions"><button class="secondary" data-edit-entry="'+entry.id+'">Edit</button>'
          +'<button class="secondary danger" data-del-entry="'+entry.id+'">Hapus</button></div></td>':'')
        +'</tr>').join('')}</tbody></table></div>`
      : '<p class="empty">Belum ada entri pada topik ini.</p>'}`;
}
function statTopicMap(topic) {
  const points = topic.entries.filter(entry => entry.lat !== null && entry.lng !== null);
  if (!points.length) {
    return '<div class="dusun-cards">' + (topic.byDusun.length
      ? topic.byDusun.map(row=>'<article class="dusun-card"><strong>'+escape(row.label)+'</strong><span>'
        +formatNumber(row.entries)+' entri · '+formatNumber(row.value)+(topic.unit?' '+escape(topic.unit):'')+'</span></article>').join('')
      : '<p class="empty">Belum ada data wilayah.</p>') + '</div>'
      + '<p class="sub">Peta titik muncul bila entri diisi koordinat. Cara mengisi: buka Google Maps, '
      + 'tekan lama titik lokasi, salin angka lintang dan bujur yang muncul (mis. -6.200000, 106.816666), '
      + 'lalu masukkan ke kolom lintang dan bujur saat menambah/mengedit entri.</p>';
  }
  const lats = points.map(p=>p.lat), lngs = points.map(p=>p.lng);
  const minLat = Math.min(...lats), maxLat = Math.max(...lats);
  const minLng = Math.min(...lngs), maxLng = Math.max(...lngs);
  const spanLat = Math.max(maxLat-minLat, 0.001), spanLng = Math.max(maxLng-minLng, 0.001);
  const W = 640, H = 420, PAD = 46;
  const x = lng => PAD + (lng-minLng)/spanLng*(W-2*PAD);
  const y = lat => H-PAD - (lat-minLat)/spanLat*(H-2*PAD);
  const maxValue = Math.max(1, ...points.map(p=>p.value));
  return '<svg class="stat-map" viewBox="0 0 '+W+' '+H+'" role="img" aria-label="Peta tematik '
    + escape(topic.name) + '">'
    + '<rect x="0" y="0" width="'+W+'" height="'+H+'" rx="16" class="stat-map-bg"/>'
    + points.map(p=>{
        const r = 7 + Math.round(Math.sqrt(p.value/maxValue)*13);
        return '<g><title>'+escape(p.name)+' · '+formatNumber(p.value)+(topic.unit?' '+escape(topic.unit):'')
          +'</title><circle cx="'+x(p.lng).toFixed(1)+'" cy="'+y(p.lat).toFixed(1)+'" r="'+r+'" class="stat-map-point"/>'
          +'<text x="'+x(p.lng).toFixed(1)+'" y="'+(y(p.lat)-r-5).toFixed(1)+'" text-anchor="middle" class="stat-map-label">'
          +escape(p.name)+'</text></g>';
      }).join('')
    + '<text x="'+PAD+'" y="'+(H-14)+'" class="stat-map-axis">Bujur '+minLng.toFixed(4)+' – '+maxLng.toFixed(4)+'</text>'
    + '<text x="'+(W-PAD)+'" y="24" text-anchor="end" class="stat-map-axis">Lintang '+minLat.toFixed(4)+' – '+maxLat.toFixed(4)+'</text>'
    + '</svg><p class="sub">Besar titik mengikuti jumlah/nilai entri. Arahkan kursor ke titik untuk detail.</p>';
}
function surveySection() {
  const surveys = surveyData?.surveys || [];
  return `<section class="panel stat-panel">
    <div class="section-heading"><div><h2>Pendataan kuesioner per blok</h2>
    <p class="sub">Catatan rumah tangga terstruktur: Blok I identitas, Blok II anggota, Blok III perumahan,
    Blok IV usaha/potensi. Khusus petugas; warga hanya melihat ringkasannya di atas.</p></div>
    <div class="actions"><button type="button" id="addSurvey">+ Catatan pendataan</button></div></div>
    ${surveys.length ? `<div class="table-wrap"><table class="warga-table">
      <thead><tr><th>Kepala keluarga</th><th>Dusun</th><th>RT/RW</th><th>Anggota</th><th>Rumah</th><th>Air</th><th>Jamban</th><th>Usaha/potensi</th><th><span class="sr-only">Aksi</span></th></tr></thead>
      <tbody>${surveys.map(item=>'<tr><td><strong>'+escape(item.headName)+'</strong></td><td>'+escape(item.dusun||'—')
        +'</td><td>'+escape([item.rt,item.rw].filter(Boolean).join('/')||'—')+'</td><td>'+formatNumber(item.members)
        +'</td><td>'+escape(item.housingStatus||'—')+'</td><td>'+escape(item.waterSource||'—')+'</td><td>'
        +escape(item.toilet||'—')+'</td><td>'+escape(item.business||'—')+'</td>'
        +'<td><div class="actions"><button class="secondary" data-edit-survey="'+item.id+'">Edit</button>'
        +'<button class="secondary danger" data-del-survey="'+item.id+'">Hapus</button></div></td></tr>').join('')}
      </tbody></table></div>`
      : '<p class="empty">Belum ada catatan pendataan. Klik + Catatan pendataan untuk mulai.</p>'}
  </section>`;
}
function bindStatistikActions(box) {
  const topic = statData.topics.find(item => item.id === statView.topicId) || statData.topics[0];
  const addSurvey = box.querySelector('#addSurvey');
  if (addSurvey) addSurvey.onclick = () => surveyForm();
  for (const button of box.querySelectorAll('[data-edit-survey]')) {
    button.onclick = () => surveyForm(surveyData.surveys.find(item => item.id === button.dataset.editSurvey));
  }
  for (const button of box.querySelectorAll('[data-del-survey]')) {
    button.onclick = async () => {
      if (!confirm('Hapus catatan pendataan ini?')) return;
      await api('statistik/surveys/'+button.dataset.delSurvey+'/delete', {});
      notify('Catatan pendataan dihapus.');
      await showPage('statistik');
    };
  }
  if (!topic) return;
  const editTopic = box.querySelector('[data-edit-topic]');
  if (editTopic) editTopic.onclick = () => statTopicForm(topic);
  const delTopic = box.querySelector('[data-del-topic]');
  if (delTopic) delTopic.onclick = async () => {
    if (!confirm('Hapus topik "'+topic.name+'" beserta semua entrinya?')) return;
    await api('statistik/topics/'+topic.id+'/delete', {});
    statView.topicId = '';
    notify('Topik statistik dihapus.');
    await showPage('statistik');
  };
  const addEntry = box.querySelector('[data-add-entry]');
  if (addEntry) addEntry.onclick = () => statEntryForm(topic);
  for (const button of box.querySelectorAll('[data-edit-entry]')) {
    button.onclick = () => statEntryForm(topic, topic.entries.find(item => item.id === button.dataset.editEntry));
  }
  for (const button of box.querySelectorAll('[data-del-entry]')) {
    button.onclick = async () => {
      if (!confirm('Hapus entri ini?')) return;
      await api('statistik/topics/'+topic.id+'/entries/'+button.dataset.delEntry+'/delete', {});
      notify('Entri dihapus.');
      await showPage('statistik');
    };
  }
}
function statTopicForm(item) {
  openDialog(item ? 'Edit topik statistik' : 'Tambah topik statistik', `<form>
    <label>Nama topik<input name="name" maxlength="80" required placeholder="mis. UMKM, Pohon kelengkeng, Stunting"
      value="${item?escape(item.name):''}"></label>
    <label>Satuan jumlah (opsional)<input name="unit" maxlength="40" placeholder="mis. usaha, pohon, kg, anak"
      value="${item?escape(item.unit):''}"></label>
    <label>Keterangan<textarea name="description" maxlength="1000"
      placeholder="Penjelasan singkat topik ini">${item?escape(item.description):''}</textarea></label>
    <p class="error" role="alert"></p><button>${item?'Simpan perubahan':'Tambah topik'}</button></form>`);
  bindForm(dialog.querySelector('form'), async values => {
    const result = await api(item ? 'statistik/topics/'+item.id : 'statistik/topics', values);
    statView.topicId = result.id;
    dialog.close();
    notify(item ? 'Topik diperbarui.' : 'Topik ditambahkan. Sekarang isi entrinya.');
    await showPage('statistik');
  });
}
function statEntryForm(topic, item) {
  const dusunOptions = [...new Set([...(dusunList||[]), ...statData.byDusun.map(row=>row.dusun)])]
    .filter(name => name && name !== 'Belum diisi');
  openDialog((item ? 'Edit entri ' : 'Tambah entri ') + topic.name, `<form>
    <label>Nama entri<input name="name" maxlength="120" required placeholder="mis. Warung Bu Sari / Kebun Pak Darto"
      value="${item?escape(item.name):''}"></label>
    <div class="form-grid">
    <label>Dusun<input name="dusun" maxlength="80" list="statDusunList" value="${item?escape(item.dusun):''}">
      <datalist id="statDusunList">${dusunOptions.map(name=>'<option value="'+escape(name)+'">').join('')}</datalist></label>
    <label>RT<input name="rt" inputmode="numeric" maxlength="3" placeholder="001" value="${item?escape(item.rt):''}"></label>
    <label>RW<input name="rw" inputmode="numeric" maxlength="3" placeholder="001" value="${item?escape(item.rw):''}"></label>
    <label>Jumlah/nilai${topic.unit?' ('+escape(topic.unit)+')':''}<input name="value" type="number" min="0" step="any"
      value="${item?item.value:''}" placeholder="0"></label>
    <label>Lintang (opsional)<input name="lat" inputmode="decimal" placeholder="-6.200000"
      value="${item&&item.lat!==null?item.lat:''}"></label>
    <label>Bujur (opsional)<input name="lng" inputmode="decimal" placeholder="106.816666"
      value="${item&&item.lng!==null?item.lng:''}"></label>
    </div>
    <p class="sub">Koordinat untuk peta tematik: buka Google Maps, tekan lama titik lokasi, salin angka
    lintang dan bujur yang muncul. Kosongkan keduanya bila belum tahu.</p>
    <label>Keterangan<textarea name="note" maxlength="500">${item?escape(item.note):''}</textarea></label>
    <p class="error" role="alert"></p><button>${item?'Simpan perubahan':'Tambah entri'}</button></form>`);
  bindForm(dialog.querySelector('form'), async values => {
    await api(item ? 'statistik/topics/'+topic.id+'/entries/'+item.id
      : 'statistik/topics/'+topic.id+'/entries', values);
    statView.topicId = topic.id;
    dialog.close();
    notify(item ? 'Entri diperbarui.' : 'Entri ditambahkan.');
    await showPage('statistik');
  });
}
function surveyForm(item) {
  const options = surveyData?.options || {housingStatus:[],waterSource:[],toilet:[]};
  const select = (name, list, current) => '<select name="'+name+'"><option value="">—</option>'
    + list.map(value=>'<option'+(current===value?' selected':'')+'>'+escape(value)+'</option>').join('') + '</select>';
  openDialog(item ? 'Edit catatan pendataan' : 'Catatan pendataan kuesioner', `<form>
    <fieldset class="survey-block"><legend>Blok I — Identitas</legend><div class="form-grid">
      <label>Nama kepala keluarga<input name="headName" maxlength="120" required value="${item?escape(item.headName):''}"></label>
      <label>Dusun<input name="dusun" maxlength="80" value="${item?escape(item.dusun):''}"></label>
      <label>RT<input name="rt" inputmode="numeric" maxlength="3" placeholder="001" value="${item?escape(item.rt):''}"></label>
      <label>RW<input name="rw" inputmode="numeric" maxlength="3" placeholder="001" value="${item?escape(item.rw):''}"></label>
    </div></fieldset>
    <fieldset class="survey-block"><legend>Blok II — Anggota keluarga</legend><div class="form-grid">
      <label>Jumlah anggota<input name="members" type="number" min="1" max="50" required value="${item?item.members:''}"></label>
      <label>Pendidikan kepala keluarga<input name="education" maxlength="80" placeholder="mis. SMA" value="${item?escape(item.education):''}"></label>
      <label>Pekerjaan kepala keluarga<input name="job" maxlength="80" placeholder="mis. Petani" value="${item?escape(item.job):''}"></label>
    </div></fieldset>
    <fieldset class="survey-block"><legend>Blok III — Perumahan</legend><div class="form-grid">
      <label>Status rumah${select('housingStatus',options.housingStatus,item?.housingStatus)}</label>
      <label>Sumber air${select('waterSource',options.waterSource,item?.waterSource)}</label>
      <label>Jamban${select('toilet',options.toilet,item?.toilet)}</label>
    </div></fieldset>
    <fieldset class="survey-block"><legend>Blok IV — Usaha / potensi</legend>
      <label>Usaha atau potensi keluarga<input name="business" maxlength="160"
        placeholder="mis. Warung kelontong, kebun kelengkeng 20 pohon" value="${item?escape(item.business):''}"></label>
      <label>Catatan<textarea name="note" maxlength="500">${item?escape(item.note):''}</textarea></label>
    </fieldset>
    <p class="error" role="alert"></p><button>${item?'Simpan perubahan':'Simpan catatan'}</button></form>`);
  bindForm(dialog.querySelector('form'), async values => {
    await api(item ? 'statistik/surveys/'+item.id : 'statistik/surveys', values);
    dialog.close();
    notify(item ? 'Catatan pendataan diperbarui.' : 'Catatan pendataan disimpan.');
    await showPage('statistik');
  });
}
function csvCell(value) {
  const text = String(value ?? '');
  return /[",\n;]/.test(text) ? '"'+text.replaceAll('"','""')+'"' : text;
}
function downloadStatistikCsv() {
  const d = statData;
  const snap = d.snapshot;
  const snapLines = snap ? [['Statistik resmi desa'],['Sumber',snap.source],['Diperbarui',snap.updatedAt],
    ['Total penduduk',snap.total],['Laki-laki',snap.male],['Perempuan',snap.female],
    ['Keluarga (KK)',snap.families],[],
    ['Dusun','Penduduk','Keluarga (KK)'], ...snap.dusun.map(row=>[row.name,row.total,row.families]),[],
    ['Kelompok umur','Jumlah'], ...snap.ageGroups.map(row=>[row.label,row.total]),[],
    ['Pendidikan','Jumlah'], ...snap.education.map(row=>[row.label,row.total]),[],
    ['Pekerjaan','Jumlah'], ...snap.jobs.map(row=>[row.label,row.total]),[],
    ['Status kawin','Jumlah'], ...snap.marital.map(row=>[row.label,row.total]),[],
    ...snap.notes.map(note=>['Catatan',note]),[]] : [];
  const lines = [['Statistik Desa', d.village],['Dibuat', d.generatedAt],[], ...snapLines,
    ['Statistik data aplikasi'],['Ringkasan','Jumlah'],
    ['Warga terdaftar',d.totalResidents],['Laki-laki',d.gender.male],['Perempuan',d.gender.female],
    ['Penerima bantuan',d.bantuan.reduce((sum,item)=>sum+item.recipients,0)],
    ['Pengajuan surat',d.requests.total],
    ['Rumah tangga terdata kuesioner',d.survey.total],[],
    ['Dusun','Warga','Laki-laki','Perempuan','Penerima bantuan'],
    ...d.byDusun.map(row=>[row.dusun,row.total,row.male,row.female,row.bantuanRecipients]),[],
    ['Dusun','RT','RW','Warga','Laki-laki','Perempuan','Penerima bantuan'],
    ...d.byRtRw.map(row=>[row.dusun,row.rt,row.rw,row.total,row.male,row.female,row.bantuanRecipients]),[],
    ['Kelompok umur','Jumlah'], ...d.ageGroups.map(row=>[row.label,row.count]),[],
    ['Pekerjaan','Jumlah'], ...d.jobs.map(row=>[row.label,row.count]),[],
    ['Pendidikan','Jumlah'], ...d.education.map(row=>[row.label,row.count]),[],
    ['Jenis bantuan','Penerima'], ...d.bantuan.map(row=>[row.name,row.recipients]),[],
    ['Layanan surat','Total','Menunggu','Disetujui','Ditolak'],
    ...d.requests.byService.map(row=>[row.name,row.total,row.pending,row.approved,row.rejected]),[],
    ['Kuesioner: status rumah','Rumah tangga'], ...d.survey.housingStatus.map(row=>[row.label,row.count]),[],
    ['Kuesioner: sumber air','Rumah tangga'], ...d.survey.waterSource.map(row=>[row.label,row.count]),[],
    ['Kuesioner: jamban','Rumah tangga'], ...d.survey.toilet.map(row=>[row.label,row.count])];
  for (const topic of d.topics) {
    lines.push([], ['Topik: '+topic.name, 'Satuan: '+(topic.unit||'-')],
      ['Nama','Dusun','RT','RW','Jumlah','Lintang','Bujur','Keterangan'],
      ...topic.entries.map(entry=>[entry.name,entry.dusun,entry.rt,entry.rw,entry.value,
        entry.lat ?? '',entry.lng ?? '',entry.note]));
  }
  const blob = new Blob(['\uFEFF'+lines.map(row=>row.map(csvCell).join(',')).join('\r\n')],
    {type:'text/csv;charset=utf-8'});
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = 'statistik-desa.csv';
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 5000);
  notify('CSV ringkasan statistik diunduh.');
}
function importResidentsCsvForm() {
  openDialog('Impor CSV data warga', `<form>
    <p class="sub">Kolom yang dikenali: <strong>nik, nama, tanggal_lahir, jenis_kelamin, dusun, rt, rw,
    pekerjaan, pendidikan</strong>. Baris pertama adalah judul kolom. Tanggal lahir format YYYY-MM-DD,
    jenis kelamin Laki-laki/Perempuan. NIK yang sudah terdaftar dilewati, tidak ditimpa.
    Warga hasil impor belum punya akun masuk; buat kata sandinya lewat Edit warga bila perlu.</p>
    <label>Berkas CSV<input name="file" type="file" accept=".csv,text/csv" required></label>
    <div id="importReport"></div>
    <p class="error" role="alert"></p><button>Impor sekarang</button></form>`);
  bindForm(dialog.querySelector('form'), async (values, formElement) => {
    const file = formElement.elements.file.files[0];
    if (!file) throw new Error('Pilih berkas CSV terlebih dahulu.');
    if (file.size > 600000) throw new Error('Berkas CSV terlalu besar (maks sekitar 600 KB). Bagi menjadi beberapa berkas.');
    const csv = await file.text();
    const report = await api('residents/import', {csv});
    const reportBox = dialog.querySelector('#importReport');
    reportBox.innerHTML = '<div class="panel"><h3>Laporan impor</h3><p>'
      + formatNumber(report.imported)+' warga ditambahkan dari '+formatNumber(report.totalRows)+' baris data.</p>'
      + (report.duplicates.length ? '<p><strong>'+report.duplicates.length+' dilewati (NIK sudah terdaftar):</strong><br>'
        + report.duplicates.map(item=>'Baris '+item.line+': '+escape(item.name)+' ('+escape(item.nik)+')').join('<br>')+'</p>' : '')
      + (report.failed.length ? '<p><strong>'+report.failed.length+' gagal:</strong><br>'
        + report.failed.map(item=>'Baris '+item.line+': '+escape(item.reason)).join('<br>')+'</p>' : '')
      + '</div>';
    notify('Impor selesai: '+report.imported+' warga ditambahkan.');
    statData = await api('statistik');
    const box = document.querySelector('#page');
    if (box && page === 'statistik') renderStatistik(box);
  });
}

/* ===== Bantuan: jenis, penerima, info pengambilan, antrian online ===== */
const queueStatusTitles = {menunggu:'Menunggu', dipanggil:'Dipanggil', selesai:'Selesai', batal:'Batal'};
function formatPickupDate(value) {
  if (!value) return 'Belum diatur petugas';
  return new Intl.DateTimeFormat('id-ID',{weekday:'long',day:'numeric',month:'long',year:'numeric',timeZone:'UTC'})
    .format(new Date(value+'T00:00:00Z'));
}
async function pageBantuan(box) {
  bantuanData = await api('bantuan');
  recomputeNotifications();
  if (isAdmin()) {
    const result = await api('residents');
    residentsData = result.residents;
    dusunList = result.dusun;
  }
  if (bantuanView.type !== 'all' && !bantuanData.types.some(item => item.id === bantuanView.type)) {
    bantuanView.type = 'all';
  }
  box.innerHTML = `<div class="section-heading"><div><h1 class="page-title">Bantuan</h1>
    <p class="sub">${isAdmin() ? 'Kelola jenis bantuan, daftar penerima, info pengambilan, dan antrian online.'
      : 'Info bantuan Anda, tanggal pengambilan, dan nomor antrian online.'}</p></div>
    ${isAdmin() ? '<div class="actions"><button type="button" id="openMonitoring">Layar Monitoring</button></div>' : ''}</div>
    <div class="tabs" role="tablist" aria-label="Jenis bantuan" id="bantuanTabs"></div>
    <div class="toolbar"><label class="search"><input id="bantuanSearch" type="search"
      placeholder="Cari penerima / nomor antrian…" aria-label="Cari penerima bantuan"></label></div>
    <div id="bantuanBody"></div>`;
  const monitoring = box.querySelector('#openMonitoring');
  if (monitoring) monitoring.onclick = () => {
    const typeId = bantuanView.type !== 'all' ? bantuanView.type : bantuanData.types[0]?.id;
    window.open('/monitoring'+(typeId ? '?typeId='+encodeURIComponent(typeId) : ''),'_blank','noopener');
  };
  const search = box.querySelector('#bantuanSearch');
  search.value = bantuanView.q;
  search.oninput = () => { bantuanView.q = search.value; renderBantuanBody(); };
  renderBantuanBody();
}
function renderBantuanBody() {
  const tabs = document.querySelector('#bantuanTabs');
  const body = document.querySelector('#bantuanBody');
  if (!tabs || !body || !bantuanData) return;
  tabs.innerHTML = [['all','Semua Bantuan'], ...bantuanData.types.map(item => [item.id,item.name])]
    .map(([value,label]) => '<button class="tab" role="tab" data-bantuan-type="'+escape(value)+
      '" aria-selected="'+(bantuanView.type===value)+'">'+escape(label)+'</button>').join('')
    + (isAdmin() ? '<button class="tab add" id="addBantuanType">+ Bantuan</button>' : '');
  for (const tab of tabs.querySelectorAll('[data-bantuan-type]')) {
    tab.onclick = () => { bantuanView.type = tab.dataset.bantuanType; renderBantuanBody(); };
  }
  const addType = tabs.querySelector('#addBantuanType');
  if (addType) addType.onclick = () => bantuanTypeForm();
  const types = bantuanView.type === 'all'
    ? bantuanData.types
    : bantuanData.types.filter(item => item.id === bantuanView.type);
  body.innerHTML = types.length
    ? types.map(bantuanTypeSection).join('')
    : '<p class="empty panel">Belum ada jenis bantuan.</p>';
  bindBantuanActions(body);
}
function bantuanTypeSection(type) {
  const q = bantuanView.q.trim().toLowerCase();
  const summary = (bantuanData.summaries || []).find(item => item.type.id === type.id);
  const recipients = bantuanData.recipients.filter(item => item.typeId === type.id &&
    (!q || [item.resident.name,item.nik,item.resident.dusun].join(' ').toLowerCase().includes(q)));
  const queues = (summary ? summary.queues : bantuanData.queues.filter(item => item.typeId === type.id))
    .filter(item => !q || [item.resident?.name || '', item.nik, String(item.number)].join(' ').toLowerCase().includes(q));
  const myQueue = !isAdmin() ? bantuanData.queues.find(item =>
    item.typeId === type.id && item.date === type.pickupDate && item.status !== 'batal') : null;
  const recipientRows = recipients.length ? recipients.map(item => `<tr>
      <td>${item.resident.photo ? '<img class="resident-photo" src="'+item.resident.photo+'" alt="">'
        : '<span class="avatar" aria-hidden="true">'+escape(initials(item.resident.name))+'</span>'}</td>
      <td><strong>${escape(item.resident.name)}</strong></td>
      <td class="mono">${escape(item.nik)}</td>
      <td>${escape(item.resident.dusun || '—')}</td>
      <td>${escape(item.resident.rt || '—')}</td><td>${escape(item.resident.rw || '—')}</td>
      ${isAdmin() ? '<td><button class="secondary danger" data-del-recipient="'+item.id+'">Hapus</button></td>' : ''}
    </tr>`).join('')
    : '<tr><td colspan="7" class="empty">Belum ada penerima'+(q ? ' yang cocok dengan pencarian' : '')+'.</td></tr>';
  const queueRows = queues.length ? queues.map(item => `<tr>
      <td><strong class="queue-number">${item.number}</strong></td>
      <td>${escape(item.resident?.name || item.nik)}<small class="muted"> · ${escape(item.nik)}</small></td>
      <td>${escape(item.estimatedTime)} WIB</td>
      <td><span class="status queue-${item.status}">${queueStatusTitles[item.status] || item.status}</span></td>
      ${isAdmin() ? '<td><div class="actions">'
        + (item.status === 'menunggu' ? '<button class="secondary" data-queue-status="dipanggil" data-queue-id="'+item.id+'">Panggil</button>' : '')
        + (item.status === 'dipanggil' ? '<button class="secondary" data-queue-status="selesai" data-queue-id="'+item.id+'">Selesai</button>'
            + '<button class="secondary" data-queue-status="menunggu" data-queue-id="'+item.id+'">Kembalikan</button>' : '')
        + (item.status !== 'batal' && item.status !== 'selesai'
            ? '<button class="secondary danger" data-queue-status="batal" data-queue-id="'+item.id+'">Batal</button>' : '')
        + '</div></td>' : ''}
    </tr>`).join('')
    : '<tr><td colspan="5" class="empty">Belum ada antrian pada periode ini.</td></tr>';
  return `<section class="panel bantuan-section">
    <div class="section-heading"><h2>${escape(type.name)}</h2>
      ${isAdmin() ? '<div class="actions"><button class="secondary" data-monitoring-type="'+type.id+'">Layar Monitoring</button>'
        + '<button class="secondary" data-edit-type="'+type.id+'">Edit info & antrian</button>'
        + '<button class="secondary" data-add-recipient="'+type.id+'">+ Penerima</button>'
        + '<button class="secondary danger" data-del-type="'+type.id+'">Hapus bantuan</button></div>' : ''}
    </div>
    <dl class="bantuan-info">
      <dt>Tanggal pengambilan</dt><dd>${escape(formatPickupDate(type.pickupDate))}</dd>
      <dt>Persyaratan</dt><dd>${escape(type.requirements || '—')}</dd>
      <dt>Mekanisme</dt><dd>${escape(type.mechanism || '—')}</dd>
      <dt>Antrian online</dt><dd>Mulai ${escape(type.queue.startTime)} WIB · ±${type.queue.durationMinutes} menit/orang · kuota ${type.queue.quota}
        ${summary ? ' · terdaftar '+summary.counts.total+' · sisa kuota '+summary.counts.remainingQuota : ''}</dd>
      ${summary && summary.nowServing ? '<dt>Sedang dipanggil</dt><dd>Nomor '+summary.nowServing.number+'</dd>' : ''}
    </dl>
    ${!isAdmin() ? (myQueue ? `<div class="queue-card" aria-label="Kartu nomor antrian">
        <small>Nomor antrian Anda</small><strong>${myQueue.number}</strong>
        <span>${escape(type.name)} · ${escape(formatPickupDate(myQueue.date))}</span>
        <span>Perkiraan jam <b>${escape(myQueue.estimatedTime)} WIB</b> · ${escape(user.name)}</span>
        <span class="status queue-${myQueue.status}">${queueStatusTitles[myQueue.status]}</span>
        ${myQueue.status === 'menunggu' || myQueue.status === 'dipanggil'
          ? '<button type="button" class="secondary danger" data-cancel-queue="'+myQueue.id+'">Batalkan antrian</button>' : ''}
      </div>`
      : `<div class="actions"><button type="button" data-register-queue="${type.id}"
          ${!type.pickupDate || (summary && summary.counts.remainingQuota <= 0) ? 'disabled' : ''}>
          ${!type.pickupDate ? 'Tanggal pengambilan belum diatur'
            : summary && summary.counts.remainingQuota <= 0 ? 'Kuota antrian penuh'
            : 'Daftar antrian online'}</button></div>`) : ''}
    ${isAdmin() ? `<h3>Daftar penerima ${escape(type.name)}</h3>
    <div class="table-wrap"><table class="warga-table bantuan-table"><thead><tr>
      <th>Foto</th><th>Nama</th><th>NIK</th><th>Dusun</th><th>RT</th><th>RW</th><th><span class="sr-only">Aksi</span></th>
      </tr></thead><tbody>${recipientRows}</tbody></table></div>
    <h3>Antrian ${escape(type.name)}${type.pickupDate ? ' · '+escape(formatPickupDate(type.pickupDate)) : ''}</h3>
    <div class="table-wrap"><table class="warga-table bantuan-table"><thead><tr>
      <th>Nomor</th><th>Warga</th><th>Perkiraan jam</th><th>Status</th><th>Aksi</th>
      </tr></thead><tbody>${queueRows}</tbody></table></div>` : ''}
  </section>`;
}
function bindBantuanActions(body) {
  const reload = async message => { notify(message); await showPage('bantuan'); };
  for (const button of body.querySelectorAll('[data-monitoring-type]')) {
    button.onclick = () => window.open('/monitoring?typeId='+encodeURIComponent(button.dataset.monitoringType),'_blank','noopener');
  }
  for (const button of body.querySelectorAll('[data-edit-type]')) {
    button.onclick = () => bantuanTypeForm(bantuanData.types.find(item => item.id === button.dataset.editType));
  }
  for (const button of body.querySelectorAll('[data-del-type]')) {
    button.onclick = async () => {
      if (!confirm('Hapus jenis bantuan ini beserta penerima dan antriannya?')) return;
      try { await api('bantuan/types/'+button.dataset.delType+'/delete',{}); bantuanView.type='all'; await reload('Jenis bantuan dihapus.'); }
      catch (error) { notify(error.message); }
    };
  }
  for (const button of body.querySelectorAll('[data-add-recipient]')) {
    button.onclick = () => bantuanRecipientForm(bantuanData.types.find(item => item.id === button.dataset.addRecipient));
  }
  for (const button of body.querySelectorAll('[data-del-recipient]')) {
    button.onclick = async () => {
      if (!confirm('Hapus warga ini dari daftar penerima? Antrian aktifnya ikut dibatalkan.')) return;
      try { await api('bantuan/recipients/'+button.dataset.delRecipient+'/delete',{}); await reload('Penerima dihapus.'); }
      catch (error) { notify(error.message); }
    };
  }
  for (const button of body.querySelectorAll('[data-register-queue]')) {
    button.onclick = async () => {
      button.disabled = true;
      try {
        const item = await api('bantuan/queue',{typeId:button.dataset.registerQueue});
        await reload('Anda terdaftar antrian nomor '+item.number+', perkiraan '+item.estimatedTime+' WIB.');
      } catch (error) { notify(error.message); button.disabled = false; }
    };
  }
  for (const button of body.querySelectorAll('[data-cancel-queue]')) {
    button.onclick = async () => {
      if (!confirm('Batalkan nomor antrian Anda? Nomor lain tidak berubah; daftar lagi mendapat nomor baru.')) return;
      try { await api('bantuan/queue/'+button.dataset.cancelQueue+'/cancel',{}); await reload('Antrian dibatalkan.'); }
      catch (error) { notify(error.message); }
    };
  }
  for (const button of body.querySelectorAll('[data-queue-status]')) {
    button.onclick = async () => {
      try {
        await api('bantuan/queue/'+button.dataset.queueId+'/status',{status:button.dataset.queueStatus});
        await reload('Status antrian diperbarui.');
      } catch (error) { notify(error.message); }
    };
  }
}
function bantuanTypeForm(item) {
  openDialog(item ? 'Edit bantuan '+item.name : 'Jenis bantuan baru', `<form>
    <label>Nama bantuan<input name="name" maxlength="80" required value="${item?escape(item.name):''}" placeholder="mis. PKH, BLT Dana Desa, Beras"></label>
    <label>Tanggal pengambilan<input name="pickupDate" type="date" value="${item?escape(item.pickupDate):''}"></label>
    <label>Persyaratan<textarea name="requirements" maxlength="3000" placeholder="mis. Bawa KTP, KK, dan kartu penerima">${item?escape(item.requirements):''}</textarea></label>
    <label>Mekanisme<textarea name="mechanism" maxlength="3000" placeholder="mis. Datang sesuai nomor antrian, verifikasi di loket 1, lalu pengambilan di aula">${item?escape(item.mechanism):''}</textarea></label>
    <fieldset class="number-service"><legend>Pengaturan antrian online</legend>
      <div class="form-grid">
      <label>Jam mulai layanan<input name="startTime" type="time" required value="${item?escape(item.queue.startTime):'08:00'}"></label>
      <label>Durasi per orang (menit)<input name="durationMinutes" type="number" min="1" max="120" required value="${item?item.queue.durationMinutes:5}"></label>
      <label>Kuota antrian<input name="quota" type="number" min="1" max="10000" required value="${item?item.queue.quota:100}"></label>
      </div><small>Perkiraan jam warga = jam mulai + (nomor − 1) × durasi.</small></fieldset>
    <p class="error" role="alert"></p><button>${item ? 'Simpan bantuan' : 'Tambah bantuan'}</button></form>`);
  bindForm(dialog.querySelector('form'), async values => {
    const payload = {name:values.name, pickupDate:values.pickupDate,
      requirements:values.requirements, mechanism:values.mechanism,
      queue:{startTime:values.startTime, durationMinutes:Number(values.durationMinutes), quota:Number(values.quota)}};
    const saved = await api(item ? 'bantuan/types/'+item.id : 'bantuan/types', payload);
    bantuanView.type = saved.id;
    dialog.close();
    notify(item ? 'Bantuan diperbarui.' : 'Jenis bantuan ditambahkan.');
    await showPage('bantuan');
  });
}
function bantuanRecipientForm(type) {
  const existing = new Set(bantuanData.recipients.filter(item => item.typeId === type.id).map(item => item.nik));
  const candidates = residentsData.filter(item => !existing.has(item.nik));
  openDialog('Tambah penerima '+type.name, `<form>
    <label>Cari warga<input name="q" type="search" placeholder="Ketik nama / NIK untuk menyaring"></label>
    <label>Warga penerima<select name="nik" required size="8">
      ${candidates.map(item => '<option value="'+item.nik+'">'+escape(item.name)+' · '+item.nik+
        (item.dusun ? ' · '+escape(item.dusun) : '')+'</option>').join('')}
    </select></label>
    ${candidates.length ? '' : '<p class="sub">Semua warga di Data Warga sudah jadi penerima, atau Data Warga masih kosong.</p>'}
    <p class="error" role="alert"></p><button ${candidates.length ? '' : 'disabled'}>Tambah penerima</button></form>`);
  const form = dialog.querySelector('form');
  form.elements.q.oninput = () => {
    const q = form.elements.q.value.trim().toLowerCase();
    for (const option of form.elements.nik.options) {
      option.hidden = Boolean(q) && !option.textContent.toLowerCase().includes(q);
    }
  };
  bindForm(form, async values => {
    await api('bantuan/recipients',{typeId:type.id, nik:values.nik});
    dialog.close();
    notify('Penerima ditambahkan.');
    await showPage('bantuan');
  });
}

async function pageKearifan(box) {
  cultureItems = await api('culture');
  recomputeNotifications();
  box.innerHTML = `<div class="section-heading"><div><h1 class="page-title">Kearifan Lokal Desa</h1>
    <p class="sub">Budaya, tradisi, dan potensi ${escape(profile.name)}.</p></div>
    ${isAdmin() ? '<button id="newCulture">+ Tambah konten</button>' : ''}</div>
    ${cultureItems.length ? '<div class="content-grid">'+cultureItems.map(item => `<article class="content-card">
      ${item.image ? '<button type="button" class="content-image" data-zoom-image aria-label="Perbesar gambar"><img src="'+item.image+'" alt=""></button>' : ''}
      <div class="content-body">${item.tag ? '<span class="badge">'+escape(item.tag)+'</span>' : ''}
      <h3>${escape(item.title)}</h3><p>${escape(item.body)}</p>
      ${isAdmin() ? '<div class="actions"><button class="secondary" data-edit-culture="'+item.id+'">Edit</button><button class="secondary danger" data-del-culture="'+item.id+'">Hapus</button></div>' : ''}
      </div></article>`).join('')+'</div>'
    : '<p class="empty panel">Belum ada konten kearifan lokal.</p>'}`;
  if (isAdmin()) {
    box.querySelector('#newCulture').onclick = () => cultureForm();
    for (const button of box.querySelectorAll('[data-edit-culture]')) {
      button.onclick = () => cultureForm(cultureItems.find(item => item.id === button.dataset.editCulture));
    }
    for (const button of box.querySelectorAll('[data-del-culture]')) {
      button.onclick = async () => {
        if (!confirm('Hapus konten ini?')) return;
        try { await api('culture/'+button.dataset.delCulture+'/delete',{}); notify('Konten dihapus.'); await showPage('kearifan'); }
        catch (error) { notify(error.message); }
      };
    }
  }
}
function cultureForm(item) {
  openDialog(item ? 'Edit kearifan lokal' : 'Kearifan lokal baru', `<form>
    <label>Judul<input name="title" maxlength="160" required value="${item?escape(item.title):''}" placeholder="mis. Tradisi Bersih Desa"></label>
    <label>Kategori / label<input name="tag" maxlength="60" value="${item?escape(item.tag):''}" placeholder="mis. Tradisi, Kuliner, Wisata, Kerajinan"></label>
    <label>Tulisan<textarea name="body" maxlength="5000" required>${item?escape(item.body):''}</textarea></label>
    <label>Gambar (opsional)<input name="image" type="file" accept="image/*"><small>Dikecilkan otomatis.</small></label>
    ${item && item.image ? '<img class="form-preview" src="'+item.image+'" alt=""><label class="check"><input type="checkbox" name="removeImage"> Hapus gambar</label>' : ''}
    <p class="error" role="alert"></p><button>${item ? 'Simpan perubahan' : 'Terbitkan'}</button></form>`);
  const form = dialog.querySelector('form');
  bindForm(form, async (values, formElement) => {
    const image = await compressImage(formElement.elements.image.files[0], 800, 0.82);
    const payload = {title:values.title, tag:values.tag, body:values.body};
    if (image) payload.image = image;
    else if (values.removeImage === 'on') payload.image = '';
    await api(item ? 'culture/'+item.id : 'culture', payload);
    dialog.close();
    notify(item ? 'Konten diperbarui.' : 'Konten diterbitkan.');
    await showPage('kearifan');
  });
}

function numberExample(format, code) {
  const roman = ['I','II','III','IV','V','VI','VII','VIII','IX','X','XI','XII'];
  const now = new Date();
  return String(format || '')
    .replaceAll('{urut}','001').replaceAll('{kode}',code || 'SKD')
    .replaceAll('{bulanRomawi}',roman[now.getMonth()])
    .replaceAll('{bulan}',String(now.getMonth()+1).padStart(2,'0'))
    .replaceAll('{tahun}',String(now.getFullYear()));
}
function pagePengaturan(box) {
  box.innerHTML = `<h1 class="page-title">Pengaturan</h1>
    ${!isAdmin() ? `<section class="panel"><div class="dashboard-name" style="margin:0">
      ${ownResident && ownResident.photo
        ? '<img class="dashboard-photo" src="'+ownResident.photo+'" alt="Foto '+escape(user.name)+'">'
        : '<span class="dashboard-photo avatar" aria-hidden="true">'+escape(initials(user.name))+'</span>'}
      <div><strong style="font-size:1.15rem">${escape(user.name)}</strong>
      <div class="sub" style="margin:0">Warga${ownResident && ownResident.dusun ? ' · '+escape(ownResident.dusun) : ''}</div></div>
      </div></section>` : ''}
    ${!isAdmin() && ownResident ? `<section class="panel"><h2>Data saya</h2><dl>
      <dt>Nama</dt><dd>${escape(ownResident.name)}</dd>
      <dt>NIK</dt><dd>${escape(ownResident.nik)}</dd>
      ${ownResident.birthPlace || ownResident.birthDate ? '<dt>TTL</dt><dd>'+escape([ownResident.birthPlace,formatBirth(ownResident.birthDate)].filter(Boolean).join(', '))+'</dd>' : ''}
      <dt>Alamat</dt><dd>${escape(ownResident.address)}</dd></dl>
      <p class="sub">Data kependudukan hanya dapat diubah petugas desa.</p></section>` : ''}
    <section class="panel"><h2>Ganti kata sandi</h2>
      <form id="passwordForm">
        <label>Kata sandi saat ini<input name="currentPassword" type="password" autocomplete="current-password" required></label>
        <label>Kata sandi baru<input name="newPassword" type="password" autocomplete="new-password" minlength="8" maxlength="128" required><small>Minimal 8 karakter.</small></label>
        <label>Ulangi kata sandi baru<input name="repeatPassword" type="password" autocomplete="new-password" minlength="8" maxlength="128" required></label>
        <p class="error" role="alert"></p><button>Ganti kata sandi</button></form></section>
    ${deviceNotifBridge() ? `<section class="panel"><h2>Notifikasi perangkat</h2>
      <p class="sub">Pengumuman, status pengajuan, dan panggilan antrian tampil di notifikasi HP, walau aplikasi sedang tertutup. Selama aktif ada notifikasi kecil "Layanan Desa aktif" dan aplikasi memeriksa kabar baru tiap sekitar 30 detik.</p>
      <label style="display:flex;gap:.6rem;align-items:center"><input type="checkbox" id="deviceNotifToggle" style="width:auto"> Tampilkan notifikasi di perangkat ini</label>
      <p class="sub" id="deviceNotifStatus"></p></section>` : ''}
    <section class="panel"><h2>Akun</h2>
      <p class="sub">Keluar dari aplikasi di perangkat ini.</p>
      <button type="button" class="secondary" id="settingsLogout">Keluar</button></section>
    ${isAdmin() ? `<section class="panel"><h2>Format nomor surat per layanan</h2>
      <p class="sub">Setiap jenis layanan punya format dan kode sendiri. Penanda: {urut} nomor urut, {kode} kode layanan, {bulanRomawi}, {bulan}, {tahun}. Nomor urut berjalan global per tahun untuk semua layanan.</p>
      <form id="settingsForm">
        ${(services || []).map(service => {
          const entry = (settings && settings.numberFormats && settings.numberFormats[service.id]) ||
            {format:(settings && settings.numberFormat) || '{urut}/{kode}/{bulanRomawi}/{tahun}', code:service.code};
          return `<fieldset class="number-service"><legend>${escape(service.name)}</legend>
            <div class="form-grid">
            <label>Format nomor<input name="format_${service.id}" maxlength="80" required value="${escape(entry.format)}"></label>
            <label>Kode layanan {kode}<input name="code_${service.id}" maxlength="20" required value="${escape(entry.code)}"></label>
            </div>
            <p class="sub">Contoh hasil: <strong data-number-example="${service.id}">${escape(numberExample(entry.format, entry.code))}</strong></p>
          </fieldset>`;
        }).join('')}
        <p class="error" role="alert"></p><button>Simpan format nomor surat</button></form></section>` : ''}`;
  const deviceToggle = box.querySelector('#deviceNotifToggle');
  if (deviceToggle) {
    const bridge = deviceNotifBridge();
    const statusEl = box.querySelector('#deviceNotifStatus');
    const renderDeviceStatus = () => {
      let enabled = false, permission = true;
      try { enabled = bridge.getDeviceNotificationsEnabled() === true; } catch {}
      try { permission = bridge.hasNotificationPermission() === true; } catch {}
      deviceToggle.checked = enabled;
      statusEl.textContent = !enabled ? 'Notifikasi perangkat mati.'
        : permission ? 'Notifikasi perangkat aktif.'
        : 'Aktif, tetapi izin notifikasi belum diberikan. Izinkan saat diminta, atau lewat Pengaturan HP > Aplikasi > Layanan Desa > Notifikasi.';
    };
    renderDeviceStatus();
    deviceToggle.onchange = () => {
      try { bridge.setDeviceNotificationsEnabled(deviceToggle.checked); } catch {}
      setTimeout(renderDeviceStatus, 600);
      notify(deviceToggle.checked ? 'Notifikasi perangkat diaktifkan.' : 'Notifikasi perangkat dimatikan.');
    };
  }
  box.querySelector('#settingsLogout').onclick = async () => {
    try { await api('logout',{}); try { window.LayananDesaApp?.onLoggedOut?.(); } catch {} login(); } catch (error) { notify(error.message); }
  };
  bindForm(box.querySelector('#passwordForm'), async values => {
    if (values.newPassword !== values.repeatPassword) throw new Error('Kata sandi baru dan ulangannya tidak sama.');
    await api('password', {currentPassword:values.currentPassword, newPassword:values.newPassword});
    box.querySelector('#passwordForm').reset();
    notify('Kata sandi berhasil diganti.');
  });
  if (isAdmin()) {
    const form = box.querySelector('#settingsForm');
    for (const service of services || []) {
      const updateExample = () => {
        box.querySelector('[data-number-example="'+service.id+'"]').textContent =
          numberExample(form.elements['format_'+service.id].value, form.elements['code_'+service.id].value);
      };
      form.elements['format_'+service.id].oninput = updateExample;
      form.elements['code_'+service.id].oninput = updateExample;
    }
    bindForm(form, async values => {
      const numberFormats = {};
      for (const service of services || []) {
        numberFormats[service.id] = {
          format: values['format_'+service.id],
          code: values['code_'+service.id]
        };
      }
      settings = await api('settings', {numberFormats});
      notify('Format nomor surat per layanan disimpan.');
    });
  }
}

async function refresh() {
  const currentUser = user;
  try {
    const items = await api('requests');
    if (currentUser !== user) return;
    if (isAdmin() && known) for (const item of items) {
      if (!known.has(item.id) && item.status === 'pending' && item.source !== 'Loket') notify(item.resident.name+' mengajukan '+serviceFor(item.service).name,item);
    }
    known = new Set(items.map(item => item.id));
    allItems = items;
    recomputeNotifications();
    renderRows();
  } catch (error) {
    if (currentUser !== user) return;
    if (error.status === 401) login();
    else if (!document.querySelector('.connection')) {
      const message = document.createElement('p');
      message.className = 'connection';
      message.textContent = 'Koneksi ke server terputus. Mencoba menyambung kembali…';
      document.querySelector('#page')?.prepend(message);
    }
    return;
  }
  document.querySelector('.connection')?.remove();
}
function renderRows() {
  if (!user) return;
  const stats = document.querySelector('#stats');
  if (stats) {
    const count = status => allItems.filter(item => item.status===status).length;
    const cards = [['total',allItems.length,isAdmin()?'Total pengajuan':'Pengajuan saya'],['pending',count('pending'),'Menunggu verifikasi'],['approved',count('approved'),'Disetujui'],['rejected',count('rejected'),'Ditolak']];
    const html = cards.map(([kind,value,label])=>'<div class="stat"><b>'+value+'</b><span><i class="dot '+kind+'"></i>'+label+'</span></div>').join('');
    if (stats.dataset.html !== html) { stats.innerHTML = html; stats.dataset.html = html; }
  }
  const box = document.querySelector('#requests');
  if (!box) return;
  const items = allItems.filter(item => (filter==='all' || item.status===filter) &&
    (!query || [item.resident.name,serviceFor(item.service).name,item.purpose,item.business].join(' ').toLowerCase().includes(query)));
  const count = document.querySelector('#count');
  if (count) count.textContent = items.length+' dari '+allItems.length+' pengajuan';
  const emptyIcon = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M22 12h-6l-2 3h-4l-2-3H2"/><path d="M5.5 5.1 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.5-6.9A2 2 0 0 0 16.7 4H7.3a2 2 0 0 0-1.8 1.1z"/></svg>';
  const rows = items.length ? items.map(item => `<div class="row"><div class="who"><span class="avatar" aria-hidden="true">${escape(initials(item.resident.name))}</span><div><strong>${escape(serviceFor(item.service).name)}</strong><small>${isAdmin() ? escape(item.resident.name)+' · '+escape(item.source)+' · ' : ''}${escape(item.purpose)} · ${formatDateTime(item.created)}</small></div></div>
  <span class="status ${item.status}">${titles[item.status]}</span><button class="secondary" data-id="${item.id}">Lihat</button></div>`).join('')
  : '<p class="empty">'+emptyIcon+(allItems.length ? 'Tidak ada pengajuan yang cocok dengan saringan ini.' : 'Belum ada pengajuan. Pengajuan pertama akan muncul di sini.')+'</p>';
  if (box.dataset.rows !== rows) {
    box.innerHTML = rows;
    box.dataset.rows = rows;
    for (const button of box.querySelectorAll('[data-id]')) button.onclick = () => openRequest(button.dataset.id);
  }
}
function counter() {
  openDialog('Pengajuan loket',`<form><p>Masukkan NIK warga yang datang ke loket (dapat memakai pemindai yang mengisi kolom ini).</p>
  <label>NIK warga<input name="nik" inputmode="numeric" pattern="[0-9]{16}" maxlength="16" required></label>
  <p class="error" role="alert"></p><button>Cari warga</button></form>`);
  bindForm(dialog.querySelector('form'),async values => submission(await api('lookup',values)));
}
function submission(resident, initial) {
  const key = requestKey();
  openDialog(initial ? serviceFor(initial).name : 'Pilih layanan loket',`<form>
  ${resident ? '<p><strong>'+escape(resident.name)+'</strong><br>'+escape(resident.address)+'</p>' : ''}
  ${initial ? '' : '<label>Layanan<select name="service" required>'+services.map(item => '<option value="'+item.id+'">'+escape(item.name)+'</option>').join('')+'</select></label>'}
  <label>Keperluan<select name="purpose" required></select></label>
  <label id="business" hidden>Nama usaha<input name="business" maxlength="160"></label>
  <label>Catatan tambahan (opsional)<textarea name="note" maxlength="500"></textarea></label>
  <p class="error" role="alert"></p><button>Ajukan surat</button></form>`);
  const form = dialog.querySelector('form');
  function update() {
    const service = serviceFor(initial || form.elements.service.value);
    form.elements.purpose.innerHTML = '<option value="">Pilih keperluan</option>'+service.purposes.map(purpose => '<option>'+escape(purpose)+'</option>').join('');
    const needsBusiness = service.id === 'usaha';
    form.querySelector('#business').hidden = !needsBusiness;
    form.elements.business.required = needsBusiness;
    form.elements.business.disabled = !needsBusiness;
  }
  if (!initial) form.elements.service.onchange = update;
  update();
  bindForm(form,async values => {
    await api('requests',{...values,service:initial || values.service,nik:resident?.nik,key});
    dialog.close();
    notify('Pengajuan berhasil dikirim.');
    await refresh();
  });
}
async function openRequest(id) {
  try {
    const item = (await api('requests')).find(request => request.id === id);
    if (!item) return notify('Pengajuan tidak ditemukan.');
    const service = serviceFor(item.service);
    const entries = [['Status',titles[item.status]],['Nama',item.resident.name],['NIK',item.resident.nik],['Alamat',item.resident.address],['Keperluan',item.purpose],['Nama usaha',item.business],['Catatan',item.note],['Masuk melalui',item.source],['Nomor surat',item.number],['Alasan penolakan',item.reason]];
    const steps = [['Diajukan','done'],['Verifikasi petugas',item.status==='pending'?'now':'done'],[item.status==='rejected'?'Ditolak':'Surat terbit',item.status==='approved'?'done':item.status==='rejected'?'bad':'']];
    openDialog(service.name,`<div class="timeline">${steps.map(([label,state])=>'<div class="step '+state+'">'+label+'</div>').join('')}</div><dl>${entries.filter(([,value]) => value).map(([label,value]) => '<dt>'+escape(label)+'</dt><dd>'+escape(value)+'</dd>').join('')}</dl>
    ${isAdmin() && item.status === 'pending' ? `<form><label>Hasil verifikasi<select name="status"><option value="approved">Setujui</option><option value="rejected">Tolak</option></select></label>
    <label id="reason" hidden>Alasan penolakan<textarea name="reason" maxlength="500"></textarea></label><p class="error" role="alert"></p><button>Simpan verifikasi</button></form>` : ''}
    ${isAdmin() && item.status === 'approved' ? '<button id="preview">Pratinjau surat</button>' : ''}`);
    const form = dialog.querySelector('form');
    if (form) {
      form.elements.status.onchange = () => {
        const rejected = form.elements.status.value === 'rejected';
        form.querySelector('#reason').hidden = !rejected;
        form.elements.reason.required = rejected;
      };
      bindForm(form,async values => {
        await api('requests/'+item.id+'/review',values);
        await refresh();
        await openRequest(item.id);
      });
    }
    const preview = dialog.querySelector('#preview');
    if (preview) preview.onclick = () => previewLetter(item,service);
  } catch (error) { notify(error.message); }
}
function previewLetter(item,service) {
  const details = [['Nama lengkap',item.resident.name],['NIK',item.resident.nik],['Alamat',item.resident.address],['Nama usaha',item.business],['Keperluan',item.purpose]].filter(([,value]) => value);
  const paragraph = {
    domisili:'Berdasarkan data administrasi desa, warga dengan identitas tersebut berdomisili di alamat yang tercantum di atas.',
    usaha:'Berdasarkan verifikasi petugas desa, warga dengan identitas tersebut menjalankan usaha sebagaimana tercantum di atas.',
    pengantar:'Pemerintah desa memberikan surat pengantar kepada warga tersebut untuk keperluan yang tercantum di atas.'
  };
  const markup = `<article class="sheet">${kopMarkup()}
  <h2>${escape(service.name.toUpperCase())}</h2><p class="number">Nomor ${escape(item.number)}</p>
  <p>Pemerintah ${escape(profile.name)} menerangkan bahwa:</p><dl>${details.map(([label,value]) => '<dt>'+escape(label)+'</dt><dd>'+escape(value)+'</dd>').join('')}</dl>
  <p>${paragraph[service.id]}</p><p>Demikian surat ini dibuat untuk dipergunakan sesuai keperluannya.</p>
  <div class="signature">${escape(profile.name)}, ${formatDate(item.reviewed)}<br>Kepala ${escape(profile.name)}<div class="signature-space"></div>(${escape(profile.headName || 'Nama Kepala Desa')})</div></article>`;
  letter.innerHTML = markup;
  openDialog('Pratinjau surat','<div class="actions"><button id="print">Cetak / Simpan PDF</button><button class="secondary" id="back">Kembali</button></div>'+markup);
  dialog.querySelector('#print').onclick = () => window.print();
  dialog.querySelector('#back').onclick = () => openRequest(item.id);
}
if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});
let installPrompt;
window.addEventListener('beforeinstallprompt', event => {
  event.preventDefault();
  // Notif pasang aplikasi hanya untuk HP/tablet sentuh, bukan PC/laptop.
  const isTouchDevice = window.matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
  const isSmallScreen = window.matchMedia('(max-width: 960px)').matches;
  if (!isTouchDevice || !isSmallScreen) return;
  installPrompt = event;
  const bar = document.createElement('div');
  bar.className = 'toast';
  bar.innerHTML = '<span>Pasang aplikasi Layanan Desa di HP?</span>';
  const yes = document.createElement('button');
  yes.textContent = 'Pasang';
  yes.onclick = async () => { bar.remove(); installPrompt.prompt(); await installPrompt.userChoice; installPrompt = undefined; };
  const no = document.createElement('button');
  no.textContent = 'Nanti';
  no.onclick = () => bar.remove();
  bar.append(yes,no);
  alerts.append(bar);
});
document.addEventListener('click', () => closeNotifPanel());
document.addEventListener('keydown', event => { if (event.key === 'Escape') closeNotifPanel(); });
document.addEventListener('click', event => {
  const zoom = event.target.closest('[data-zoom-image]');
  if (zoom) {
    const src = zoom.querySelector('img')?.src;
    if (src) openDialog('Gambar', '<img class="zoom-image" src="'+src+'" alt="">');
    return;
  }
  if (event.target.closest('#headerSettings')) {
    event.preventDefault();
    closeNotifPanel();
    showPage('pengaturan').catch(error => notify(error.message));
  }
});
startApp().catch(error => {
  login();
  if (error.status !== 401) notify('Server belum dapat dijangkau.');
});

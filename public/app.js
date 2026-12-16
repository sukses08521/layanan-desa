const app = document.querySelector('#app');
const identity = document.querySelector('#identity');
const dialog = document.querySelector('#dialog');
const alerts = document.querySelector('#alerts');
const letter = document.querySelector('#letter');
const dateFormat = new Intl.DateTimeFormat('id-ID',{dateStyle:'long',timeZone:'Asia/Jakarta'});
let user, services, timer, known, allItems=[], filter='all', query='';
const icons={
 domisili:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z"/></svg>',
 usaha:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 9l1.7-5h14.6L21 9M3 9v11a1 1 0 0 0 1 1h16a1 1 0 0 0 1-1V9M3 9h18M9 21v-6h6v6"/></svg>',
 pengantar:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 3h7v7M21 3l-9 9M19 14v6a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1h6"/></svg>'};
const initials=name=>name.split(/\s+/).slice(0,2).map(w=>w[0]).join('').toUpperCase();
const relative=value=>{const mins=Math.round((Date.now()-new Date(value))/60000);if(mins<1)return'baru saja';if(mins<60)return mins+' menit lalu';const h=Math.round(mins/60);if(h<24)return h+' jam lalu';const d=Math.round(h/24);return d<30?d+' hari lalu':formatDate(value)};
const greeting=()=>{const h=Number(new Intl.DateTimeFormat('id-ID',{hour:'numeric',hour12:false,timeZone:'Asia/Jakarta'}).format(new Date()));return h<11?'Selamat pagi':h<15?'Selamat siang':h<19?'Selamat sore':'Selamat malam'};
const titles = {pending:'Menunggu verifikasi',approved:'Disetujui',rejected:'Ditolak'};
const escape = value => String(value ?? '').replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const formatDate = value => dateFormat.format(new Date(value));
const serviceFor = id => services.find(service => service.id === id);
const formData = form => Object.fromEntries(new FormData(form));
const requestKey = () => Array.from(crypto.getRandomValues(new Uint8Array(16)),byte => byte.toString(16).padStart(2,'0')).join('');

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
    error.textContent = '';
    if (button) button.disabled = true;
    try { await handler(formData(form),event); }
    catch (failure) { error.textContent = failure.message; }
    finally { if (button) button.disabled = false; }
  };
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
  clearInterval(timer);
  user = undefined;
  identity.textContent = '';
  alerts.replaceChildren();
  if (dialog.open) dialog.close();
  app.innerHTML = `<div class="login-grid"><section class="hero"><p class="eyebrow">Portal pelayanan desa</p><h1>Urus surat desa, cukup dari HP</h1><p>Tidak perlu antre di balai desa. Ajukan surat, pantau verifikasi, dan terima hasilnya.</p>
  <ul class="feature-list"><li><span class="tick">✓</span> Pengajuan domisili, usaha, dan pengantar</li><li><span class="tick">✓</span> Status verifikasi terpantau langsung</li><li><span class="tick">✓</span> Petugas menerima pemberitahuan pengajuan baru</li></ul></section>
  <section class="panel login-card"><h2>Masuk</h2><p class="sub">Gunakan NIK dan kata sandi yang terdaftar.</p><form id="login"><label>NIK / akun petugas<input name="nik" autocomplete="username" placeholder="16 digit NIK" required></label>
  <label>Kata sandi<span class="password-wrap"><input name="password" type="password" autocomplete="current-password" required><button type="button" id="showPassword" aria-label="Tampilkan kata sandi">Lihat</button></span></label><p class="error" role="alert"></p><button>Masuk</button></form>
  <div class="demo"><strong>Akun uji coba</strong><div class="actions"><button class="secondary" data-demo="warga">Isi akun warga</button><button class="secondary" data-demo="admin">Isi akun petugas</button></div></div></section></div>`;
  const form = document.querySelector('#login');
  document.querySelector('#showPassword').onclick = event => { const input=form.elements.password; const show=input.type==='password'; input.type=show?'text':'password'; event.target.textContent=show?'Sembunyi':'Lihat'; };
  for (const button of app.querySelectorAll('[data-demo]')) button.onclick = () => {
    const admin = button.dataset.demo === 'admin';
    form.elements.nik.value = admin ? 'admin' : '0000000000000001';
    form.elements.password.value = admin ? 'PetugasDemo2026' : 'WargaDemo2026';
  };
  bindForm(form,async values => { await api('login',values); await dashboard(); });
}
async function dashboard() {
  const session = await api('session');
  user = session.user;
  services = session.services;
  known = null;
  const admin = user.role === 'admin';
  identity.innerHTML = '<span class="avatar" aria-hidden="true">'+escape(initials(user.name))+'</span><span class="identity-text">'+escape(user.name)+'<small>'+(user.role==='admin'?'Petugas desa':'Warga')+'</small></span> <button class="secondary" id="logout">Keluar</button>';
  document.querySelector('#logout').onclick = async () => {
    try { await api('logout',{}); login(); } catch (error) { notify(error.message); }
  };
  const stats = `<section class="stats" id="stats" aria-label="Ringkasan pengajuan"></section>`;
  const toolbar = `<div class="toolbar"><label class="search"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/></svg><input id="search" type="search" placeholder="Cari nama, layanan, atau keperluan…" aria-label="Cari pengajuan"></label>
    <div class="chips" role="group" aria-label="Saring status">${[['all','Semua'],['pending','Menunggu'],['approved','Disetujui'],['rejected','Ditolak']].map(([value,label])=>'<button class="chip" data-filter="'+value+'" aria-pressed="'+(filter===value)+'">'+label+'</button>').join('')}</div></div>`;
  app.innerHTML = admin ? `<section class="hero compact"><p class="eyebrow">Web petugas</p><h1>${greeting()}, ${escape(user.name)}</h1><p>Verifikasi pengajuan warga dan cetak surat yang disetujui.</p>
    <div class="actions"><button id="counter">Pengajuan loket</button><button id="register" class="secondary">Daftarkan warga</button></div></section>${stats}
    <section class="history"><div class="section-heading"><h2>Antrean pengajuan</h2><span class="count" id="count"></span></div>${toolbar}<div id="requests" class="panel queue"></div></section>` :
    `<section class="hero compact"><p class="eyebrow">Portal warga</p><h1>${greeting()}, ${escape(user.name)}</h1><p>Pilih surat yang ingin Anda ajukan, lalu pantau hasil verifikasinya di sini.</p></section>${stats}
    <section><h2>Layanan tersedia</h2><div class="services">${services.map(service => `<button class="service" data-service="${service.id}"><span class="service-icon" aria-hidden="true">${icons[service.id]||''}</span><strong>${service.name}</strong><small>${service.description}</small><span class="arrow" aria-hidden="true">→</span></button>`).join('')}</div></section>
    <section class="history"><div class="section-heading"><h2>Pengajuan saya</h2><span class="count" id="count"></span></div>${toolbar}<div id="requests" class="panel queue"></div></section>`;
  if (admin) {
    document.querySelector('#counter').onclick = counter;
    document.querySelector('#register').onclick = register;
  } else {
    for (const button of app.querySelectorAll('[data-service]')) button.onclick = () => submission(null,button.dataset.service);
  }
  const search = document.querySelector('#search');
  search.value = query;
  search.oninput = () => { query = search.value.trim().toLowerCase(); renderRows(); };
  for (const chip of app.querySelectorAll('[data-filter]')) chip.onclick = () => {
    filter = chip.dataset.filter;
    for (const other of app.querySelectorAll('[data-filter]')) other.setAttribute('aria-pressed', String(other===chip));
    renderRows();
  };
  await refresh();
  clearInterval(timer);
  timer = setInterval(refresh,2500);
}
async function refresh() {
  const currentUser = user;
  try {
    const items = await api('requests');
    if (currentUser !== user) return;
    const box = document.querySelector('#requests');
    if (!box) return;
    const admin = user.role === 'admin';
    const count = document.querySelector('#count');
    if (count) count.textContent = items.filter(item => item.status === 'pending').length+' menunggu';
    if (admin && known) for (const item of items) {
      if (!known.has(item.id) && item.status === 'pending' && item.source !== 'Loket') notify(item.resident.name+' mengajukan '+serviceFor(item.service).name,item);
    }
    known = new Set(items.map(item => item.id));
    allItems = items;
    renderRows();
  } catch (error) {
    if (currentUser !== user) return;
    if (error.status === 401) login();
    else if (!document.querySelector('.connection')) {
      const message = document.createElement('p');
      message.className = 'connection';
      message.textContent = 'Koneksi ke server terputus. Mencoba menyambung kembali…';
      app.prepend(message);
    }
    return;
  }
  document.querySelector('.connection')?.remove();
}

function renderRows() {
  const box = document.querySelector('#requests');
  if (!box || !user) return;
  const admin = user.role === 'admin';
  const stats = document.querySelector('#stats');
  if (stats) {
    const count = status => allItems.filter(item => item.status===status).length;
    const cards = [['total',allItems.length,admin?'Total pengajuan':'Pengajuan saya'],['pending',count('pending'),'Menunggu verifikasi'],['approved',count('approved'),'Disetujui'],['rejected',count('rejected'),'Ditolak']];
    const html = cards.map(([kind,value,label])=>'<div class="stat"><b>'+value+'</b><span><i class="dot '+kind+'"></i>'+label+'</span></div>').join('');
    if (stats.dataset.html !== html) { stats.innerHTML = html; stats.dataset.html = html; }
  }
  const items = allItems.filter(item => (filter==='all' || item.status===filter) &&
    (!query || [item.resident.name,serviceFor(item.service).name,item.purpose,item.business].join(' ').toLowerCase().includes(query)));
  const count = document.querySelector('#count');
  if (count) count.textContent = items.length+' dari '+allItems.length+' pengajuan';
  const emptyIcon = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M22 12h-6l-2 3h-4l-2-3H2"/><path d="M5.5 5.1 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.5-6.9A2 2 0 0 0 16.7 4H7.3a2 2 0 0 0-1.8 1.1z"/></svg>';
  const rows = items.length ? items.map(item => `<div class="row"><div class="who"><span class="avatar" aria-hidden="true">${escape(initials(item.resident.name))}</span><div><strong>${escape(serviceFor(item.service).name)}</strong><small>${admin ? escape(item.resident.name)+' · '+escape(item.source)+' · ' : ''}${escape(item.purpose)} · ${relative(item.created)}</small></div></div>
  <span class="status ${item.status}">${titles[item.status]}</span><button class="secondary" data-id="${item.id}">Lihat</button></div>`).join('')
  : '<p class="empty">'+emptyIcon+(allItems.length ? 'Tidak ada pengajuan yang cocok dengan saringan ini.' : 'Belum ada pengajuan. Pengajuan pertama akan muncul di sini.')+'</p>';
  if (box.dataset.rows !== rows) {
    box.innerHTML = rows;
    box.dataset.rows = rows;
    for (const button of box.querySelectorAll('[data-id]')) button.onclick = () => openRequest(button.dataset.id);
  }
}
function register() {
  openDialog('Daftarkan warga',`<form><label>NIK<input name="nik" inputmode="numeric" pattern="[0-9]{16}" maxlength="16" required></label><label>Nama lengkap<input name="name" maxlength="160" required></label>
  <label>Alamat<textarea name="address" maxlength="160" required></textarea></label><label>Kata sandi untuk warga<input name="password" type="password" minlength="8" maxlength="128" autocomplete="new-password" required></label>
  <p class="error" role="alert"></p><button>Daftarkan</button></form>`);
  bindForm(dialog.querySelector('form'),async values => { await api('residents',values); dialog.close(); notify('Akun warga berhasil dibuat.'); });
}
function counter() {
  openDialog('Pengajuan loket',`<form><p>Gunakan alat pemindai yang mengisi NIK ke kolom ini, atau masukkan NIK secara manual untuk uji coba.</p>
  <label>NIK warga<input name="nik" inputmode="numeric" pattern="[0-9]{16}" maxlength="16" required></label>
  <p class="error" role="alert"></p><div class="actions"><button>Cari warga</button><button type="button" class="secondary" id="demoNik">Isi NIK contoh</button></div></form>`);
  dialog.querySelector('#demoNik').onclick = () => { dialog.querySelector('[name=nik]').value = '0000000000000001'; };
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
    const admin = user.role === 'admin';
    const service = serviceFor(item.service);
    const entries = [['Status',titles[item.status]],['Nama',item.resident.name],['NIK',item.resident.nik],['Alamat',item.resident.address],['Keperluan',item.purpose],['Nama usaha',item.business],['Catatan',item.note],['Masuk melalui',item.source],['Nomor surat',item.number],['Alasan penolakan',item.reason]];
    const steps = [['Diajukan','done'],['Verifikasi petugas',item.status==='pending'?'now':'done'],[item.status==='rejected'?'Ditolak':'Surat terbit',item.status==='approved'?'done':item.status==='rejected'?'bad':'']];
    openDialog(service.name,`<div class="timeline">${steps.map(([label,state])=>'<div class="step '+state+'">'+label+'</div>').join('')}</div><dl>${entries.filter(([,value]) => value).map(([label,value]) => '<dt>'+escape(label)+'</dt><dd>'+escape(value)+'</dd>').join('')}</dl>
    ${admin && item.status === 'pending' ? `<form><label>Hasil verifikasi<select name="status"><option value="approved">Setujui</option><option value="rejected">Tolak</option></select></label>
    <label id="reason" hidden>Alasan penolakan<textarea name="reason" maxlength="500"></textarea></label><p class="error" role="alert"></p><button>Simpan verifikasi</button></form>` : ''}
    ${admin && item.status === 'approved' ? '<button id="preview">Pratinjau surat</button>' : ''}`);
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
  const markup = `<article class="sheet"><div class="letterhead"><strong>PEMERINTAH DESA CONTOH</strong><br>KANTOR PELAYANAN DESA</div>
  <p class="draft">CONTOH UJI COBA</p><h2>${escape(service.name.toUpperCase())}</h2><p class="number">Nomor ${escape(item.number)}</p>
  <p>Pemerintah Desa Contoh menerangkan bahwa:</p><dl>${details.map(([label,value]) => '<dt>'+escape(label)+'</dt><dd>'+escape(value)+'</dd>').join('')}</dl>
  <p>${paragraph[service.id]}</p><p>Demikian surat ini dibuat untuk dipergunakan sesuai keperluannya.</p>
  <div class="signature">Desa Contoh, ${formatDate(item.reviewed)}<br>Kepala Desa<div class="signature-space"></div>(Nama Kepala Desa)</div></article>`;
  letter.innerHTML = markup;
  openDialog('Pratinjau surat','<div class="actions"><button id="print">Cetak / Simpan PDF</button><button class="secondary" id="back">Kembali</button></div>'+markup);
  dialog.querySelector('#print').onclick = () => window.print();
  dialog.querySelector('#back').onclick = () => openRequest(item.id);
}
if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});
let installPrompt;
window.addEventListener('beforeinstallprompt', event => {
  event.preventDefault();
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
dashboard().catch(error => {
  login();
  if (error.status !== 401) notify('Server belum dapat dijangkau.');
});

import http from 'node:http';
import { readFileSync, writeFileSync, renameSync, mkdirSync, existsSync } from 'node:fs';
import { randomUUID, randomBytes, scryptSync, timingSafeEqual, createHmac } from 'node:crypto';
import { networkInterfaces } from 'node:os';

const directory = new URL('./data/', import.meta.url);
const database = new URL('demo.json', directory);
const remoteConfigured = Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_KEY);
if (!remoteConfigured) mkdirSync(directory, {recursive:true});
const citizen = {nik:'0000000000000001', name:'Rina Pratama', address:'Dusun Melati, RT 002/RW 001',
  photo:'', birthPlace:'', birthDate:'', gender:'Perempuan', rt:'002', rw:'001', dusun:'Dusun Melati'};
const services = [
  {id:'domisili', code:'SKD', name:'Surat Keterangan Domisili', icon:'⌂', description:'Keterangan tempat tinggal warga', purposes:['Administrasi pekerjaan','Pendaftaran sekolah','Administrasi lainnya']},
  {id:'usaha', code:'SKU', name:'Surat Keterangan Usaha', icon:'▣', description:'Keterangan usaha yang dijalankan warga', purposes:['Administrasi usaha','Pengajuan pembiayaan','Administrasi lainnya']},
  {id:'pengantar', code:'SKP', name:'Surat Pengantar', icon:'↗', description:'Pengantar untuk keperluan administrasi', purposes:['Administrasi kependudukan','Pendaftaran sekolah','Administrasi lainnya']}
];
const announcementCategories = ['Berita Desa','Himbauan','Informasi Penting','Pengumuman'];
const defaultProfile = () => ({name:'Desa Contoh', district:'', regency:'', address:'', phone:'', email:'', headName:'', logo:''});
const DEFAULT_NUMBER_FORMAT = '{urut}/{kode}/{bulanRomawi}/{tahun}';
const defaultSettings = () => ({
  // numberFormat dipertahankan sebagai format lama/umum untuk kompatibilitas;
  // format yang benar-benar dipakai ada di numberFormats per layanan.
  numberFormat: DEFAULT_NUMBER_FORMAT,
  numberFormats: Object.fromEntries(services.map(service =>
    [service.id, {format:DEFAULT_NUMBER_FORMAT, code:service.code}]))
});
/* Migrasi lunak pengaturan nomor surat: settings lama hanya punya format
   tunggal (numberFormat) -> dipetakan ke semua layanan. Settings baru
   punya numberFormats per layanan; layanan yang belum ada dilengkapi
   dari format lama/default dan kode bawaan layanan. */
function normalizeSettings(raw) {
  const settings = (raw && typeof raw === 'object' && !Array.isArray(raw)) ? raw : {};
  const legacyFormat = typeof settings.numberFormat === 'string' && settings.numberFormat.trim()
    ? settings.numberFormat.trim() : DEFAULT_NUMBER_FORMAT;
  const perService = (settings.numberFormats && typeof settings.numberFormats === 'object' && !Array.isArray(settings.numberFormats))
    ? settings.numberFormats : {};
  const numberFormats = {};
  for (const service of services) {
    const entry = perService[service.id];
    const format = entry && typeof entry.format === 'string' && entry.format.trim()
      ? entry.format.trim() : legacyFormat;
    const code = entry && typeof entry.code === 'string' && entry.code.trim()
      ? entry.code.trim() : service.code;
    numberFormats[service.id] = {format, code};
  }
  return {...settings, numberFormat:legacyFormat, numberFormats};
}
function serviceNumberSetting(service) {
  const entry = data.settings?.numberFormats?.[service?.id];
  return {
    format: entry?.format || data.settings?.numberFormat || DEFAULT_NUMBER_FORMAT,
    code: entry?.code || service?.code || ''
  };
}

function passwordHash(password, salt) {
  return scryptSync(password, salt, 64);
}
function account(nik, name, role, password) {
  const salt = randomBytes(16).toString('hex');
  return {nik,name,role,salt,hash:passwordHash(password,salt).toString('hex')};
}
function save(next) {
  const temp = new URL('demo.tmp', directory);
  writeFileSync(temp, JSON.stringify(next,null,2));
  renameSync(temp,database);
}
const seed = () => ({residents:[citizen], accounts:[account(citizen.nik,citizen.name,'warga','WargaDemo2026'),account('admin','Petugas Desa','admin','PetugasDemo2026')], requests:[],
  profile:defaultProfile(), settings:defaultSettings(), announcements:[], culture:[], dusun:['Dusun Melati']});

/* Migrasi lunak: data lama (residents hanya nik/name/address, tanpa
   profil/pengumuman/dll) dilengkapi field baru tanpa menghapus apa pun. */
function normalizeResident(item) {
  const resident = {photo:'', birthPlace:'', birthDate:'', gender:'', rt:'', rw:'', dusun:'', address:'', ...item};
  if (!resident.dusun || !resident.rt || !resident.rw) {
    const match = String(resident.address || '').match(/^(?:Dusun\s+[^,]+)?\s*,?\s*RT\s*(\d+)\s*\/\s*RW\s*(\d+)/i);
    const dusunMatch = String(resident.address || '').match(/Dusun\s+[^,]+/i);
    if (!resident.dusun && dusunMatch) resident.dusun = dusunMatch[0].trim();
    if (match) {
      if (!resident.rt) resident.rt = match[1].padStart(3,'0');
      if (!resident.rw) resident.rw = match[2].padStart(3,'0');
    }
  }
  return resident;
}
function normalize(state) {
  const next = {...state};
  next.residents = (Array.isArray(next.residents) ? next.residents : []).map(normalizeResident);
  next.accounts = Array.isArray(next.accounts) ? next.accounts : [];
  next.requests = Array.isArray(next.requests) ? next.requests : [];
  next.profile = {...defaultProfile(), ...(next.profile || {})};
  next.settings = normalizeSettings(next.settings);
  next.announcements = Array.isArray(next.announcements) ? next.announcements : [];
  next.culture = Array.isArray(next.culture) ? next.culture : [];
  const dusun = new Set(Array.isArray(next.dusun) ? next.dusun.filter(Boolean) : []);
  for (const resident of next.residents) if (resident.dusun) dusun.add(resident.dusun);
  if (!dusun.size) dusun.add('Dusun Melati');
  next.dusun = [...dusun];
  return next;
}

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_KEY;
const remote = Boolean(supabaseUrl && supabaseKey);
// Kunci Supabase format baru (sb_secret_...) bukan JWT: cukup header apikey.
// Kunci legacy service_role (JWT eyJ...) memakai apikey + Authorization.
const supabaseHeaders = supabaseKey && supabaseKey.startsWith('eyJ')
  ? {apikey:supabaseKey, Authorization:'Bearer '+supabaseKey}
  : {apikey:supabaseKey};
async function remoteLoad() {
  const response = await fetch(supabaseUrl+'/rest/v1/app_state?id=eq.1&select=data',{headers:supabaseHeaders});
  if (!response.ok) throw new Error('Supabase load gagal: '+response.status+' '+(await response.text()).slice(0,300));
  const rows = await response.json();
  return rows[0]?.data;
}
async function remoteSave() {
  try {
    const response = await fetch(supabaseUrl+'/rest/v1/app_state',{method:'POST',headers:{...supabaseHeaders,'Content-Type':'application/json',Prefer:'resolution=merge-duplicates'},body:JSON.stringify({id:1,data})});
    if (!response.ok) console.error('Supabase save gagal:',response.status,await response.text());
  } catch (error) { console.error('Supabase save gagal:',error.message); }
}
let data;
if (remote) {
  const loaded = await remoteLoad();
  data = normalize(loaded || seed());
  if (!loaded || JSON.stringify(loaded) !== JSON.stringify(data)) await remoteSave();
  console.log('Penyimpanan: Supabase (permanen)');
} else {
  let loaded;
  try { loaded = JSON.parse(readFileSync(database,'utf8')); }
  catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }
  data = normalize(loaded || seed());
  if (!loaded || JSON.stringify(loaded) !== JSON.stringify(data)) save(data);
  console.log('Penyimpanan: file lokal data/demo.json');
}
const sessionSecret = process.env.SESSION_SECRET || supabaseKey || 'layanan-desa-demo-secret';
function signSession(nik) {
  const payload = Buffer.from(JSON.stringify({nik,exp:Date.now()+8*3600000})).toString('base64url');
  const signature = createHmac('sha256',sessionSecret).update(payload).digest('base64url');
  return payload+'.'+signature;
}
function readSession(token) {
  if (!token) return undefined;
  const [payload,signature] = token.split('.');
  if (!payload || !signature) return undefined;
  const expected = createHmac('sha256',sessionSecret).update(payload).digest('base64url');
  if (signature.length !== expected.length || !timingSafeEqual(Buffer.from(signature),Buffer.from(expected))) return undefined;
  try {
    const {nik,exp} = JSON.parse(Buffer.from(payload,'base64url').toString());
    if (exp < Date.now()) return undefined;
    return data.accounts.find(item => item.nik === nik);
  } catch { return undefined; }
}
const loginAttempts = new Map(); // kunci IP+NIK -> {count, until}
const files = {'/':['index.html','text/html'], '/app.js':['app.js','text/javascript'], '/style.css':['style.css','text/css'], '/manifest.json':['manifest.json','application/manifest+json'], '/sw.js':['sw.js','text/javascript'], '/icon.png':['icon.png','image/png'], '/icon-192.png':['icon-192.png','image/png'], '/icon-512.png':['icon-512.png','image/png']};
function json(res,status,body,headers={}) {
  res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store',...headers});
  res.end(JSON.stringify(body));
}
function problem(status,message) { throw Object.assign(new Error(message),{status}); }
const MAX_BODY = 700000; // cukup untuk satu gambar base64 terkompres, tetap jauh di bawah batas Vercel
async function readBody(req) {
  if (!req.headers['content-type']?.startsWith('application/json')) problem(415,'Format permintaan harus JSON.');
  let raw = '';
  for await (const piece of req) {
    raw += piece;
    if (raw.length > MAX_BODY) problem(413,'Isian terlalu besar. Kecilkan gambar lalu coba lagi.');
  }
  let body;
  try { body = JSON.parse(raw); } catch { problem(400,'Data tidak valid.'); }
  if (!body || typeof body !== 'object' || Array.isArray(body)) problem(400,'Data tidak valid.');
  return body;
}
function field(value,max=160) {
  return typeof value === 'string' ? value.trim().slice(0,max) : '';
}
/* Gambar disimpan sebagai data URL base64 terkompres dari browser.
   Batas per gambar menjaga state JSON tidak membengkak. */
function imageField(value, maxChars, label) {
  if (value === undefined || value === null || value === '') return '';
  if (typeof value !== 'string' || !/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(value)) {
    problem(400,label+' harus berupa gambar JPG, PNG, atau WebP.');
  }
  if (value.length > maxChars) problem(413,label+' terlalu besar. Gunakan gambar yang lebih kecil.');
  return value;
}
function publicAccount(user) {
  return {nik:user.nik,name:user.name,role:user.role};
}
async function commit(next) { data = next; if (remote) await remoteSave(); else save(next); }
function requireAdmin(user) { if (user.role !== 'admin') problem(403,'Akses khusus petugas.'); }

function parseResident(body, existing) {
  const nik = existing ? existing.nik : field(body.nik);
  const name = field(body.name);
  const dusun = field(body.dusun,80);
  const rt = field(body.rt,3).replace(/\D/g,'').padStart(3,'0');
  const rw = field(body.rw,3).replace(/\D/g,'').padStart(3,'0');
  const gender = field(body.gender,20);
  const birthDate = field(body.birthDate,10);
  if (!/^\d{16}$/.test(nik)) problem(400,'NIK harus 16 digit angka.');
  if (!name) problem(400,'Nama lengkap wajib diisi.');
  if (gender && !['Laki-laki','Perempuan'].includes(gender)) problem(400,'Jenis kelamin tidak valid.');
  if (birthDate && !/^\d{4}-\d{2}-\d{2}$/.test(birthDate)) problem(400,'Tanggal lahir tidak valid.');
  const address = field(body.address,300) ||
    [dusun, rt !== '000' || rw !== '000' ? 'RT '+rt+'/RW '+rw : ''].filter(Boolean).join(', ');
  return {
    nik, name, address,
    photo: body.photo === undefined && existing ? existing.photo : imageField(body.photo,220000,'Foto warga'),
    birthPlace: field(body.birthPlace,80),
    birthDate,
    gender,
    rt: rt === '000' ? '' : rt,
    rw: rw === '000' ? '' : rw,
    dusun
  };
}
function withDusun(state, name) {
  return name && !state.dusun.includes(name) ? [...state.dusun, name] : state.dusun;
}
function parseContent(body, existing, kind) {
  const title = field(body.title,160);
  const text = field(body.body,5000);
  if (!title || !text) problem(400,'Judul dan isi wajib diisi.');
  const item = {
    id: existing ? existing.id : randomUUID(),
    title,
    body: text,
    image: body.image === undefined && existing ? existing.image : imageField(body.image,400000,'Gambar'),
    created: existing ? existing.created : new Date().toISOString(),
    updated: new Date().toISOString()
  };
  if (kind === 'announcements') {
    const category = field(body.category,40) || 'Pengumuman';
    if (!announcementCategories.includes(category)) problem(400,'Kategori pengumuman tidak valid.');
    item.category = category;
    item.pinned = body.pinned === true;
  } else {
    item.tag = field(body.tag,60);
  }
  return item;
}
const romanMonths = ['I','II','III','IV','V','VI','VII','VIII','IX','X','XI','XII'];
function letterNumber(service, reviewedIso) {
  const parts = new Intl.DateTimeFormat('en-CA',{year:'numeric',month:'2-digit',timeZone:'Asia/Jakarta'})
    .formatToParts(new Date(reviewedIso));
  const year = parts.find(part => part.type === 'year').value;
  const month = Number(parts.find(part => part.type === 'month').value);
  const count = data.requests.filter(entry =>
    entry.status === 'approved' && entry.number &&
    (String(entry.reviewed || '').startsWith(year) || entry.number.endsWith('/'+year))).length + 1;
  const {format, code} = serviceNumberSetting(service);
  return format
    .replaceAll('{urut}', String(count).padStart(3,'0'))
    .replaceAll('{kode}', code)
    .replaceAll('{bulanRomawi}', romanMonths[month-1])
    .replaceAll('{bulan}', String(month).padStart(2,'0'))
    .replaceAll('{tahun}', year);
}

async function handler(req,res) {
  res.setHeader('X-Content-Type-Options','nosniff');
  res.setHeader('Referrer-Policy','no-referrer');
  res.setHeader('Content-Security-Policy',"default-src 'self'; img-src 'self' data:; script-src 'self'; style-src 'self' 'unsafe-inline'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'");
  try {
    const {pathname:path} = new URL(req.url,'http://localhost');
    const method = req.method;
    if (method === 'GET' && Object.hasOwn(files,path)) {
      const [file,type] = files[path];
      res.writeHead(200,{'Content-Type':type + (type.startsWith('image') ? '' : '; charset=utf-8'),'Cache-Control':'no-cache'});
      return res.end(readFileSync(new URL('./public/'+file,import.meta.url)));
    }
    if (method === 'POST' && req.headers.origin && new URL(req.headers.origin).host !== req.headers.host) problem(403,'Asal permintaan tidak diizinkan.');
    const token = req.headers.cookie?.match(/(?:^|; )sid=([A-Za-z0-9_.-]+)/)?.[1];
    const user = readSession(token);
    const cookie = 'Path=/; HttpOnly; SameSite=Strict' + (req.socket?.encrypted ? '; Secure' : '');
    if (method === 'GET' && path === '/api/health') return json(res,200,{ok:true});
    /* Pembaruan aplikasi Android warga: aplikasi membandingkan versionCode
       ini dengan versinya, lalu mengunduh apkUrl bila lebih baru.
       Naikkan versionCode/versionName setiap APK baru ditaruh di public/. */
    if (method === 'GET' && path === '/api/app-version') {
      return json(res,200,{versionCode:4, versionName:'1.3', apkUrl:'/layanan-desa-warga.apk',
        notes:'Tampilan dua panel, Berita Desa, tab Pengajuan dan Status, pengumuman dan kearifan lokal desa.'});
    }
    if ((method === 'GET' || method === 'HEAD') && path === '/layanan-desa-warga.apk') {
      const apk = new URL('./public/layanan-desa-warga.apk', import.meta.url);
      if (!existsSync(apk)) return json(res,404,{error:'Berkas APK belum tersedia.'});
      const bytes = readFileSync(apk);
      res.writeHead(200,{'Content-Type':'application/vnd.android.package-archive',
        'Content-Disposition':'attachment; filename="layanan-desa-warga.apk"','Cache-Control':'no-cache',
        'Content-Length':bytes.length});
      return res.end(method === 'HEAD' ? undefined : bytes);
    }
    if (method === 'POST' && path === '/api/login') {
      const body = await readBody(req);
      const clientIp = (req.headers['x-forwarded-for'] || '').split(',')[0].trim() || req.socket?.remoteAddress || 'unknown';
      const attemptKey = clientIp+'|'+field(body.nik);
      const attempt = loginAttempts.get(attemptKey);
      if (attempt && attempt.until > Date.now() && attempt.count >= 10) problem(429,'Terlalu banyak percobaan masuk. Coba lagi dalam 10 menit.');
      const accountFound = data.accounts.find(item => item.nik === field(body.nik));
      const password = field(body.password,128);
      if (!accountFound || !timingSafeEqual(passwordHash(password,accountFound.salt),Buffer.from(accountFound.hash,'hex'))) {
        const current = loginAttempts.get(attemptKey);
        loginAttempts.set(attemptKey,{count:(current && current.until > Date.now() ? current.count : 0)+1,until:Date.now()+10*60000});
        problem(401,'NIK atau kata sandi salah.');
      }
      loginAttempts.delete(attemptKey);
      return json(res,200,publicAccount(accountFound),{'Set-Cookie':'sid='+signSession(accountFound.nik)+'; '+cookie+'; Max-Age=28800'});
    }
    if (!user) problem(401,'Silakan masuk.');
    const admin = user.role === 'admin';
    if (method === 'GET' && path === '/api/session') {
      const own = data.residents.find(item => item.nik === user.nik);
      return json(res,200,{user:publicAccount(user),services,profile:data.profile,
        settings: admin ? data.settings : undefined,
        dusun: admin ? data.dusun : undefined,
        resident: own || undefined,
        announcementCategories});
    }
    if (method === 'POST' && path === '/api/logout') {
      return json(res,200,{}, {'Set-Cookie':'sid=; '+cookie+'; Max-Age=0'});
    }
    /* Profil desa: semua boleh membaca, petugas mengubah. */
    if (method === 'GET' && path === '/api/profile') return json(res,200,data.profile);
    if (method === 'POST' && path === '/api/profile') {
      requireAdmin(user);
      const body = await readBody(req);
      const name = field(body.name,120);
      if (!name) problem(400,'Nama desa wajib diisi.');
      const profile = {
        name,
        district: field(body.district,120),
        regency: field(body.regency,120),
        address: field(body.address,300),
        phone: field(body.phone,40),
        email: field(body.email,120),
        headName: field(body.headName,120),
        logo: body.logo === undefined ? data.profile.logo : imageField(body.logo,300000,'Logo desa')
      };
      await commit({...data,profile});
      return json(res,200,profile);
    }
    /* Pengumuman & kearifan lokal: warga membaca, petugas mengelola. */
    for (const kind of ['announcements','culture']) {
      if (method === 'GET' && path === '/api/'+kind) {
        const items = [...data[kind]].sort((a,b) =>
          Number(b.pinned || false) - Number(a.pinned || false) || String(b.created).localeCompare(String(a.created)));
        return json(res,200,items);
      }
      if (method === 'POST' && path === '/api/'+kind) {
        requireAdmin(user);
        const item = parseContent(await readBody(req), null, kind);
        await commit({...data,[kind]:[item,...data[kind]]});
        return json(res,201,item);
      }
      const contentMatch = path.match(new RegExp('^/api/'+kind+'/([a-f0-9-]+)(/delete)?$'));
      if (method === 'POST' && contentMatch) {
        requireAdmin(user);
        const existing = data[kind].find(item => item.id === contentMatch[1]);
        if (!existing) problem(404,'Konten tidak ditemukan.');
        if (contentMatch[2]) {
          await commit({...data,[kind]:data[kind].filter(item => item.id !== existing.id)});
          return json(res,200,{ok:true});
        }
        const item = parseContent(await readBody(req), existing, kind);
        await commit({...data,[kind]:data[kind].map(entry => entry.id === item.id ? item : entry)});
        return json(res,200,item);
      }
    }
    /* Data warga: khusus petugas. Warga tidak melihat data warga lain. */
    if (method === 'GET' && path === '/api/residents') {
      requireAdmin(user);
      const accountNiks = new Set(data.accounts.map(item => item.nik));
      return json(res,200,{residents:data.residents.map(item => ({...item,hasAccount:accountNiks.has(item.nik)})),dusun:data.dusun});
    }
    if (method === 'POST' && path === '/api/residents') {
      requireAdmin(user);
      const body = await readBody(req);
      const resident = parseResident(body, null);
      if (data.residents.some(item => item.nik === resident.nik)) problem(409,'NIK sudah terdaftar.');
      const password = field(body.password,128);
      if (password && password.length < 8) problem(400,'Kata sandi warga minimal 8 karakter.');
      const accounts = password && !data.accounts.some(item => item.nik === resident.nik)
        ? [...data.accounts, account(resident.nik,resident.name,'warga',password)]
        : data.accounts;
      await commit({...data,residents:[...data.residents,resident],accounts,dusun:withDusun(data,resident.dusun)});
      return json(res,201,resident);
    }
    const residentMatch = path.match(/^\/api\/residents\/(\d{16})$/);
    if (method === 'POST' && residentMatch) {
      requireAdmin(user);
      const existing = data.residents.find(item => item.nik === residentMatch[1]);
      if (!existing) problem(404,'Warga tidak ditemukan.');
      const body = await readBody(req);
      const resident = parseResident(body, existing);
      const password = field(body.password,128);
      if (password && password.length < 8) problem(400,'Kata sandi warga minimal 8 karakter.');
      let accounts = data.accounts.map(item => item.nik === resident.nik ? {...item,name:resident.name} : item);
      if (password) {
        const fresh = account(resident.nik,resident.name,'warga',password);
        accounts = accounts.some(item => item.nik === resident.nik)
          ? accounts.map(item => item.nik === resident.nik && item.role === 'warga' ? fresh : item)
          : [...accounts,fresh];
      }
      await commit({...data,
        residents:data.residents.map(item => item.nik === resident.nik ? resident : item),
        accounts,dusun:withDusun(data,resident.dusun)});
      return json(res,200,resident);
    }
    if (method === 'POST' && path === '/api/dusun') {
      requireAdmin(user);
      const body = await readBody(req);
      const name = field(body.name,80);
      if (!name) problem(400,'Nama dusun wajib diisi.');
      if (data.dusun.some(item => item.toLowerCase() === name.toLowerCase())) problem(409,'Dusun sudah ada.');
      await commit({...data,dusun:[...data.dusun,name]});
      return json(res,201,{dusun:data.dusun});
    }
    /* Pengaturan: format nomor surat (petugas) dan kata sandi sendiri. */
    if (method === 'POST' && path === '/api/settings') {
      requireAdmin(user);
      const body = await readBody(req);
      const validateFormat = (value, label) => {
        const format = field(value,80);
        if (!format.includes('{urut}')) problem(400,'Format nomor surat '+label+' harus memuat {urut}.');
        if (!/^[A-Za-z0-9{} /._-]+$/.test(format)) problem(400,'Format nomor surat '+label+' mengandung karakter yang tidak diizinkan.');
        const unknown = [...format.matchAll(/\{(\w+)\}/g)].map(match => match[1])
          .filter(name => !['urut','kode','bulan','bulanRomawi','tahun'].includes(name));
        if (unknown.length) problem(400,'Penanda tidak dikenal: {'+unknown[0]+'}. Pakai {urut}, {kode}, {bulan}, {bulanRomawi}, atau {tahun}.');
        return format;
      };
      const current = normalizeSettings(data.settings);
      let settings;
      if (body.numberFormats && typeof body.numberFormats === 'object' && !Array.isArray(body.numberFormats)) {
        // Format per layanan: {numberFormats:{domisili:{format,code},...}}
        const numberFormats = {...current.numberFormats};
        for (const service of services) {
          const entry = body.numberFormats[service.id];
          if (entry === undefined) continue;
          if (!entry || typeof entry !== 'object' || Array.isArray(entry)) {
            problem(400,'Pengaturan nomor surat '+service.name+' tidak valid.');
          }
          const format = validateFormat(entry.format, service.name);
          const code = field(entry.code,20);
          if (!/^[A-Za-z0-9][A-Za-z0-9._/-]*$/.test(code)) {
            problem(400,'Kode layanan '+service.name+' hanya boleh huruf, angka, titik, garis miring, garis bawah, atau strip.');
          }
          numberFormats[service.id] = {format, code};
        }
        settings = {...current, numberFormats};
      } else {
        // Kompatibilitas lama: satu format untuk semua layanan.
        const numberFormat = validateFormat(body.numberFormat, '');
        const numberFormats = Object.fromEntries(services.map(service =>
          [service.id, {format:numberFormat, code:current.numberFormats[service.id].code}]));
        settings = {...current, numberFormat, numberFormats};
      }
      await commit({...data,settings});
      return json(res,200,data.settings);
    }
    if (method === 'POST' && path === '/api/password') {
      const body = await readBody(req);
      const current = field(body.currentPassword,128);
      const next = field(body.newPassword,128);
      if (!timingSafeEqual(passwordHash(current,user.salt),Buffer.from(user.hash,'hex'))) {
        problem(401,'Kata sandi saat ini salah.');
      }
      if (next.length < 8) problem(400,'Kata sandi baru minimal 8 karakter.');
      const fresh = account(user.nik,user.name,user.role,next);
      await commit({...data,accounts:data.accounts.map(item => item.nik === user.nik ? fresh : item)});
      return json(res,200,{ok:true});
    }
    if (method === 'GET' && path === '/api/requests') {
      return json(res,200,data.requests.filter(item => admin || item.resident.nik === user.nik));
    }
    if (method === 'POST' && path === '/api/lookup') {
      requireAdmin(user);
      const body = await readBody(req);
      const resident = data.residents.find(item => item.nik === field(body.nik));
      if (!resident) problem(404,'NIK belum terdaftar. Daftarkan warga terlebih dahulu.');
      const {photo, ...rest} = resident;
      return json(res,200,rest);
    }
    if (method === 'POST' && path === '/api/requests') {
      const body = await readBody(req);
      const found = data.residents.find(item => item.nik === (admin ? field(body.nik) : user.nik));
      const service = services.find(item => item.id === body.service);
      const purpose = field(body.purpose);
      const business = field(body.business);
      if (!found || !service?.purposes.includes(purpose)) problem(400,'Pilih warga, layanan, dan keperluan yang tersedia.');
      if (service.id === 'usaha' && !business) problem(400,'Nama usaha wajib diisi.');
      const key = field(body.key);
      if (!/^[a-zA-Z0-9-]{16,80}$/.test(key)) problem(400,'Identitas pengajuan tidak valid.');
      const previous = data.requests.find(item => item.key === key && item.submittedBy === user.nik);
      if (previous) return json(res,200,previous);
      const {photo, ...resident} = found; // foto tidak disalin ke tiap pengajuan agar state ramping
      const item = {id:randomUUID(),key,submittedBy:user.nik, resident, service:service.id, purpose,business:service.id === 'usaha' ? business : '',note:field(body.note,500),source:admin ? 'Loket' : 'Android / Web',status:'pending',created:new Date().toISOString()};
      await commit({...data,requests:[item,...data.requests]});
      return json(res,201,item);
    }
    const match = path.match(/^\/api\/requests\/([a-f0-9-]+)\/review$/);
    if (method === 'POST' && match) {
      requireAdmin(user);
      const body = await readBody(req);
      const item = data.requests.find(entry => entry.id === match[1]);
      if (!item) problem(404,'Pengajuan tidak ditemukan.');
      if (item.status !== 'pending') problem(409,'Pengajuan sudah diverifikasi.');
      const reason = field(body.reason,500);
      if (!['approved','rejected'].includes(body.status) || (body.status === 'rejected' && !reason)) problem(400,'Pilih hasil verifikasi dan isi alasan jika ditolak.');
      const reviewed = new Date().toISOString();
      const service = services.find(entry => entry.id === item.service);
      const updated = {...item,status:body.status,reason:body.status === 'rejected' ? reason : '',reviewed,
        number:body.status === 'approved' ? letterNumber(service,reviewed) : null};
      await commit({...data,requests:data.requests.map(entry => entry.id === item.id ? updated : entry)});
      return json(res,200,updated);
    }
    problem(404,'Halaman tidak ditemukan.');
  } catch (error) {
    if (!error.status) console.error(error);
    if (!res.headersSent) json(res,error.status || 500,{error:error.status ? error.message : 'Terjadi kesalahan pada server.'});
    else res.end();
  }
}
export default handler;
const isMain = process.argv[1] && import.meta.url === new URL('file://'+process.argv[1]).href;
const port = Number(process.env.PORT || process.env.DESA_PORT || 8787);
const host = process.env.DESA_HOST || (process.env.PORT ? '0.0.0.0' : '127.0.0.1');
if (isMain) http.createServer(handler).listen(port,host,() => {
  console.log('Layanan Desa: http://localhost:'+port);
  if (host === '0.0.0.0') {
    for (const entries of Object.values(networkInterfaces())) {
      for (const entry of entries) if (entry.family === 'IPv4' && !entry.internal) console.log('Android (Wi-Fi): http://'+entry.address+':'+port);
    }
  }
});

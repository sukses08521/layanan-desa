import http from 'node:http';
import { readFileSync, writeFileSync, renameSync, mkdirSync, existsSync } from 'node:fs';
import { randomUUID, randomBytes, scryptSync, timingSafeEqual, createHmac, createHash } from 'node:crypto';
import { networkInterfaces } from 'node:os';

const directory = new URL('./data/', import.meta.url);
const database = new URL('demo.json', directory);
const remoteConfigured = Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_KEY);
if (!remoteConfigured) mkdirSync(directory, {recursive:true});
const citizen = {nik:'0000000000000001', name:'Rina Pratama', address:'Dusun Melati, RT 002/RW 001',
  photo:'', birthPlace:'', birthDate:'', gender:'Perempuan', rt:'002', rw:'001', dusun:'Dusun Melati', job:'', education:''};
const services = [
  {id:'domisili', code:'SKD', name:'Surat Keterangan Domisili', icon:'⌂', description:'Keterangan tempat tinggal warga', purposes:['Administrasi pekerjaan','Pendaftaran sekolah','Administrasi lainnya']},
  {id:'usaha', code:'SKU', name:'Surat Keterangan Usaha', icon:'▣', description:'Keterangan usaha yang dijalankan warga', purposes:['Administrasi usaha','Pengajuan pembiayaan','Administrasi lainnya']},
  {id:'pengantar', code:'SKP', name:'Surat Pengantar', icon:'↗', description:'Pengantar untuk keperluan administrasi', purposes:['Administrasi kependudukan','Pendaftaran sekolah','Administrasi lainnya']}
];
const announcementCategories = ['Berita Desa','Himbauan','Informasi Penting','Pengumuman','Buletin'];
/* Bantuan desa: jenis bantuan (PKH bawaan), daftar penerima per jenis,
   dan antrian online per periode tanggal pengambilan. */
const defaultBantuanType = () => ({
  id: randomUUID(), name:'PKH', pickupDate:'', requirements:'', mechanism:'',
  queue:{startTime:'08:00', durationMinutes:5, quota:100},
  created:new Date().toISOString(), updated:new Date().toISOString()
});
function normalizeBantuanType(item) {
  const queue = (item && item.queue && typeof item.queue === 'object') ? item.queue : {};
  return {
    id: item?.id || randomUUID(),
    name: typeof item?.name === 'string' && item.name.trim() ? item.name.trim() : 'Bantuan',
    pickupDate: /^\d{4}-\d{2}-\d{2}$/.test(item?.pickupDate || '') ? item.pickupDate : '',
    requirements: typeof item?.requirements === 'string' ? item.requirements : '',
    mechanism: typeof item?.mechanism === 'string' ? item.mechanism : '',
    queue:{
      startTime: /^([01]\d|2[0-3]):[0-5]\d$/.test(queue.startTime || '') ? queue.startTime : '08:00',
      durationMinutes: Math.min(120, Math.max(1, Math.round(Number(queue.durationMinutes) || 5))),
      quota: Math.min(10000, Math.max(1, Math.round(Number(queue.quota) || 100)))
    },
    created: item?.created || new Date().toISOString(),
    updated: item?.updated || item?.created || new Date().toISOString()
  };
}
/* Statistik Desa (semangat Desa Cantik / Desa Cinta Statistik): topik data
   potensi bebas yang dientri petugas, mis. UMKM, pohon kelengkeng,
   sayuran, stunting. Entri adalah data potensi publik (nama usaha/titik),
   bukan data pribadi warga. Koordinat opsional untuk peta tematik. */
function normalizeStatEntry(item) {
  const lat = Number(item?.lat), lng = Number(item?.lng);
  const hasCoord = Number.isFinite(lat) && Number.isFinite(lng) &&
    lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180 && item?.lat !== '' && item?.lng !== '' &&
    item?.lat !== null && item?.lng !== null && item?.lat !== undefined && item?.lng !== undefined;
  const value = Number(item?.value);
  return {
    id: item?.id || randomUUID(),
    name: typeof item?.name === 'string' ? item.name.trim() : '',
    dusun: typeof item?.dusun === 'string' ? item.dusun.trim() : '',
    rt: typeof item?.rt === 'string' ? item.rt : '',
    rw: typeof item?.rw === 'string' ? item.rw : '',
    value: Number.isFinite(value) && value >= 0 ? value : 0,
    note: typeof item?.note === 'string' ? item.note : '',
    lat: hasCoord ? lat : null,
    lng: hasCoord ? lng : null,
    created: item?.created || new Date().toISOString(),
    updated: item?.updated || item?.created || new Date().toISOString()
  };
}
function normalizeStatTopic(item) {
  return {
    id: item?.id || randomUUID(),
    name: typeof item?.name === 'string' && item.name.trim() ? item.name.trim() : 'Topik statistik',
    unit: typeof item?.unit === 'string' ? item.unit.trim() : '',
    description: typeof item?.description === 'string' ? item.description : '',
    entries: (Array.isArray(item?.entries) ? item.entries : []).map(normalizeStatEntry)
      .filter(entry => entry.name),
    created: item?.created || new Date().toISOString(),
    updated: item?.updated || item?.created || new Date().toISOString()
  };
}

/* Snapshot statistik resmi desa (Desa Cantik): angka gabungan dari
   sumber resmi di luar aplikasi, mis. ekspor tersensor OpenSID.
   Ditampilkan sebagai statistik utama berlabel sumber+tanggal, terpisah
   dari statistik data aplikasi. Tanpa data perorangan sama sekali. */
const snapshotGroups = ['ageGroups','education','jobs','marital'];
function snapshotCount(value) {
  const n = Math.round(Number(value));
  return Number.isFinite(n) && n >= 0 && n <= 10000000 ? n : null;
}
function normalizeSnapshotRows(rows, withFamilies=false) {
  if (!Array.isArray(rows)) return [];
  return rows.slice(0,60).map(row => {
    const label = typeof (row?.label ?? row?.name) === 'string'
      ? (row.label ?? row.name).trim().slice(0,80) : '';
    const total = snapshotCount(row?.total);
    if (!label || total === null) return null;
    const out = withFamilies ? {name:label,total} : {label,total};
    if (withFamilies) out.families = snapshotCount(row?.families) ?? 0;
    return out;
  }).filter(Boolean);
}
function normalizeStatistikSnapshot(item) {
  if (!item || typeof item !== 'object' || Array.isArray(item)) return null;
  const total = snapshotCount(item.total);
  if (total === null) return null;
  const snapshot = {
    source: typeof item.source === 'string' ? item.source.trim().slice(0,160) : '',
    updatedAt: typeof item.updatedAt === 'string' ? item.updatedAt.slice(0,40) : '',
    total,
    male: snapshotCount(item.male) ?? 0,
    female: snapshotCount(item.female) ?? 0,
    families: snapshotCount(item.families) ?? 0,
    dusun: normalizeSnapshotRows(item.dusun, true),
    notes: (Array.isArray(item.notes) ? item.notes : []).slice(0,20)
      .map(note => typeof note === 'string' ? note.trim().slice(0,300) : '').filter(Boolean)
  };
  for (const key of snapshotGroups) snapshot[key] = normalizeSnapshotRows(item[key]);
  return snapshot;
}
function parseStatistikSnapshot(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body))
    problem(400,'Snapshot harus berupa objek JSON.');
  const need = (value,label) => {
    const n = snapshotCount(value);
    if (n === null) problem(400,label+' harus angka 0 atau lebih.');
    return n;
  };
  const rows = (value,label,withFamilies=false) => {
    if (value === undefined) return [];
    if (!Array.isArray(value)) problem(400,label+' harus berupa daftar.');
    if (value.length > 60) problem(400,label+' maksimal 60 baris.');
    return value.map((row,index) => {
      const name = field(row?.label ?? row?.name,80);
      if (!name) problem(400,label+' baris '+(index+1)+': label wajib diisi (maks 80 huruf).');
      const out = withFamilies ? {name,total:need(row?.total,label+' "'+name+'"')}
        : {label:name,total:need(row?.total,label+' "'+name+'"')};
      if (withFamilies) out.families = row?.families === undefined ? 0
        : need(row.families,label+' "'+name+'" (KK)');
      return out;
    });
  };
  const notes = body.notes === undefined ? [] : body.notes;
  if (!Array.isArray(notes) || notes.length > 20 ||
      notes.some(note => typeof note !== 'string' || note.length > 300))
    problem(400,'Catatan snapshot maksimal 20 baris, tiap baris maks 300 huruf.');
  const updatedAt = field(body.updatedAt,40);
  if (updatedAt && Number.isNaN(Date.parse(updatedAt)))
    problem(400,'Tanggal snapshot tidak valid. Gunakan format YYYY-MM-DD.');
  return {
    source: field(body.source,160),
    updatedAt,
    total: need(body.total,'Total penduduk'),
    male: body.male === undefined ? 0 : need(body.male,'Laki-laki'),
    female: body.female === undefined ? 0 : need(body.female,'Perempuan'),
    families: body.families === undefined ? 0 : need(body.families,'Jumlah KK'),
    dusun: rows(body.dusun,'Dusun',true),
    ageGroups: rows(body.ageGroups,'Kelompok umur'),
    education: rows(body.education,'Pendidikan'),
    jobs: rows(body.jobs,'Pekerjaan'),
    marital: rows(body.marital,'Status kawin'),
    notes: notes.map(note => note.trim()).filter(Boolean)
  };
}

/* Catatan pendataan kuesioner per blok (ide struktur blok Desa Cantik
   Wonosobo, ditulis ulang): Blok I identitas kepala keluarga, Blok II
   anggota, Blok III perumahan, Blok IV usaha/potensi. Catatan perorangan
   khusus petugas; warga hanya melihat agregatnya di statistik. */
const surveyOptions = {
  housingStatus:['Milik sendiri','Sewa/kontrak','Menumpang','Rumah dinas','Lainnya'],
  waterSource:['PDAM','Sumur bor','Sumur gali','Mata air','Sungai','Air hujan','Lainnya'],
  toilet:['Jamban sendiri','Jamban bersama','Jamban umum','Tidak ada jamban']
};
function normalizeSurveyRecord(item) {
  const pick = (value, options) => options.includes(value) ? value : '';
  const members = Math.round(Number(item?.members));
  return {
    id: item?.id || randomUUID(),
    headName: typeof item?.headName === 'string' ? item.headName.trim() : '',
    dusun: typeof item?.dusun === 'string' ? item.dusun.trim() : '',
    rt: typeof item?.rt === 'string' ? item.rt : '',
    rw: typeof item?.rw === 'string' ? item.rw : '',
    members: Number.isFinite(members) && members >= 1 && members <= 50 ? members : 1,
    education: typeof item?.education === 'string' ? item.education : '',
    job: typeof item?.job === 'string' ? item.job : '',
    housingStatus: pick(item?.housingStatus, surveyOptions.housingStatus),
    waterSource: pick(item?.waterSource, surveyOptions.waterSource),
    toilet: pick(item?.toilet, surveyOptions.toilet),
    business: typeof item?.business === 'string' ? item.business : '',
    note: typeof item?.note === 'string' ? item.note : '',
    created: item?.created || new Date().toISOString(),
    updated: item?.updated || item?.created || new Date().toISOString()
  };
}
function parseSurveyRecord(body, existing) {
  const headName = field(body.headName,120);
  if (!headName) problem(400,'Blok I: nama kepala keluarga wajib diisi.');
  const members = Math.round(Number(body.members));
  if (!Number.isFinite(members) || members < 1 || members > 50) problem(400,'Blok II: jumlah anggota keluarga harus 1–50.');
  const pick = (value, options, label) => {
    const text = field(value,60);
    if (text && !options.includes(text)) problem(400,label+' tidak valid.');
    return text;
  };
  const rt = field(body.rt,3).replace(/\D/g,''), rw = field(body.rw,3).replace(/\D/g,'');
  return {
    id: existing ? existing.id : randomUUID(),
    headName,
    dusun: field(body.dusun,80),
    rt: rt ? rt.padStart(3,'0') : '',
    rw: rw ? rw.padStart(3,'0') : '',
    members,
    education: field(body.education,80),
    job: field(body.job,80),
    housingStatus: pick(body.housingStatus, surveyOptions.housingStatus, 'Blok III: status rumah'),
    waterSource: pick(body.waterSource, surveyOptions.waterSource, 'Blok III: sumber air'),
    toilet: pick(body.toilet, surveyOptions.toilet, 'Blok III: jamban'),
    business: field(body.business,160),
    note: field(body.note,500),
    created: existing ? existing.created : new Date().toISOString(),
    updated: new Date().toISOString()
  };
}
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
  profile:defaultProfile(), settings:defaultSettings(), announcements:[], culture:[], dusun:['Dusun Melati'],
  bantuanTypes:[defaultBantuanType()], bantuanRecipients:[], bantuanQueues:[], statTopics:[], surveyRecords:[]});

/* Migrasi lunak: data lama (residents hanya nik/name/address, tanpa
   profil/pengumuman/dll) dilengkapi field baru tanpa menghapus apa pun. */
function normalizeResident(item) {
  const resident = {photo:'', birthPlace:'', birthDate:'', gender:'', rt:'', rw:'', dusun:'', address:'', job:'', education:'', ...item};
  resident.job = typeof resident.job === 'string' ? resident.job : '';
  resident.education = typeof resident.education === 'string' ? resident.education : '';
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
  // Migrasi lunak bantuan: data lama belum punya -> PKH kosong.
  // Array kosong yang disengaja (semua jenis dihapus petugas) dipertahankan.
  next.bantuanTypes = Array.isArray(next.bantuanTypes)
    ? next.bantuanTypes.map(normalizeBantuanType) : [defaultBantuanType()];
  const typeIds = new Set(next.bantuanTypes.map(item => item.id));
  const residentNiks = new Set(next.residents.map(item => item.nik));
  next.bantuanRecipients = (Array.isArray(next.bantuanRecipients) ? next.bantuanRecipients : [])
    .filter(item => item && typeIds.has(item.typeId) && residentNiks.has(item.nik));
  next.bantuanQueues = (Array.isArray(next.bantuanQueues) ? next.bantuanQueues : [])
    .filter(item => item && typeIds.has(item.typeId) && residentNiks.has(item.nik));
  // Migrasi lunak statistik: data lama belum punya topik -> kosong.
  next.statTopics = (Array.isArray(next.statTopics) ? next.statTopics : []).map(normalizeStatTopic);
  next.surveyRecords = (Array.isArray(next.surveyRecords) ? next.surveyRecords : []).map(normalizeSurveyRecord);
  // Migrasi lunak snapshot statistik resmi: data lama belum punya -> null.
  next.statistikSnapshot = normalizeStatistikSnapshot(next.statistikSnapshot);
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
/* Layar monitoring kantor: berkasnya tidak disajikan sebagai statis publik;
   hanya petugas yang sudah login yang boleh membukanya. */
const monitoringFiles = {'/monitoring':['monitoring.html','text/html'], '/monitoring.js':['monitoring.js','text/javascript'], '/monitoring.css':['monitoring.css','text/css']};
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
/* Suara pemanggil tetap layar monitoring: kalimat pengumuman disintesis
   di server agar suaranya sama (perempuan Indonesia tegas) di semua
   perangkat, tidak tergantung voice bawaan TV/komputer kantor.
   Jalur utama Microsoft Edge TTS (id-ID-GadisNeural) lewat WebSocket
   bawaan Node; bila gagal, cadangan Google Translate TTS bahasa
   Indonesia. Hasil di-cache per nomor+nama di memori instance. */
const announceAudioCache = new Map();
const EDGE_TTS_TOKEN = '6A5AA1D4EAFF4E9FB37E23D68491D6F4';
function edgeSecMsGec() {
  let ticks = Date.now() / 1000 + 11644473600; // epoch Unix -> Windows
  ticks -= ticks % 300; // dibulatkan ke kelipatan 5 menit
  ticks *= 1e7;
  return createHash('sha256').update(ticks.toFixed(0) + EDGE_TTS_TOKEN, 'ascii')
    .digest('hex').toUpperCase();
}
function escapeXml(text) {
  return text.replace(/[<>&'"]/g, ch =>
    ({'<':'&lt;', '>':'&gt;', '&':'&amp;', "'":'&apos;', '"':'&quot;'}[ch]));
}
function edgeTts(text, pitch = -12) {
  return new Promise((resolve, reject) => {
    const url = 'wss://speech.platform.bing.com/consumer/speech/synthesize/readaloud/edge/v1' +
      '?TrustedClientToken=' + EDGE_TTS_TOKEN +
      '&ConnectionId=' + randomUUID().replaceAll('-', '') +
      '&Sec-MS-GEC=' + edgeSecMsGec() +
      '&Sec-MS-GEC-Version=1-130.0.2849.68';
    let ws;
    try {
      ws = new WebSocket(url, {headers:{
        Origin:'chrome-extension://jdiccldimpdaibmpdkjnbmckianbfold',
        'User-Agent':'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 ' +
          '(KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36 Edg/130.0.0.0'
      }});
    } catch (error) { return reject(error); }
    ws.binaryType = 'arraybuffer';
    const chunks = [];
    let settled = false;
    const finish = (error, buffer) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      try { ws.close(); } catch { /* sudah tertutup */ }
      if (error) reject(error); else resolve(buffer);
    };
    const timer = setTimeout(() => finish(new Error('Edge TTS timeout')), 6000);
    ws.onopen = () => {
      const stamp = new Date().toISOString();
      ws.send('X-Timestamp:' + stamp + '\r\nContent-Type:application/json; charset=utf-8\r\n' +
        'Path:speech.config\r\n\r\n{"context":{"synthesis":{"audio":{' +
        '"metadataoptions":{"sentenceBoundaryEnabled":"false","wordBoundaryEnabled":"false"},' +
        '"outputFormat":"audio-24khz-48kbitrate-mono-mp3"}}}}');
      const ssml = "<speak version='1.0' xmlns='http://www.w3.org/2001/10/synthesis' " +
        "xml:lang='id-ID'><voice name='id-ID-GadisNeural'>" +
        "<prosody pitch='" + pitch + "%' rate='+0%' volume='+0%'>" + escapeXml(text) +
        '</prosody></voice></speak>';
      ws.send('X-RequestId:' + randomUUID().replaceAll('-', '') +
        '\r\nContent-Type:application/ssml+xml\r\nX-Timestamp:' + stamp +
        'Z\r\nPath:ssml\r\n\r\n' + ssml);
    };
    ws.onmessage = event => {
      if (typeof event.data === 'string') {
        if (event.data.includes('Path:turn.end')) {
          const buffer = Buffer.concat(chunks);
          if (buffer.length > 1000) finish(null, buffer);
          else finish(new Error('Edge TTS audio kosong'));
        }
        return;
      }
      const frame = Buffer.from(event.data);
      if (frame.length < 2) return;
      const headerLength = frame.readUInt16BE(0);
      const header = frame.subarray(2, 2 + headerLength).toString();
      if (header.includes('Path:audio')) chunks.push(frame.subarray(2 + headerLength));
    };
    ws.onerror = () => finish(new Error('Edge TTS gagal'));
    ws.onclose = () => {
      if (!settled) {
        const buffer = Buffer.concat(chunks);
        if (buffer.length > 1000) finish(null, buffer);
        else finish(new Error('Edge TTS tertutup tanpa audio'));
      }
    };
  });
}
async function googleTts(text) {
  const url = 'https://translate.google.com/translate_tts?ie=UTF-8&client=tw-ob&tl=id&q=' +
    encodeURIComponent(text);
  const response = await fetch(url, {
    headers:{'User-Agent':'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 ' +
      '(KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36'},
    signal:AbortSignal.timeout(8000)
  });
  if (!response.ok) throw new Error('Google TTS gagal: ' + response.status);
  const buffer = Buffer.from(await response.arrayBuffer());
  if (buffer.length < 1000) throw new Error('Google TTS audio kosong');
  return buffer;
}
async function announceAudio(number, name, pitch = -12) {
  const key = number + '|' + name.toLowerCase() + '|' + pitch;
  const cached = announceAudioCache.get(key);
  if (cached) return cached;
  const text = 'Nomor Antrian ' + number + ' atas nama ' + name +
    ' silahkan menuju ke Petugas Pelayanan';
  let buffer;
  try {
    buffer = await edgeTts(text, pitch);
  } catch (error) {
    console.error('Edge TTS gagal, memakai cadangan:', error.message);
    buffer = await googleTts(text);
  }
  if (announceAudioCache.size >= 100) {
    announceAudioCache.delete(announceAudioCache.keys().next().value);
  }
  announceAudioCache.set(key, buffer);
  return buffer;
}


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
    dusun,
    job: field(body.job,80),
    education: field(body.education,80)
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

/* ===== Bantuan: penerima, info pengambilan, antrian online ===== */
const queueStatuses = ['menunggu','dipanggil','selesai','batal'];
function bantuanTypeIdsFor(nik) {
  return [...new Set(data.bantuanRecipients.filter(item => item.nik === nik).map(item => item.typeId))];
}
function isBantuanRecipient(nik, typeId) {
  return data.bantuanRecipients.some(item => item.nik === nik && (!typeId || item.typeId === typeId));
}
function requireBantuanAccess(user, typeId) {
  if (user.role === 'admin') return;
  if (!isBantuanRecipient(user.nik, typeId)) {
    problem(403,'Menu bantuan hanya untuk warga penerima bantuan.');
  }
}
function parseBantuanType(body, existing) {
  const name = field(body.name,80);
  if (!name) problem(400,'Nama bantuan wajib diisi.');
  const duplicate = data.bantuanTypes.some(item =>
    item.id !== existing?.id && item.name.toLowerCase() === name.toLowerCase());
  if (duplicate) problem(409,'Jenis bantuan dengan nama itu sudah ada.');
  const pickupDate = field(body.pickupDate,10);
  if (pickupDate && !/^\d{4}-\d{2}-\d{2}$/.test(pickupDate)) problem(400,'Tanggal pengambilan tidak valid.');
  const queueBody = (body.queue && typeof body.queue === 'object' && !Array.isArray(body.queue)) ? body.queue : {};
  const startTime = field(queueBody.startTime,5) || existing?.queue.startTime || '08:00';
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(startTime)) problem(400,'Jam mulai layanan harus format JJ:MM, mis. 08:00.');
  const durationMinutes = Math.round(Number(queueBody.durationMinutes ?? existing?.queue.durationMinutes ?? 5));
  if (!Number.isFinite(durationMinutes) || durationMinutes < 1 || durationMinutes > 120) {
    problem(400,'Durasi per orang harus 1–120 menit.');
  }
  const quota = Math.round(Number(queueBody.quota ?? existing?.queue.quota ?? 100));
  if (!Number.isFinite(quota) || quota < 1 || quota > 10000) problem(400,'Kuota antrian harus 1–10000.');
  return {
    id: existing ? existing.id : randomUUID(),
    name, pickupDate,
    requirements: field(body.requirements,3000),
    mechanism: field(body.mechanism,3000),
    queue:{startTime, durationMinutes, quota},
    created: existing ? existing.created : new Date().toISOString(),
    updated: new Date().toISOString()
  };
}
function estimatedQueueTime(type, number) {
  const [hour, minute] = type.queue.startTime.split(':').map(Number);
  const total = hour*60 + minute + (number-1)*type.queue.durationMinutes;
  const hh = String(Math.floor(total/60) % 24).padStart(2,'0');
  const mm = String(total % 60).padStart(2,'0');
  return hh+':'+mm;
}
function residentSummary(nik) {
  const resident = data.residents.find(item => item.nik === nik);
  if (!resident) return {nik, name:'', photo:'', dusun:'', rt:'', rw:''};
  const {nik:residentNik, name, photo, dusun, rt, rw} = resident;
  return {nik:residentNik, name, photo, dusun, rt, rw};
}
function publicQueue(item) {
  return {...item, resident:residentSummary(item.nik)};
}
/* Ringkasan status antrian satu jenis bantuan untuk periode berjalan
   (tanggal pengambilan jenis itu). Bentuknya rapi agar kelak mudah
   dibaca layar monitoring + audio pemanggil di kantor. */
function queueStatusSummary(type) {
  const date = type.pickupDate;
  const queues = data.bantuanQueues
    .filter(item => item.typeId === type.id && item.date === date)
    .sort((a,b) => a.number - b.number)
    .map(publicQueue);
  const called = queues.filter(item => item.status === 'dipanggil');
  const waiting = queues.filter(item => item.status === 'menunggu');
  return {
    type:{id:type.id, name:type.name, pickupDate:date, queue:type.queue},
    date,
    nowServing: called.length ? called[called.length-1] : null,
    nextWaiting: waiting.length ? waiting[0] : null,
    counts:{
      total: queues.filter(item => item.status !== 'batal').length,
      menunggu: waiting.length,
      dipanggil: called.length,
      selesai: queues.filter(item => item.status === 'selesai').length,
      batal: queues.filter(item => item.status === 'batal').length,
      quota: type.queue.quota,
      remainingQuota: Math.max(0, type.queue.quota - queues.filter(item => item.status !== 'batal').length)
    },
    queues
  };
}

/* ===== Statistik Desa =====
   Agregat dihitung otomatis dari data yang sudah ada (warga, bantuan,
   pengajuan) agar petugas tidak mengisi dua kali. Yang dikirim ke warga
   hanya angka gabungan: tidak ada NIK/nama perorangan. Topik potensi
   (statTopics) dientri petugas dan memang untuk ditampilkan. */
const ageGroups = [[0,14,'0–14 tahun'],[15,24,'15–24 tahun'],[25,34,'25–34 tahun'],
  [35,44,'35–44 tahun'],[45,54,'45–54 tahun'],[55,64,'55–64 tahun'],[65,999,'65 tahun ke atas']];
function ageOf(birthDate) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(birthDate || '')) return null;
  const born = new Date(birthDate+'T00:00:00Z');
  const now = new Date();
  let age = now.getUTCFullYear() - born.getUTCFullYear();
  const monthDiff = now.getUTCMonth() - born.getUTCMonth();
  if (monthDiff < 0 || (monthDiff === 0 && now.getUTCDate() < born.getUTCDate())) age--;
  return age >= 0 && age <= 130 ? age : null;
}
function countBy(list, keyFn) {
  const map = new Map();
  for (const item of list) {
    const key = keyFn(item);
    map.set(key, (map.get(key) || 0) + 1);
  }
  return [...map.entries()].map(([label,count]) => ({label,count}))
    .sort((a,b) => b.count - a.count || String(a.label).localeCompare(String(b.label),'id'));
}
function buildStatistics() {
  const residents = data.residents;
  const recipientNiks = new Set(data.bantuanRecipients.map(item => item.nik));
  const areaRow = list => ({
    total: list.length,
    male: list.filter(item => item.gender === 'Laki-laki').length,
    female: list.filter(item => item.gender === 'Perempuan').length,
    bantuanRecipients: list.filter(item => recipientNiks.has(item.nik)).length
  });
  const dusunNames = [...new Set([...data.dusun, ...residents.map(item => item.dusun).filter(Boolean)])];
  const byDusun = dusunNames.map(dusun => ({dusun, ...areaRow(residents.filter(item => item.dusun === dusun))}));
  const noDusun = residents.filter(item => !item.dusun);
  if (noDusun.length) byDusun.push({dusun:'Belum diisi', ...areaRow(noDusun)});
  const rtMap = new Map();
  for (const item of residents) {
    const key = [item.dusun || 'Belum diisi', item.rt || '-', item.rw || '-'].join('|');
    if (!rtMap.has(key)) rtMap.set(key, []);
    rtMap.get(key).push(item);
  }
  const byRtRw = [...rtMap.entries()].map(([key,list]) => {
    const [dusun,rt,rw] = key.split('|');
    return {dusun, rt, rw, ...areaRow(list)};
  }).sort((a,b) => a.dusun.localeCompare(b.dusun,'id') || a.rw.localeCompare(b.rw) || a.rt.localeCompare(b.rt));
  const ages = residents.map(item => ageOf(item.birthDate));
  const topics = data.statTopics.map(topic => {
    const byTopicDusun = new Map();
    for (const entry of topic.entries) {
      const key = entry.dusun || 'Belum diisi';
      const row = byTopicDusun.get(key) || {label:key, entries:0, value:0};
      row.entries++; row.value += entry.value;
      byTopicDusun.set(key, row);
    }
    return {...topic,
      entryCount: topic.entries.length,
      totalValue: topic.entries.reduce((sum,entry) => sum + entry.value, 0),
      withCoordinates: topic.entries.filter(entry => entry.lat !== null && entry.lng !== null).length,
      byDusun: [...byTopicDusun.values()].sort((a,b) => b.value - a.value || b.entries - a.entries)};
  });
  return {
    snapshot: data.statistikSnapshot || null,
    generatedAt: new Date().toISOString(),
    village: data.profile.name,
    totalResidents: residents.length,
    gender: {
      male: residents.filter(item => item.gender === 'Laki-laki').length,
      female: residents.filter(item => item.gender === 'Perempuan').length,
      unknown: residents.filter(item => !['Laki-laki','Perempuan'].includes(item.gender)).length
    },
    ageGroups: [...ageGroups.map(([min,max,label]) => ({label,
        count: ages.filter(age => age !== null && age >= min && age <= max).length})),
      {label:'Tanggal lahir belum diisi', count: ages.filter(age => age === null).length}],
    byDusun, byRtRw,
    jobs: countBy(residents, item => item.job?.trim() || 'Belum diisi'),
    education: countBy(residents, item => item.education?.trim() || 'Belum diisi'),
    bantuan: data.bantuanTypes.map(type => ({id:type.id, name:type.name,
      recipients: new Set(data.bantuanRecipients.filter(item => item.typeId === type.id).map(item => item.nik)).size})),
    requests: {
      total: data.requests.length,
      byStatus: ['pending','approved','rejected'].map(status => ({status,
        label:{pending:'Menunggu verifikasi',approved:'Disetujui',rejected:'Ditolak'}[status],
        count:data.requests.filter(item => item.status === status).length})),
      byService: services.map(service => {
        const list = data.requests.filter(item => item.service === service.id);
        return {id:service.id, name:service.name, total:list.length,
          pending:list.filter(item => item.status === 'pending').length,
          approved:list.filter(item => item.status === 'approved').length,
          rejected:list.filter(item => item.status === 'rejected').length};
      })
    },
    survey: {
      total: data.surveyRecords.length,
      totalMembers: data.surveyRecords.reduce((sum,item) => sum + item.members, 0),
      housingStatus: countBy(data.surveyRecords, item => item.housingStatus || 'Belum diisi'),
      waterSource: countBy(data.surveyRecords, item => item.waterSource || 'Belum diisi'),
      toilet: countBy(data.surveyRecords, item => item.toilet || 'Belum diisi'),
      withBusiness: data.surveyRecords.filter(item => item.business.trim()).length
    },
    topics
  };
}
function parseStatTopic(body, existing) {
  const name = field(body.name,80);
  if (!name) problem(400,'Nama topik statistik wajib diisi.');
  const duplicate = data.statTopics.some(item =>
    item.id !== existing?.id && item.name.toLowerCase() === name.toLowerCase());
  if (duplicate) problem(409,'Topik statistik dengan nama itu sudah ada.');
  return {
    id: existing ? existing.id : randomUUID(),
    name,
    unit: field(body.unit,40),
    description: field(body.description,1000),
    entries: existing ? existing.entries : [],
    created: existing ? existing.created : new Date().toISOString(),
    updated: new Date().toISOString()
  };
}
function parseStatEntry(body, existing) {
  const name = field(body.name,120);
  if (!name) problem(400,'Nama entri wajib diisi, mis. nama usaha atau titik data.');
  const valueRaw = body.value === '' || body.value === undefined || body.value === null ? 0 : Number(body.value);
  if (!Number.isFinite(valueRaw) || valueRaw < 0 || valueRaw > 1000000000) {
    problem(400,'Jumlah/nilai harus angka 0 atau lebih.');
  }
  const latRaw = field(body.lat,30), lngRaw = field(body.lng,30);
  let lat = null, lng = null;
  if (latRaw || lngRaw) {
    lat = Number(latRaw.replace(',','.')); lng = Number(lngRaw.replace(',','.'));
    if (!latRaw || !lngRaw || !Number.isFinite(lat) || !Number.isFinite(lng) ||
        lat < -90 || lat > 90 || lng < -180 || lng > 180) {
      problem(400,'Koordinat tidak valid. Isi lintang dan bujur sekaligus, mis. -6.200000 dan 106.816666, atau kosongkan keduanya.');
    }
  }
  const rt = field(body.rt,3).replace(/\D/g,'');
  const rw = field(body.rw,3).replace(/\D/g,'');
  return {
    id: existing ? existing.id : randomUUID(),
    name,
    dusun: field(body.dusun,80),
    rt: rt ? rt.padStart(3,'0') : '',
    rw: rw ? rw.padStart(3,'0') : '',
    value: valueRaw,
    note: field(body.note,500),
    lat, lng,
    created: existing ? existing.created : new Date().toISOString(),
    updated: new Date().toISOString()
  };
}

/* Versi APK warga terbaru; naikkan tiap APK baru ditaruh di public/. */
const appVersionInfo = {versionCode:8, versionName:'1.7', apkUrl:'/layanan-desa-warga.apk',
  notes:'Notifikasi kini tampil di notifikasi perangkat HP.'};

/* Notifikasi perangkat (Android): diturunkan dari data yang sudah ada,
   sama seperti lonceng di web. Warga hanya menerima notifikasinya sendiri;
   petugas menerima pengajuan/antrian baru. Id stabil agar aplikasi bisa
   menghindari duplikat. Tujuan (page) adalah nama halaman di web. */
function buildDeviceNotifications(user, installedVersionCode) {
  const admin = user.role === 'admin';
  const items = [];
  const serviceName = id => services.find(item => item.id === id)?.name || 'Surat';
  const snippet = text => String(text || '').replace(/\s+/g,' ').trim().slice(0,160);
  for (const item of data.announcements) {
    items.push({id:'ann:'+item.id, kind:'pengumuman',
      title:(item.category || 'Pengumuman')+': '+item.title, body:snippet(item.body),
      time:item.created, page:'pengumuman'});
  }
  for (const item of data.culture) {
    items.push({id:'culture:'+item.id, kind:'kearifan',
      title:'Kearifan lokal: '+item.title, body:snippet(item.body),
      time:item.created, page:'kearifan'});
  }
  for (const item of data.requests) {
    if (admin) {
      if (item.status === 'pending') items.push({id:'req-pending:'+item.id, kind:'pengajuan',
        title:'Pengajuan baru menunggu verifikasi',
        body:item.resident.name+' \u00b7 '+serviceName(item.service)+' \u00b7 '+item.purpose,
        time:item.created, page:'layanan'});
    } else if (item.resident.nik === user.nik) {
      const label = {pending:'Pengajuan menunggu verifikasi', approved:'Pengajuan disetujui',
        rejected:'Pengajuan ditolak'}[item.status] || 'Status pengajuan berubah';
      items.push({id:'req:'+item.id+':'+item.status, kind:'status', title:label,
        body:serviceName(item.service)+(item.number ? ' \u00b7 Nomor '+item.number : '')+
          (item.status === 'rejected' && item.reason ? ' \u00b7 '+item.reason : ''),
        time:item.reviewed || item.created, page:'status'});
    }
  }
  const typeName = id => data.bantuanTypes.find(item => item.id === id)?.name || 'Bantuan';
  if (!admin && isBantuanRecipient(user.nik)) {
    const myTypeIds = new Set(bantuanTypeIdsFor(user.nik));
    for (const type of data.bantuanTypes.filter(item => myTypeIds.has(item.id))) {
      items.push({id:'bantuan-info:'+type.id+':'+(type.updated || ''), kind:'bantuan',
        title:'Info bantuan '+type.name,
        body:type.pickupDate ? 'Tanggal pengambilan '+type.pickupDate : 'Ketuk untuk info pengambilan',
        time:type.updated || type.created, page:'bantuan'});
    }
    for (const item of data.bantuanQueues.filter(entry => entry.nik === user.nik)) {
      if (item.status === 'batal') continue;
      const label = {menunggu:'Nomor antrian Anda '+item.number,
        dipanggil:'Nomor antrian Anda '+item.number+' dipanggil',
        selesai:'Pengambilan bantuan selesai'}[item.status];
      if (!label) continue;
      items.push({id:'antrian:'+item.id+':'+item.status, kind:'antrian', title:label,
        body:typeName(item.typeId)+' \u00b7 '+item.date+' \u00b7 perkiraan '+item.estimatedTime+' WIB',
        time:item.updated || item.created, page:'bantuan'});
    }
  }
  if (admin) {
    for (const item of data.bantuanQueues) {
      if (item.status !== 'menunggu') continue;
      items.push({id:'antrian-baru:'+item.id, kind:'antrian',
        title:'Pendaftaran antrian bantuan baru',
        body:(residentSummary(item.nik).name || item.nik)+' \u00b7 '+typeName(item.typeId)+' \u00b7 nomor '+item.number,
        time:item.created, page:'bantuan'});
    }
  }
  const installed = Number(installedVersionCode);
  if (Number.isFinite(installed) && installed > 0 && appVersionInfo.versionCode > installed) {
    items.push({id:'app-update:'+appVersionInfo.versionCode, kind:'pembaruan',
      title:'Pembaruan aplikasi tersedia v'+appVersionInfo.versionName,
      body:appVersionInfo.notes, time:new Date().toISOString(), page:'pengaturan', action:'update'});
  }
  return items.sort((a,b) => String(b.time).localeCompare(String(a.time))).slice(0,50);
}


/* Pengurai CSV sederhana: mendukung koma atau titik koma, tanda kutip
   ganda, dan baris baru di dalam kutip. */
function parseCsv(text) {
  const source = text.replace(/^\uFEFF/, '');
  const firstLine = source.split(/\r?\n/,1)[0] || '';
  const delimiter = (firstLine.match(/;/g) || []).length > (firstLine.match(/,/g) || []).length ? ';' : ',';
  const rows = [];
  let row = [], cell = '', quoted = false;
  for (let i = 0; i < source.length; i++) {
    const ch = source[i];
    if (quoted) {
      if (ch === '"' && source[i+1] === '"') { cell += '"'; i++; }
      else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === delimiter) { row.push(cell); cell = ''; }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && source[i+1] === '\n') i++;
      row.push(cell); cell = '';
      rows.push(row); row = [];
    } else cell += ch;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows;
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
    /* Serverless: tiap instance menyimpan salinan data di memori yang bisa
       basi. Muat ulang state terbaru dari Supabase sebelum melayani API agar
       instance lama tidak menimpa data yang baru ditulis instance lain. */
    if (remote && (path.startsWith('/api/') || path.startsWith('/monitoring'))) {
      const fresh = await remoteLoad();
      if (fresh) data = normalize(fresh);
    }
    const token = req.headers.cookie?.match(/(?:^|; )sid=([A-Za-z0-9_.-]+)/)?.[1];
    const user = readSession(token);
    const cookie = 'Path=/; HttpOnly; SameSite=Strict' + (req.socket?.encrypted ? '; Secure' : '');
    if (method === 'GET' && Object.hasOwn(monitoringFiles,path)) {
      if (!user) {
        res.writeHead(302,{Location:'/','Cache-Control':'no-store'});
        return res.end();
      }
      if (user.role !== 'admin') problem(403,'Layar monitoring khusus petugas.');
      const [file,type] = monitoringFiles[path];
      res.writeHead(200,{'Content-Type':type+'; charset=utf-8','Cache-Control':'no-store'});
      return res.end(readFileSync(new URL('./monitoring/'+file,import.meta.url)));
    }
    if (method === 'GET' && path === '/api/health') return json(res,200,{ok:true});
    /* Pembaruan aplikasi Android warga: aplikasi membandingkan versionCode
       ini dengan versinya, lalu mengunduh apkUrl bila lebih baru.
       Naikkan versionCode/versionName setiap APK baru ditaruh di public/. */
    if (method === 'GET' && path === '/api/app-version') {
      return json(res,200,appVersionInfo);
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
        bantuanAccess: admin || isBantuanRecipient(user.nik),
        bantuanTypeIds: admin ? data.bantuanTypes.map(item => item.id) : bantuanTypeIdsFor(user.nik),
        announcementCategories});
    }
    /* Notifikasi perangkat Android: aplikasi memeriksa berkala dengan sesi
       login yang sama. ?appVersionCode= agar info pembaruan ikut terkirim
       hanya bila versi terpasang lebih lama. */
    if (method === 'GET' && path === '/api/notifications') {
      const installed = new URL(req.url,'http://localhost').searchParams.get('appVersionCode');
      return json(res,200,{user:publicAccount(user), notifications:buildDeviceNotifications(user, installed),
        serverTime:new Date().toISOString()});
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

    /* ===== Bantuan =====
       Petugas mengelola jenis, penerima, info, dan status antrian.
       Warga hanya bisa mengakses bila terdaftar penerima; warga bukan
       penerima ditolak server (403), bukan hanya menu disembunyikan. */
    if (method === 'GET' && path === '/api/bantuan') {
      requireBantuanAccess(user);
      const myTypeIds = admin ? null : new Set(bantuanTypeIdsFor(user.nik));
      const types = data.bantuanTypes.filter(item => admin || myTypeIds.has(item.id));
      const typeIds = new Set(types.map(item => item.id));
      return json(res,200,{
        types,
        recipients: data.bantuanRecipients
          .filter(item => typeIds.has(item.typeId) && (admin || item.nik === user.nik))
          .map(item => ({...item, resident:residentSummary(item.nik)})),
        queues: data.bantuanQueues
          .filter(item => typeIds.has(item.typeId) && (admin || item.nik === user.nik))
          .sort((a,b) => String(b.date).localeCompare(String(a.date)) || a.number - b.number)
          .map(publicQueue),
        summaries: types.map(queueStatusSummary)
          .map(summary => admin ? summary : {...summary,
            queues: summary.queues.filter(item => item.nik === user.nik),
            nowServing: summary.nowServing ? {number:summary.nowServing.number, status:summary.nowServing.status} : null,
            nextWaiting: summary.nextWaiting ? {number:summary.nextWaiting.number, status:summary.nextWaiting.status} : null})
      });
    }
    if (method === 'POST' && path === '/api/bantuan/types') {
      requireAdmin(user);
      const item = parseBantuanType(await readBody(req), null);
      await commit({...data,bantuanTypes:[...data.bantuanTypes,item]});
      return json(res,201,item);
    }
    const bantuanTypeMatch = path.match(/^\/api\/bantuan\/types\/([a-f0-9-]+)(\/delete)?$/);
    if (method === 'POST' && bantuanTypeMatch) {
      requireAdmin(user);
      const existing = data.bantuanTypes.find(item => item.id === bantuanTypeMatch[1]);
      if (!existing) problem(404,'Jenis bantuan tidak ditemukan.');
      if (bantuanTypeMatch[2]) {
        await commit({...data,
          bantuanTypes:data.bantuanTypes.filter(item => item.id !== existing.id),
          bantuanRecipients:data.bantuanRecipients.filter(item => item.typeId !== existing.id),
          bantuanQueues:data.bantuanQueues.filter(item => item.typeId !== existing.id)});
        return json(res,200,{ok:true});
      }
      const item = parseBantuanType(await readBody(req), existing);
      await commit({...data,bantuanTypes:data.bantuanTypes.map(entry => entry.id === item.id ? item : entry)});
      return json(res,200,item);
    }
    if (method === 'POST' && path === '/api/bantuan/recipients') {
      requireAdmin(user);
      const body = await readBody(req);
      const type = data.bantuanTypes.find(item => item.id === field(body.typeId,60));
      if (!type) problem(404,'Jenis bantuan tidak ditemukan.');
      const nik = field(body.nik);
      if (!data.residents.some(item => item.nik === nik)) {
        problem(404,'Warga belum ada di Data Warga. Daftarkan warga terlebih dahulu.');
      }
      if (isBantuanRecipient(nik, type.id)) problem(409,'Warga sudah terdaftar sebagai penerima '+type.name+'.');
      const item = {id:randomUUID(), typeId:type.id, nik, created:new Date().toISOString()};
      await commit({...data,bantuanRecipients:[...data.bantuanRecipients,item]});
      return json(res,201,{...item, resident:residentSummary(nik)});
    }
    const recipientMatch = path.match(/^\/api\/bantuan\/recipients\/([a-f0-9-]+)\/delete$/);
    if (method === 'POST' && recipientMatch) {
      requireAdmin(user);
      const existing = data.bantuanRecipients.find(item => item.id === recipientMatch[1]);
      if (!existing) problem(404,'Penerima tidak ditemukan.');
      // Penerima yang dicabut: antrian aktifnya dibatalkan, nomornya tetap
      // tercatat batal agar nomor warga lain tidak bergeser.
      const now = new Date().toISOString();
      await commit({...data,
        bantuanRecipients:data.bantuanRecipients.filter(item => item.id !== existing.id),
        bantuanQueues:data.bantuanQueues.map(item =>
          item.typeId === existing.typeId && item.nik === existing.nik &&
          ['menunggu','dipanggil'].includes(item.status)
            ? {...item,status:'batal',updated:now} : item)});
      return json(res,200,{ok:true});
    }
    /* Audio pengumuman pemanggil antrian, khusus petugas (layar
       monitoring). Suara tetap dari server; lihat announceAudio(). */
    if (method === 'GET' && path === '/api/bantuan/announce-audio') {
      requireAdmin(user);
      const params = new URL(req.url,'http://localhost').searchParams;
      const numberRaw = params.get('number') || '';
      if (!/^\d{1,4}$/.test(numberRaw)) problem(400,'Nomor antrian tidak valid.');
      const number = Number(numberRaw);
      if (number < 1 || number > 9999) problem(400,'Nomor antrian tidak valid.');
      const name = (params.get('name') || '')
        .replace(/[^\p{L}\p{M} .'-]/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, 60);
      if (name.length < 2) problem(400,'Nama tidak valid.');
      let audio;
      try {
        const pitchRaw = Number(params.get('pitch'));
        const pitch = Number.isFinite(pitchRaw) ? Math.min(10, Math.max(-30, Math.round(pitchRaw))) : -12;
        audio = await announceAudio(number, name, pitch);
      } catch (error) {
        console.error('Audio pengumuman gagal:', error.message);
        problem(502,'Suara pemanggil belum dapat dibuat.');
      }
      res.writeHead(200,{'Content-Type':'audio/mpeg',
        'Cache-Control':'private, max-age=86400','Content-Length':audio.length});
      return res.end(audio);
    }
    /* Status antrian terkini per jenis (fondasi layar monitoring kantor). */
    if (method === 'GET' && path === '/api/bantuan/queue-status') {
      const typeId = new URL(req.url,'http://localhost').searchParams.get('typeId') || '';
      const type = data.bantuanTypes.find(item => item.id === typeId);
      if (!type) problem(404,'Jenis bantuan tidak ditemukan.');
      requireBantuanAccess(user, type.id);
      const summary = queueStatusSummary(type);
      if (!admin) {
        summary.queues = summary.queues.filter(item => item.nik === user.nik);
        if (summary.nowServing) summary.nowServing = {number:summary.nowServing.number, status:summary.nowServing.status};
        if (summary.nextWaiting) summary.nextWaiting = {number:summary.nextWaiting.number, status:summary.nextWaiting.status};
      }
      return json(res,200,summary);
    }
    /* Daftar antrian online oleh penerima sendiri. Satu antrian aktif per
       warga per jenis per periode (tanggal pengambilan). Nomor tidak pernah
       dipakai ulang: pembatalan tidak menggeser nomor/perkiraan jam warga
       lain; daftar lagi setelah batal mendapat nomor baru paling belakang. */
    if (method === 'POST' && path === '/api/bantuan/queue') {
      if (admin) problem(403,'Antrian online didaftarkan oleh warga penerima sendiri.');
      const body = await readBody(req);
      const type = data.bantuanTypes.find(item => item.id === field(body.typeId,60));
      if (!type) problem(404,'Jenis bantuan tidak ditemukan.');
      requireBantuanAccess(user, type.id);
      if (!type.pickupDate) problem(400,'Tanggal pengambilan '+type.name+' belum diatur petugas.');
      const period = data.bantuanQueues.filter(item => item.typeId === type.id && item.date === type.pickupDate);
      const mine = period.filter(item => item.nik === user.nik);
      const active = mine.find(item => ['menunggu','dipanggil'].includes(item.status));
      if (active) return json(res,200,publicQueue(active)); // idempoten: klik ulang = kartu yang sama
      if (mine.some(item => item.status === 'selesai')) {
        problem(409,'Anda sudah selesai mengambil '+type.name+' pada periode ini.');
      }
      const taken = period.filter(item => item.status !== 'batal').length;
      if (taken >= type.queue.quota) problem(409,'Kuota antrian '+type.name+' periode ini sudah penuh.');
      const number = period.reduce((max,item) => Math.max(max,item.number), 0) + 1;
      const now = new Date().toISOString();
      const item = {id:randomUUID(), typeId:type.id, nik:user.nik, number,
        date:type.pickupDate, estimatedTime:estimatedQueueTime(type,number),
        status:'menunggu', created:now, updated:now};
      await commit({...data,bantuanQueues:[...data.bantuanQueues,item]});
      return json(res,201,publicQueue(item));
    }
    const queueCancelMatch = path.match(/^\/api\/bantuan\/queue\/([a-f0-9-]+)\/cancel$/);
    if (method === 'POST' && queueCancelMatch) {
      const existing = data.bantuanQueues.find(item => item.id === queueCancelMatch[1]);
      if (!existing) problem(404,'Antrian tidak ditemukan.');
      if (!admin && existing.nik !== user.nik) problem(403,'Antrian ini bukan milik Anda.');
      if (existing.status === 'selesai') problem(409,'Antrian sudah selesai, tidak bisa dibatalkan.');
      if (existing.status === 'batal') return json(res,200,publicQueue(existing));
      const updated = {...existing,status:'batal',updated:new Date().toISOString()};
      await commit({...data,bantuanQueues:data.bantuanQueues.map(item => item.id === updated.id ? updated : item)});
      return json(res,200,publicQueue(updated));
    }
    const queueStatusMatch = path.match(/^\/api\/bantuan\/queue\/([a-f0-9-]+)\/status$/);
    if (method === 'POST' && queueStatusMatch) {
      requireAdmin(user);
      const existing = data.bantuanQueues.find(item => item.id === queueStatusMatch[1]);
      if (!existing) problem(404,'Antrian tidak ditemukan.');
      const body = await readBody(req);
      const status = field(body.status,20);
      if (!queueStatuses.includes(status)) problem(400,'Status antrian tidak valid.');
      const now = new Date().toISOString();
      const updated = {...existing,status,updated:now,
        calledAt: status === 'dipanggil' ? now : existing.calledAt,
        finishedAt: status === 'selesai' ? now : existing.finishedAt};
      await commit({...data,bantuanQueues:data.bantuanQueues.map(item => item.id === updated.id ? updated : item)});
      return json(res,200,publicQueue(updated));
    }
    /* Statistik Desa: warga login boleh melihat agregat + data potensi;
       menulis topik/entri khusus petugas. Tanpa login sudah ditolak 401
       di atas, sama seperti endpoint lain. */
    if (method === 'GET' && path === '/api/statistik') {
      return json(res,200,buildStatistics());
    }
    if (method === 'POST' && path === '/api/statistik/snapshot') {
      requireAdmin(user);
      const snapshot = parseStatistikSnapshot(await readBody(req));
      await commit({...data,statistikSnapshot:snapshot});
      return json(res,200,snapshot);
    }
    if (method === 'POST' && path === '/api/statistik/topics') {
      requireAdmin(user);
      const item = parseStatTopic(await readBody(req), null);
      await commit({...data,statTopics:[...data.statTopics,item]});
      return json(res,201,item);
    }
    const statEntryMatch = path.match(/^\/api\/statistik\/topics\/([a-f0-9-]+)\/entries(?:\/([a-f0-9-]+)(\/delete)?)?$/);
    if (method === 'POST' && statEntryMatch) {
      requireAdmin(user);
      const topic = data.statTopics.find(item => item.id === statEntryMatch[1]);
      if (!topic) problem(404,'Topik statistik tidak ditemukan.');
      let entries;
      if (!statEntryMatch[2]) {
        const entry = parseStatEntry(await readBody(req), null);
        entries = [...topic.entries, entry];
        await commit({...data,statTopics:data.statTopics.map(item =>
          item.id === topic.id ? {...item,entries,updated:new Date().toISOString()} : item)});
        return json(res,201,entry);
      }
      const existing = topic.entries.find(item => item.id === statEntryMatch[2]);
      if (!existing) problem(404,'Entri statistik tidak ditemukan.');
      if (statEntryMatch[3]) {
        entries = topic.entries.filter(item => item.id !== existing.id);
        await commit({...data,statTopics:data.statTopics.map(item =>
          item.id === topic.id ? {...item,entries,updated:new Date().toISOString()} : item)});
        return json(res,200,{ok:true});
      }
      const entry = parseStatEntry(await readBody(req), existing);
      entries = topic.entries.map(item => item.id === entry.id ? entry : item);
      await commit({...data,statTopics:data.statTopics.map(item =>
        item.id === topic.id ? {...item,entries,updated:new Date().toISOString()} : item)});
      return json(res,200,entry);
    }
    const statTopicMatch = path.match(/^\/api\/statistik\/topics\/([a-f0-9-]+)(\/delete)?$/);
    if (method === 'POST' && statTopicMatch) {
      requireAdmin(user);
      const existing = data.statTopics.find(item => item.id === statTopicMatch[1]);
      if (!existing) problem(404,'Topik statistik tidak ditemukan.');
      if (statTopicMatch[2]) {
        await commit({...data,statTopics:data.statTopics.filter(item => item.id !== existing.id)});
        return json(res,200,{ok:true});
      }
      const item = parseStatTopic(await readBody(req), existing);
      await commit({...data,statTopics:data.statTopics.map(entry => entry.id === item.id ? item : entry)});
      return json(res,200,item);
    }

    /* Impor CSV data warga (petugas): kolom nik,nama,tanggal_lahir,
       jenis_kelamin,dusun,rt,rw,pekerjaan,pendidikan. NIK yang sudah
       terdaftar dilewati; baris gagal dilaporkan per baris. */
    if (method === 'POST' && path === '/api/residents/import') {
      requireAdmin(user);
      const body = await readBody(req);
      const csv = typeof body.csv === 'string' ? body.csv : '';
      if (!csv.trim()) problem(400,'Isi CSV kosong. Pilih berkas CSV terlebih dahulu.');
      if (csv.length > 600000) problem(413,'Berkas CSV terlalu besar. Bagi menjadi beberapa berkas.');
      const rows = parseCsv(csv);
      if (rows.length < 2) problem(400,'CSV harus berisi baris judul dan minimal satu baris data.');
      const header = rows[0].map(cell => cell.trim().toLowerCase().replace(/\s+/g,'_'));
      const col = name => header.indexOf(name);
      if (col('nik') < 0 || col('nama') < 0) problem(400,'Baris judul CSV wajib memuat kolom nik dan nama.');
      if (rows.length - 1 > 1000) problem(413,'Maksimal 1000 baris data per impor.');
      const existingNiks = new Set(data.residents.map(item => item.nik));
      const imported = [], duplicates = [], failed = [];
      const cell = (row, name) => { const i = col(name); return i >= 0 ? String(row[i] ?? '').trim() : ''; };
      rows.slice(1).forEach((row, index) => {
        const line = index + 2;
        if (!row.some(value => String(value).trim())) return;
        const nik = cell(row,'nik').replace(/\D/g,'');
        const name = cell(row,'nama');
        if (!/^\d{16}$/.test(nik)) { failed.push({line, reason:'NIK harus 16 digit angka.'}); return; }
        if (!name) { failed.push({line, reason:'Nama kosong.'}); return; }
        if (existingNiks.has(nik)) { duplicates.push({line, nik, name}); return; }
        const birthDate = cell(row,'tanggal_lahir');
        if (birthDate && !/^\d{4}-\d{2}-\d{2}$/.test(birthDate)) {
          failed.push({line, reason:'Tanggal lahir harus format YYYY-MM-DD.'}); return;
        }
        let gender = cell(row,'jenis_kelamin');
        if (/^(l|laki-laki|laki)$/i.test(gender)) gender = 'Laki-laki';
        else if (/^(p|perempuan)$/i.test(gender)) gender = 'Perempuan';
        else if (gender) { failed.push({line, reason:'Jenis kelamin harus Laki-laki atau Perempuan.'}); return; }
        const dusun = cell(row,'dusun').slice(0,80);
        const rtRaw = cell(row,'rt').replace(/\D/g,''), rwRaw = cell(row,'rw').replace(/\D/g,'');
        const rt = rtRaw ? rtRaw.padStart(3,'0') : '', rw = rwRaw ? rwRaw.padStart(3,'0') : '';
        imported.push(normalizeResident({
          nik, name:name.slice(0,160), birthDate, gender, dusun, rt, rw,
          address:[dusun, rt || rw ? 'RT '+(rt||'-')+'/RW '+(rw||'-') : ''].filter(Boolean).join(', '),
          job:cell(row,'pekerjaan').slice(0,80), education:cell(row,'pendidikan').slice(0,80),
          photo:'', birthPlace:''
        }));
        existingNiks.add(nik);
      });
      let dusun = data.dusun;
      for (const resident of imported) dusun = withDusun({dusun}, resident.dusun);
      if (imported.length) await commit({...data, residents:[...data.residents, ...imported], dusun});
      return json(res,200,{imported:imported.length, duplicates, failed,
        totalRows:rows.length-1});
    }
    /* Catatan pendataan kuesioner: daftar dan CRUD khusus petugas. */
    if (method === 'GET' && path === '/api/statistik/surveys') {
      requireAdmin(user);
      return json(res,200,{surveys:[...data.surveyRecords].sort((a,b) =>
        String(b.created).localeCompare(String(a.created))), options:surveyOptions});
    }
    if (method === 'POST' && path === '/api/statistik/surveys') {
      requireAdmin(user);
      const item = parseSurveyRecord(await readBody(req), null);
      await commit({...data, surveyRecords:[item, ...data.surveyRecords],
        dusun:withDusun(data, item.dusun)});
      return json(res,201,item);
    }
    const surveyMatch = path.match(/^\/api\/statistik\/surveys\/([a-f0-9-]+)(\/delete)?$/);
    if (method === 'POST' && surveyMatch) {
      requireAdmin(user);
      const existing = data.surveyRecords.find(item => item.id === surveyMatch[1]);
      if (!existing) problem(404,'Catatan pendataan tidak ditemukan.');
      if (surveyMatch[2]) {
        await commit({...data, surveyRecords:data.surveyRecords.filter(item => item.id !== existing.id)});
        return json(res,200,{ok:true});
      }
      const item = parseSurveyRecord(await readBody(req), existing);
      await commit({...data, surveyRecords:data.surveyRecords.map(entry => entry.id === item.id ? item : entry),
        dusun:withDusun(data, item.dusun)});
      return json(res,200,item);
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

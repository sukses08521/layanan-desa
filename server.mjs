import http from 'node:http';
import { readFileSync, writeFileSync, renameSync, mkdirSync } from 'node:fs';
import { randomUUID, randomBytes, scryptSync, timingSafeEqual, createHmac } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { networkInterfaces } from 'node:os';

const directory = new URL('./data/', import.meta.url);
const database = new URL('demo.json', directory);
const remoteConfigured = Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_KEY);
if (!remoteConfigured) mkdirSync(directory, {recursive:true});
const citizen = {nik:'0000000000000001', name:'Rina Pratama', address:'Dusun Melati, RT 002/RW 001'};
const services = [
  {id:'domisili', name:'Surat Keterangan Domisili', icon:'⌂', description:'Keterangan tempat tinggal warga', purposes:['Administrasi pekerjaan','Pendaftaran sekolah','Administrasi lainnya']},
  {id:'usaha', name:'Surat Keterangan Usaha', icon:'▣', description:'Keterangan usaha yang dijalankan warga', purposes:['Administrasi usaha','Pengajuan pembiayaan','Administrasi lainnya']},
  {id:'pengantar', name:'Surat Pengantar', icon:'↗', description:'Pengantar untuk keperluan administrasi', purposes:['Administrasi kependudukan','Pendaftaran sekolah','Administrasi lainnya']}
];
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
const seed = () => ({residents:[citizen], accounts:[account(citizen.nik,citizen.name,'warga','WargaDemo2026'),account('admin','Petugas Desa','admin','PetugasDemo2026')], requests:[]});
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
  data = await remoteLoad();
  if (!data) { data = seed(); await remoteSave(); }
  console.log('Penyimpanan: Supabase (permanen)');
} else {
  try { data = JSON.parse(readFileSync(database,'utf8')); }
  catch (error) {
    if (error.code !== 'ENOENT') throw error;
    data = seed();
    save(data);
  }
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
async function readBody(req) {
  if (!req.headers['content-type']?.startsWith('application/json')) problem(415,'Format permintaan harus JSON.');
  let raw = '';
  for await (const piece of req) {
    raw += piece;
    if (raw.length > 12000) problem(413,'Isian terlalu panjang.');
  }
  let body;
  try { body = JSON.parse(raw); } catch { problem(400,'Data tidak valid.'); }
  if (!body || typeof body !== 'object' || Array.isArray(body)) problem(400,'Data tidak valid.');
  return body;
}
function field(value,max=160) {
  return typeof value === 'string' ? value.trim().slice(0,max) : '';
}
function publicAccount(user) {
  return {nik:user.nik,name:user.name,role:user.role};
}
async function commit(next) { data = next; if (remote) await remoteSave(); else save(next); }
function requireAdmin(user) { if (user.role !== 'admin') problem(403,'Akses khusus petugas.'); }

async function handler(req,res) {
  res.setHeader('X-Content-Type-Options','nosniff');
  res.setHeader('Referrer-Policy','no-referrer');
  res.setHeader('Content-Security-Policy',"default-src 'self'; frame-ancestors 'none'; base-uri 'none'");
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
    if (method === 'POST' && path === '/api/login') {
      const body = await readBody(req);
      const clientIp = (req.headers['x-forwarded-for'] || '').split(',')[0].trim() || req.socket?.remoteAddress || 'unknown';
      const attemptKey = clientIp+'|'+field(body.nik);
      const attempt = loginAttempts.get(attemptKey);
      if (attempt && attempt.until > Date.now() && attempt.count >= 10) problem(429,'Terlalu banyak percobaan masuk. Coba lagi dalam 10 menit.');
      const user = data.accounts.find(item => item.nik === field(body.nik));
      const password = field(body.password,128);
      if (!user || !timingSafeEqual(passwordHash(password,user.salt),Buffer.from(user.hash,'hex'))) {
        const current = loginAttempts.get(attemptKey);
        loginAttempts.set(attemptKey,{count:(current && current.until > Date.now() ? current.count : 0)+1,until:Date.now()+10*60000});
        problem(401,'NIK atau kata sandi salah.');
      }
      loginAttempts.delete(attemptKey);
      return json(res,200,publicAccount(user),{'Set-Cookie':'sid='+signSession(user.nik)+'; '+cookie+'; Max-Age=28800'});
    }
    if (!user) problem(401,'Silakan masuk.');
    if (method === 'GET' && path === '/api/session') return json(res,200,{user:publicAccount(user),services});
    if (method === 'POST' && path === '/api/logout') {
      return json(res,200,{}, {'Set-Cookie':'sid=; '+cookie+'; Max-Age=0'});
    }
    if (method === 'GET' && path === '/api/requests') {
      return json(res,200,data.requests.filter(item => user.role === 'admin' || item.resident.nik === user.nik));
    }
    if (method === 'POST' && path === '/api/residents') {
      requireAdmin(user);
      const body = await readBody(req);
      const nik = field(body.nik);
      const name = field(body.name);
      const address = field(body.address);
      const password = field(body.password,128);
      if (!/^\d{16}$/.test(nik) || !name || !address || password.length < 8) problem(400,'Isi NIK 16 digit, nama, alamat, dan kata sandi minimal 8 karakter.');
      if (data.residents.some(item => item.nik === nik)) problem(409,'NIK sudah terdaftar.');
      await commit({...data,residents:[...data.residents,{nik,name,address}],accounts:[...data.accounts,account(nik,name,'warga',password)]});
      return json(res,201,{nik,name,address});
    }
    if (method === 'POST' && path === '/api/lookup') {
      requireAdmin(user);
      const body = await readBody(req);
      const resident = data.residents.find(item => item.nik === field(body.nik));
      if (!resident) problem(404,'NIK belum terdaftar. Daftarkan warga terlebih dahulu.');
      return json(res,200,resident);
    }
    if (method === 'POST' && path === '/api/requests') {
      const body = await readBody(req);
      const resident = data.residents.find(item => item.nik === (user.role === 'admin' ? field(body.nik) : user.nik));
      const service = services.find(item => item.id === body.service);
      const purpose = field(body.purpose);
      const business = field(body.business);
      if (!resident || !service?.purposes.includes(purpose)) problem(400,'Pilih warga, layanan, dan keperluan yang tersedia.');
      if (service.id === 'usaha' && !business) problem(400,'Nama usaha wajib diisi.');
      const key = field(body.key);
      if (!/^[a-zA-Z0-9-]{16,80}$/.test(key)) problem(400,'Identitas pengajuan tidak valid.');
      const previous = data.requests.find(item => item.key === key && item.submittedBy === user.nik);
      if (previous) return json(res,200,previous);
      const item = {id:randomUUID(),key,submittedBy:user.nik, resident, service:service.id, purpose,business:service.id === 'usaha' ? business : '',note:field(body.note,500),source:user.role === 'admin' ? 'Loket' : 'Android / Web',status:'pending',created:new Date().toISOString()};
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
      const year = new Intl.DateTimeFormat('id-ID',{year:'numeric',timeZone:'Asia/Jakarta'}).format(new Date(reviewed));
      const count = data.requests.filter(entry => entry.number?.endsWith('/'+year)).length+1;
      const updated = {...item,status:body.status,reason:body.status === 'rejected' ? reason : '',reviewed,number:body.status === 'approved' ? String(count).padStart(3,'0')+'/DEMO/'+year : null};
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

/* Layar monitoring antrian Bantuan untuk TV/monitor kantor desa.
   Data hanya dibaca dari endpoint petugas; halaman ini tidak menyimpan
   data antrian selain pilihan jenis bantuan dan pengaturan suara lokal. */

export function queueName(queue) {
  return String(queue?.resident?.name || '').trim();
}

export function buildCallText(queue) {
  if (!queue) return '';
  return 'Nomor Antrian ' + queue.number + ' atas nama ' + queueName(queue) +
    ' silahkan menuju ke Petugas Pelayanan';
}

export function callKey(queue) {
  if (!queue) return '';
  return [queue.id || '', queue.calledAt || '', queue.number || '', queueName(queue)].join('|');
}

export function shouldAnnounce(previousKey, queue) {
  const key = callKey(queue);
  return Boolean(key && key !== previousKey);
}

export function buildTickerText(summary) {
  const parts = [];
  const now = summary?.nowServing;
  const next = summary?.nextWaiting;
  if (now) {
    parts.push('SEDANG DIPANGGIL: Nomor Antrian ' + now.number +
      (queueName(now) ? ' atas nama ' + queueName(now) : ''));
  } else {
    parts.push('Belum ada nomor antrian yang dipanggil');
  }
  if (next) {
    parts.push('BERIKUTNYA: Nomor Antrian ' + next.number +
      (queueName(next) ? ' atas nama ' + queueName(next) : ''));
  }
  const waiting = (summary?.queues || [])
    .filter(item => item.status === 'menunggu' && item.id !== next?.id)
    .slice(0, 5);
  if (waiting.length) {
    parts.push('MENUNGGU: ' + waiting.map(item =>
      'Nomor ' + item.number + (queueName(item) ? ' ' + queueName(item) : '')).join(' • '));
  }
  return parts.join('   ✦   ') + '   ✦   ';
}

export function pickIndonesianVoice(voices) {
  const list = Array.isArray(voices) ? voices : [];
  return list.find(voice => /^id([-_]ID)?$/i.test(voice.lang || '')) ||
    list.find(voice => /^id[-_]/i.test(voice.lang || '')) ||
    list.find(voice => /indonesia|bahasa/i.test(voice.name || '')) ||
    null;
}

export function announceAudioUrl(queue, pitch = -12) {
  if (!queue) return '';
  return '/api/bantuan/announce-audio?number=' + encodeURIComponent(queue.number) +
    '&name=' + encodeURIComponent(queueName(queue)) +
    '&pitch=' + encodeURIComponent(pitch);
}

/* Pemanggil suara berurutan: panggilan diulang tanpa tumpang tindih.
   Suara dibuat server lewat endpoint announce-audio, jadi bunyinya
   sama di semua perangkat dan nama/nomor berapa pun langsung terbaca
   tanpa rekaman per nama. Bila endpoint gagal, speechSynthesis
   perangkat dipakai agar panggilan tidak hilang. Bila nomor baru
   dipanggil saat suara lama masih berjalan, suara lama dibatalkan
   dan nomor terbaru yang didahulukan. */
export function createAnnouncer({synth, createUtterance, getSettings, wait, createAudio} = {}) {
  let token = 0;
  let speaking = false;
  let currentAudio = null;
  const pause = wait || (ms => new Promise(resolve => setTimeout(resolve, ms)));

  function playServerAudio(queue, currentToken) {
    return new Promise(resolve => {
      if (!createAudio || currentToken !== token) return resolve(false);
      let audio;
      try {
        const pitchSetting = getSettings ? Number(getSettings().pitch ?? -12) : -12;
        audio = createAudio(announceAudioUrl(queue, pitchSetting));
      } catch {
        return resolve(false);
      }
      const settings = getSettings ? getSettings() : {};
      audio.volume = Math.min(1, Math.max(0, Number(settings.volume ?? 1)));
      audio.playbackRate = Math.min(1.2, Math.max(0.7, Number(settings.rate ?? 0.95)));
      if ('preservesPitch' in audio) audio.preservesPitch = true;
      currentAudio = audio;
      let settled = false;
      const done = ok => {
        if (settled) return;
        settled = true;
        if (currentAudio === audio) currentAudio = null;
        resolve(ok && currentToken === token);
      };
      audio.onended = () => done(true);
      audio.onerror = () => done(false);
      try {
        const played = audio.play();
        if (played && typeof played.catch === 'function') {
          played.catch(() => done(false));
        }
      } catch {
        done(false);
      }
    });
  }

  function speakOnce(text, currentToken) {
    return new Promise(resolve => {
      if (!synth || currentToken !== token) return resolve(false);
      const utterance = createUtterance(text);
      const settings = getSettings ? getSettings() : {};
      utterance.lang = 'id-ID';
      utterance.volume = Math.min(1, Math.max(0, Number(settings.volume ?? 1)));
      utterance.rate = Math.min(1.2, Math.max(0.7, Number(settings.rate ?? 0.95)));
      utterance.pitch = Math.min(1.2, Math.max(0.5, 1 + Number(settings.pitch ?? -12) / 100));
      const voice = pickIndonesianVoice(synth.getVoices ? synth.getVoices() : []);
      if (voice) utterance.voice = voice;
      let settled = false;
      const done = ok => {
        if (settled) return;
        settled = true;
        resolve(ok && currentToken === token);
      };
      utterance.onend = () => done(true);
      utterance.onerror = () => done(false);
      try {
        synth.speak(utterance);
      } catch {
        done(false);
      }
    });
  }

  return {
    get speaking() { return speaking; },
    cancel() {
      token += 1;
      speaking = false;
      if (currentAudio) {
        try { currentAudio.pause(); } catch { /* abaikan */ }
        currentAudio = null;
      }
      if (synth) synth.cancel();
    },
    async announce(queue, repeats = 2) {
      const text = buildCallText(queue);
      if (!text || (!synth && !createAudio)) return false;
      const currentToken = ++token;
      speaking = true;
      if (currentAudio) {
        try { currentAudio.pause(); } catch { /* abaikan */ }
        currentAudio = null;
      }
      if (synth) synth.cancel();
      let completed = false;
      let serverAudioFailed = !createAudio;
      try {
        for (let index = 0; index < repeats; index += 1) {
          if (currentToken !== token) break;
          completed = false;
          if (!completed && currentToken === token && !serverAudioFailed) {
            completed = await playServerAudio(queue, currentToken);
            if (!completed && currentToken === token) {
              // Endpoint audio gagal: sisa pengulangan memakai
              // speechSynthesis perangkat agar panggilan tidak hilang.
              serverAudioFailed = true;
              completed = await speakOnce(text, currentToken);
            }
          } else if (!completed && currentToken === token && serverAudioFailed) {
            completed = await speakOnce(text, currentToken);
          }
          if (!completed || currentToken !== token) break;
          if (index + 1 < repeats) await pause(700);
        }
        return completed && currentToken === token;
      } finally {
        if (currentToken === token) speaking = false;
      }
    }
  };
}

const POLL_MS = 3000;

function formatPickupDate(value) {
  if (!value) return 'tanggal pengambilan belum diatur';
  return new Intl.DateTimeFormat('id-ID', {
    weekday:'long', day:'numeric', month:'long', year:'numeric', timeZone:'UTC'
  }).format(new Date(value + 'T00:00:00Z'));
}

async function fetchJson(path) {
  const response = await fetch(path, {headers:{Accept:'application/json'}});
  const result = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw Object.assign(new Error(result.error || 'Server belum dapat dijangkau.'), {
      status:response.status
    });
  }
  return result;
}

function startMonitoring() {
  const el = id => document.querySelector('#' + id);
  const shell = document.querySelector('.monitor-shell');
  const denied = el('accessDenied');
  const typeSelect = el('typeSelect');
  const status = el('monitorStatus');
  const enableSound = el('enableSound');
  const recall = el('recall');
  const volume = el('volume');
  const rate = el('rate');
  const pitch = el('pitch');

  let types = [];
  let selectedTypeId = new URLSearchParams(location.search).get('typeId') ||
    localStorage.getItem('ld-monitoring-type') || '';
  let summary = null;
  let polling = false;
  let initialized = false;
  let lastCallKey = '';
  let soundEnabled = false;

  const synth = 'speechSynthesis' in window ? window.speechSynthesis : null;
  const announcer = createAnnouncer({
    synth,
    createUtterance:text => new SpeechSynthesisUtterance(text),
    createAudio:url => new Audio(url),
    getSettings:() => ({volume:Number(volume.value), rate:Number(rate.value), pitch:Number(pitch.value)})
  });
  if (synth && 'onvoiceschanged' in synth) {
    synth.onvoiceschanged = () => pickIndonesianVoice(synth.getVoices());
  }

  function setStatus(message, isError = false) {
    status.textContent = message;
    status.classList.toggle('error', isError);
  }

  function updateClock() {
    const now = new Date();
    el('clockTime').textContent = new Intl.DateTimeFormat('id-ID', {
      hour:'2-digit', minute:'2-digit', second:'2-digit', hour12:false,
      timeZone:'Asia/Jakarta'
    }).format(now).replaceAll('.', ':') + ' WIB';
    el('clockDate').textContent = new Intl.DateTimeFormat('id-ID', {
      weekday:'long', day:'numeric', month:'long', year:'numeric',
      timeZone:'Asia/Jakarta'
    }).format(now);
  }

  function renderSummary() {
    const now = summary?.nowServing || null;
    const next = summary?.nextWaiting || null;
    const type = summary?.type || types.find(item => item.id === selectedTypeId);
    el('nowNumber').textContent = now ? String(now.number) : '—';
    el('nowName').textContent = now ? (queueName(now) || 'Warga penerima') :
      'Belum ada nomor dipanggil';
    el('nowMeta').textContent = type
      ? type.name + ' · ' + formatPickupDate(type.pickupDate) +
        (now?.estimatedTime ? ' · perkiraan ' + now.estimatedTime + ' WIB' : '')
      : 'Menunggu data antrian.';
    el('nextNumber').textContent = next ? String(next.number) : '—';
    el('nextName').textContent = next ? (queueName(next) || 'Warga penerima') :
      'Belum ada antrian menunggu';
    el('nextMeta').textContent = next
      ? 'Perkiraan ' + (next.estimatedTime || '—') + ' WIB'
      : 'Antrian berikutnya akan tampil di sini.';
    el('countWaiting').textContent = String(summary?.counts?.menunggu || 0);
    el('countDone').textContent = String(summary?.counts?.selesai || 0);
    el('countTotal').textContent = String(summary?.counts?.total || 0);
    recall.disabled = !now;

    const ticker = buildTickerText(summary);
    if (el('tickerText').textContent !== ticker) {
      el('tickerText').textContent = ticker;
      el('tickerTextCopy').textContent = ticker;
      const seconds = Math.min(60, Math.max(18, ticker.length / 7));
      el('tickerTrack').style.setProperty('--ticker-duration', seconds + 's');
    }
  }

  async function announceCurrent() {
    const now = summary?.nowServing;
    if (!now) return;
    lastCallKey = callKey(now);
    setStatus('Memanggil nomor ' + now.number + '…');
    const ok = await announcer.announce(now, 2);
    if (ok) setStatus('Suara aktif · terhubung');
  }

  async function poll() {
    if (polling || !selectedTypeId) return;
    polling = true;
    try {
      const fresh = await fetchJson('/api/bantuan/queue-status?typeId=' +
        encodeURIComponent(selectedTypeId));
      summary = fresh;
      renderSummary();
      const now = fresh.nowServing;
      if (!initialized) {
        initialized = true;
        lastCallKey = callKey(now);
        // Bila petugas mengaktifkan suara sebelum data pertama tiba,
        // nomor yang sedang dipanggil langsung diumumkan.
        if (soundEnabled && now) await announceCurrent();
      } else if (soundEnabled && shouldAnnounce(lastCallKey, now)) {
        await announceCurrent();
      } else {
        // Tanpa suara aktif, tetap catat nomor terbaru agar pengaktifan
        // suara berikutnya mengumumkan nomor yang sedang tampil.
        lastCallKey = callKey(now);
      }
      if (!announcer.speaking) {
        setStatus(soundEnabled ? 'Suara aktif · terhubung' :
          'Terhubung · klik Aktifkan suara untuk pemanggil audio');
      }
    } catch (error) {
      if (error.status === 401) {
        location.replace('/');
        return;
      }
      if (error.status === 403) {
        shell.hidden = true;
        denied.hidden = false;
        return;
      }
      if (error.status === 404) {
        await loadTypes().catch(() => {});
      }
      setStatus('Koneksi terputus, mencoba lagi…', true);
    } finally {
      polling = false;
    }
  }

  async function loadTypes() {
    const bantuan = await fetchJson('/api/bantuan');
    types = bantuan.types || [];
    if (!types.some(item => item.id === selectedTypeId)) {
      selectedTypeId = types[0]?.id || '';
    }
    typeSelect.replaceChildren(...types.map(item => {
      const option = document.createElement('option');
      option.value = item.id;
      option.textContent = item.name;
      option.selected = item.id === selectedTypeId;
      return option;
    }));
    typeSelect.disabled = types.length <= 1;
    if (selectedTypeId) localStorage.setItem('ld-monitoring-type', selectedTypeId);
    if (!types.length) setStatus('Belum ada jenis bantuan.', true);
  }

  typeSelect.addEventListener('change', async () => {
    selectedTypeId = typeSelect.value;
    localStorage.setItem('ld-monitoring-type', selectedTypeId);
    initialized = false;
    lastCallKey = '';
    summary = null;
    announcer.cancel();
    renderSummary();
    await poll();
  });

  enableSound.addEventListener('click', async () => {
    soundEnabled = true;
    enableSound.textContent = 'Suara aktif';
    enableSound.disabled = true;
    if (synth) pickIndonesianVoice(synth.getVoices());
    if (summary?.nowServing) await announceCurrent();
    else setStatus('Suara aktif · menunggu nomor dipanggil');
  });

  recall.addEventListener('click', async () => {
    if (!summary?.nowServing) return;
    soundEnabled = true;
    enableSound.textContent = 'Suara aktif';
    enableSound.disabled = true;
    await announceCurrent();
  });

  el('fullscreen').addEventListener('click', async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch {
      setStatus('Layar penuh tidak tersedia di browser ini.', true);
    }
  });

  async function init() {
    updateClock();
    setInterval(updateClock, 1000);
    try {
      const session = await fetchJson('/api/session');
      if (session.user?.role !== 'admin') {
        shell.hidden = true;
        denied.hidden = false;
        return;
      }
      el('villageName').textContent = session.profile?.name || 'Layanan Desa';
      if (session.profile?.logo) el('villageLogo').src = session.profile.logo;
      document.title = 'Monitoring Antrian Bantuan — ' +
        (session.profile?.name || 'Layanan Desa');
      await loadTypes();
      renderSummary();
      await poll();
      setInterval(poll, POLL_MS);
    } catch (error) {
      if (error.status === 401) location.replace('/');
      else if (error.status === 403) {
        shell.hidden = true;
        denied.hidden = false;
      } else setStatus('Server belum dapat dijangkau, muat ulang halaman.', true);
    }
  }

  init();
}

if (typeof document !== 'undefined') startMonitoring();

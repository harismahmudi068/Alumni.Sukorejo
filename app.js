const URL_DB = 'https://wyxpvhhopqqegbdghcmn.supabase.co';
// Kunci publishable aman di kode; data dilindungi aturan akses (RLS) di database.
const db = supabase.createClient(URL_DB, 'sb_publishable_wvE7FVi2fIMYoKz-pE6f1A_E6HMNK_v');
const app = document.getElementById('app');
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const fotoUrl = (p) => `${URL_DB}/storage/v1/object/public/foto/${esc(p)}`;
const nomor = (s) => s.replace(/\D/g, '').replace(/^62/, '0');

function tampil(judul, sub, isi, lebar) {
  app.innerHTML = `<header><h1>${judul}</h1><p>${sub}</p></header><main class="${lebar ? 'lebar' : ''}">${isi}</main>`;
  scrollTo(0, 0);
}
const input = (id, label, attr = '') => `<label>${label}<input id="${id}" name="${id}" required ${attr}></label>`;
const baris = (data) => `<dl>${data.map(([a, b]) => `<div><dt>${a}</dt><dd>${esc(b)}</dd></div>`).join('')}</dl>`;
const kembali = '<a class="btn garis" href="#">Kembali ke beranda</a>';

function kirimForm(aksi) {
  const form = app.querySelector('form');
  form.onsubmit = async (e) => {
    e.preventDefault();
    const tombol = form.querySelector('button');
    tombol.disabled = true;
    $('pesan').textContent = 'Memproses...';
    try { await aksi(); }
    catch (err) { if ($('pesan')) $('pesan').textContent = 'Gagal: ' + err.message; }
    tombol.disabled = false;
  };
}


// Data wilayah administratif Indonesia (data statis bertingkat dari Valtera).
const WILAYAH_API = 'https://cdn.jsdelivr.net/gh/danikz/valtera-indonesia-regions@latest/dist/api';
const cacheWilayah = new Map();
async function wilayah(path) {
  if (!cacheWilayah.has(path)) cacheWilayah.set(path, fetch(WILAYAH_API + '/' + path).then(r => {
    if (!r.ok) throw new Error('Data wilayah belum dapat dimuat'); return r.json();
  }));
  return cacheWilayah.get(path);
}
let daftarKabupaten = [];
async function semuaKabupaten() {
  if (daftarKabupaten.length) return daftarKabupaten;
  const prov = await wilayah('provinces.json');
  const bagian = await Promise.all(prov.map(p => wilayah('regencies/' + p.code + '.json').catch(() => [])));
  daftarKabupaten = bagian.flat().map(x => ({...x, label:x.name}));
  // Tambahan enam kabupaten/kota Papua Barat Daya pada struktur 38 provinsi.
  daftarKabupaten.push(
    {code:'9601',province_code:'96',name:'Kab. Sorong',label:'Kab. Sorong'},
    {code:'9602',province_code:'96',name:'Kab. Sorong Selatan',label:'Kab. Sorong Selatan'},
    {code:'9603',province_code:'96',name:'Kab. Raja Ampat',label:'Kab. Raja Ampat'},
    {code:'9604',province_code:'96',name:'Kab. Tambrauw',label:'Kab. Tambrauw'},
    {code:'9605',province_code:'96',name:'Kab. Maybrat',label:'Kab. Maybrat'},
    {code:'9671',province_code:'96',name:'Kota Sorong',label:'Kota Sorong'}
  );
  return daftarKabupaten;
}
function combo(id, label, placeholder = 'Ketik untuk mencari...') {
  return `<label>${label}<div class="combo"><input id="${id}" name="${id}" autocomplete="off" placeholder="${placeholder}" required><div class="combo-list" id="${id}_opsi" hidden></div></div></label>`;
}
function pasangCombo(id, ambil, pilih) {
  const el = $(id), box = $(id + '_opsi');
  if (!el || !box) return;
  let hasil = [];
  const render = async () => {
    const q = el.value.trim().toLocaleLowerCase('id');
    try {
      const items = await ambil();
      hasil = items.filter(x => (x.label || x.name || x).toLocaleLowerCase('id').includes(q)).slice(0, 40);
      box.innerHTML = hasil.map((x,i) => `<button type="button" data-i="${i}">${esc(x.label || x.name || x)}</button>`).join('') || '<span class="combo-kosong">Tidak ditemukan. Anda tetap bisa mengetik.</span>';
      box.hidden = false;
    } catch (e) { box.innerHTML = '<span class="combo-kosong">Data belum tersedia. Silakan ketik manual.</span>'; box.hidden = false; }
  };
  el.addEventListener('focus', render); el.addEventListener('input', render);
  box.addEventListener('click', e => {
    const b = e.target.closest('button[data-i]'); if (!b) return;
    const x = hasil[+b.dataset.i], v = x.label || x.name || x;
    el.value = v; box.hidden = true; el.dataset.kode = x.code || '';
    if (pilih) pilih(x);
  });
  document.addEventListener('click', e => { if (!el.parentElement.contains(e.target)) box.hidden = true; });
}
function pasangWilayah() {
  pasangCombo('tempat_lahir', async () => (await semuaKabupaten()).map(x => ({...x,label:x.name})));
  let kab = null, kec = null;
  pasangCombo('kabupaten', async () => semuaKabupaten(), x => {
    kab = x; kec = null; $('kecamatan').value = ''; $('desa').value = '';
  });
  pasangCombo('kecamatan', async () => {
    if (!kab) return [];
    return (await wilayah('districts/' + kab.code + '.json')).map(x => ({...x,label:x.name}));
  }, x => { kec = x; $('desa').value = ''; });
  pasangCombo('desa', async () => {
    if (!kec) return [];
    return (await wilayah('villages/' + kec.code + '.json')).map(x => ({...x,label:x.name}));
  });
  pasangCombo('dusun', async () => []);
}
function tambahAsrama(nama = '') {
  const wrap = $('daftar-asrama'); if (!wrap) return;
  const id = crypto.randomUUID();
  const el = document.createElement('div'); el.className = 'asrama-row'; el.dataset.id = id;
  el.innerHTML = `<label>Nama asrama<input class="nama-asrama" maxlength="100" required value="${esc(nama)}" placeholder="Contoh: B10"></label><button type="button" class="hapus-asrama" aria-label="Hapus riwayat">×</button>`;
  el.querySelector('.hapus-asrama').onclick = () => { if (wrap.children.length > 1) el.remove(); };
  wrap.append(el);
}
function salinNomor(no, tombol) {
  const hasil = nomor(String(no || '')).replace(/^0/, '');
  navigator.clipboard.writeText(hasil).then(() => {
    const lama = tombol.textContent; tombol.textContent = 'Tersalin'; setTimeout(() => tombol.textContent = lama, 1200);
  }).catch(() => alert('Tidak dapat menyalin nomor.'));
}

function beranda() {
  tampil('Alumni Sukorejo', 'Pendataan alumni dan anggota IKSASS',
    `<section class="kartu"><p>Sambung silaturahmi antar alumni. Daftarkan diri Anda atau cari data dengan nama lengkap.</p>
     <a class="btn" href="#cari">Cari alumni</a><a class="btn garis" href="#daftar">Daftar sebagai alumni</a></section>
     <a class="pesan" href="#admin">Masuk sebagai admin</a>`);
}

function cari() {
  tampil('Cari Alumni', 'Ketik nama lengkap',
    `<form class="kartu">${input('nama', 'Nama lengkap')}<div id="tambahan"></div>
     <button class="btn">Cari</button><p class="pesan" id="pesan" role="status"></p></form><div id="hasil"></div>${kembali}`);
  $('nama').oninput = () => { $('tambahan').innerHTML = ''; $('hasil').innerHTML = ''; };
  kirimForm(async () => {
    $('hasil').innerHTML = '';
    const { data, error } = await db.rpc('cari_alumni', {
      p_nama: $('nama').value, p_wa: $('wa')?.value || null, p_alamat: $('alamat')?.value || null });
    if (error) throw error;
    const teks = { kosong: 'Data tidak ditemukan. Periksa ejaan nama lengkap.',
      ganda: 'Ada lebih dari 1 data. Isi nomor WhatsApp atau alamat.',
      tidak_cocok: 'Nomor WhatsApp atau alamat tidak cocok.', ok: '' };
    $('pesan').textContent = teks[data.status];
    if (data.status === 'ganda' && !$('wa')) {
      $('tambahan').innerHTML = '<label>Nomor WhatsApp<input id="wa" type="tel"></label><p class="pesan">atau</p><label>Alamat / domisili<input id="alamat"></label>';
    }
    if (data.status !== 'ok') return;
    const a = data.data;
    $('hasil').innerHTML = `<section class="kartu"><img class="foto" alt="Foto ${esc(a.nama)}" src="${fotoUrl(a.foto_path)}"><h2>${esc(a.nama)}</h2>` +
      baris([['Tempat lahir', a.tempat_lahir], ['Tanggal lahir', a.tanggal_lahir], ['Domisili', a.alamat], ['Tahun mondok', a.tahun_mondok], ['Tahun berhenti', a.tahun_berhenti],
        ['Rayon IKSASS', a.rayon], ['Sub rayon IKSASS', a.sub_rayon]]) + `<p><button class="btn garis" id="detail-alumni">Detail</button> <button type="button" class="btn garis" id="salin-cari">Salin nomor</button></p><div id="detail-lengkap" hidden>${baris([['WhatsApp',a.whatsapp],['Riwayat asrama',(a.riwayat_asrama||[]).map(x=>x.nama).join(', ') || a.asrama]])}</div></section>`;
    $('detail-alumni').onclick = () => { const d=$('detail-lengkap'); d.hidden=!d.hidden; $('detail-alumni').textContent=d.hidden?'Detail':'Tutup detail'; };
    $('salin-cari').onclick = e => salinNomor(a.whatsapp,e.currentTarget);
  });
}

// Potong foto ke rasio 4x6 dan perkecil sebelum diunggah
async function siapkanFoto(file) {
  const img = await createImageBitmap(file);
  const c = Object.assign(document.createElement('canvas'), { width: 600, height: 900 });
  const s = Math.max(600 / img.width, 900 / img.height);
  c.getContext('2d').drawImage(img, (600 - img.width * s) / 2, (900 - img.height * s) / 2, img.width * s, img.height * s);
  return new Promise((r) => c.toBlob(r, 'image/jpeg', 0.85));
}

function daftar() {
  const tahun = 'type="number" min="1900" max="2100"';
  tampil('Daftar Alumni', 'Lengkapi data diri Anda',
    `<form class="kartu"><h2>Foto 4×6</h2><label>Bebas formal atau informal<input id="foto" type="file" accept="image/*" required></label>
     <h2>Data diri</h2>${input('nama', 'Nama lengkap', 'minlength="3" maxlength="120"')}
     ${combo('tempat_lahir', 'Tempat lahir (Kabupaten/Kota)')}
     ${input('tanggal_lahir', 'Tanggal lahir', 'type="date"')}
     <h2>Domisili saat ini</h2><p class="pesan">Isi dari pilihan D ke A agar daftar wilayah tersaring sesuai tingkat administrasi.</p><div class="wilayah-kartu"><div class="wilayah-item"><h3>A. Dusun</h3>${combo('dusun','Dusun (bisa diketik manual)')}</div><div class="wilayah-item"><h3>B. Desa / Kelurahan</h3>${combo('desa','Desa / Kelurahan')}</div><div class="wilayah-item"><h3>C. Kecamatan</h3>${combo('kecamatan','Kecamatan')}</div><div class="wilayah-item"><h3>D. Kabupaten / Kota</h3>${combo('kabupaten','Kabupaten / Kota')}</div></div>
     ${input('whatsapp', 'Nomor WhatsApp', 'type="tel" placeholder="08xxx / 62xxx / +62xxx"')}
     <h2>Riwayat mondok dan IKSASS</h2>${input('tahun_mondok', 'Tahun mondok', tahun)}${input('tahun_berhenti', 'Tahun berhenti', tahun)}
     <div class="judul-tambah"><h2>Riwayat asrama</h2><button type="button" id="tambah-asrama" class="btn garis">＋ Tambah</button></div><div id="daftar-asrama"></div>
     ${input('rayon', 'Rayon IKSASS', 'maxlength="100"')}${input('sub_rayon', 'Sub rayon IKSASS', 'maxlength="100"')}
     <label><span><input type="checkbox" required style="width:auto;height:auto"> Saya setuju data ini disimpan. Nama, foto, domisili, dan riwayat mondok dapat dilihat orang yang mencari nama saya.</span></label>
     <button class="btn">Kirim data</button><p class="pesan" id="pesan" role="status"></p></form>${kembali}`);
  tambahAsrama(); $('tambah-asrama').onclick = () => tambahAsrama();
  pasangWilayah();
  kirimForm(async () => {
    const d = Object.fromEntries(new FormData(app.querySelector('form')));
    for (const k in d) d[k] = d[k].trim();
    d.whatsapp = nomor(d.whatsapp);
    if (!/^0\d{8,14}$/.test(d.whatsapp)) throw new Error('nomor WhatsApp tidak valid');
    if (+d.tahun_berhenti < +d.tahun_mondok) throw new Error('tahun berhenti lebih awal dari tahun mondok');
    d.alamat = [d.dusun,d.desa,d.kecamatan,d.kabupaten].filter(Boolean).join(', ');
    for (const k of ['kabupaten','kecamatan','desa','dusun']) delete d[k];
    d.riwayat_asrama = [...app.querySelectorAll('.nama-asrama')].map(x => ({id:crypto.randomUUID(),nama:x.value.trim()})).filter(x => x.nama);
    if (!d.riwayat_asrama.length) throw new Error('isi minimal satu riwayat asrama');
    d.asrama = d.riwayat_asrama.map(x => x.nama).join(', ');
    d.foto_path = crypto.randomUUID() + '.jpg';
    const up = await db.storage.from('foto').upload(d.foto_path, await siapkanFoto($('foto').files[0]), { contentType: 'image/jpeg' });
    if (up.error) throw up.error;
    const { error } = await db.from('alumni').insert(d);
    if (error) throw error;
    tampil('Terima kasih', 'Data Anda sudah tersimpan', kembali);
  });
}

async function admin() {
  const { data: { session } } = await db.auth.getSession();
  if (location.hash !== '#admin') return;
  if (!session) {
    tampil('Masuk Admin', 'Khusus pengurus',
      `<form class="kartu">${input('user', 'Username', 'autocapitalize="none" autocomplete="username"')}${input('sandi', 'Kata sandi', 'type="password"')}
       <button class="btn">Masuk</button><p class="pesan" id="pesan" role="status"></p></form>${kembali}`);
    return kirimForm(async () => {
      // Supabase butuh email, jadi username dilengkapi otomatis
      const u = $('user').value.trim().toLowerCase();
      const { error } = await db.auth.signInWithPassword({ email: u.includes('@') ? u : `${u}@alumni.invalid`, password: $('sandi').value });
      if (error) throw new Error('username atau kata sandi salah');
      await admin();
    });
  }
  const keluar = '<button class="btn garis" id="keluar">Keluar</button>';
  const pasangKeluar = () => { $('keluar').onclick = async () => { await db.auth.signOut(); admin(); }; };
  const cek = await db.rpc('is_admin');
  let semua = [], error = cek.error;
  for (let i = 0; !error && cek.data; i += 1000) {
    const r = await db.from('alumni').select('*').order('nama').order('id').range(i, i + 999);
    error = r.error;
    semua = semua.concat(r.data || []);
    if (!r.data || r.data.length < 1000) break;
  }
  if (location.hash !== '#admin') return;
  if (error || !cek.data) {
    tampil('Tidak bisa membuka data', error ? esc(error.message) : 'Akun ini belum terdaftar sebagai admin', keluar);
    return pasangKeluar();
  }
  const opsi = (k) => [...new Set(semua.map((a) => a[k]))].sort().map((v) => `<option>${esc(v)}</option>`).join('');
  tampil('Data Alumni', `Total ${semua.length} alumni`,
    `<section class="kartu"><div class="saring"><input id="q" aria-label="Cari nama" placeholder="Cari nama alumni">
     <input id="fr" aria-label="Rayon" placeholder="Filter rayon"><input id="ft" aria-label="Tahun mondok" placeholder="Filter tahun mondok"></div>
     <div class="geser"><table><thead><tr>${['Foto', 'Nama', 'Tempat, tgl lahir', 'Domisili', 'Mondok', 'WhatsApp', 'Asrama', 'Rayon', 'Sub rayon'].map((t) => `<th>${t}</th>`).join('')}</tr></thead><tbody id="isi"></tbody></table></div></section>${keluar}`, true);
  const saring = () => {
    const q = $('q').value.toLowerCase();
    $('isi').innerHTML = semua.filter((a) => a.nama.toLowerCase().includes(q) && (! $('fr').value || (a.rayon || '').toLowerCase().includes($('fr').value.toLowerCase())) && (! $('ft').value || String(a.tahun_mondok).includes($('ft').value)))
      .map((a) => `<tr><td><a href="${fotoUrl(a.foto_path)}" target="_blank" rel="noopener"><img loading="lazy" alt="Foto ${esc(a.nama)}" src="${fotoUrl(a.foto_path)}"></a></td><td><b>${esc(a.nama)}</b></td><td>${esc(a.tempat_lahir)}, ${esc(a.tanggal_lahir)}</td><td>${esc(a.alamat)}</td><td>${a.tahun_mondok}–${a.tahun_berhenti}</td><td><a href="https://wa.me/62${esc(a.whatsapp.slice(1))}" target="_blank" rel="noopener">${esc(a.whatsapp)}</a> <button type="button" class="salin" data-nomor="${esc(a.whatsapp)}" title="Salin nomor">⧉</button></td><td>${esc((a.riwayat_asrama||[]).map(x=>x.nama).join(', ') || a.asrama)}</td><td>${esc(a.rayon)}</td><td>${esc(a.sub_rayon)}</td></tr>`).join('') || '<tr><td colspan="9">Belum ada data.</td></tr>';
  };
  $('q').oninput = $('fr').oninput = $('ft').oninput = saring;
  saring();
  $('isi').addEventListener('click',e=>{const b=e.target.closest('[data-nomor]');if(b)salinNomor(b.dataset.nomor,b);});
  pasangKeluar();
}

const rute = () => ({ '#cari': cari, '#daftar': daftar, '#admin': admin }[location.hash] || beranda)();
addEventListener('hashchange', rute);
rute();

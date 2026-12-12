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
      baris([['Domisili', a.alamat], ['Tahun mondok', a.tahun_mondok], ['Tahun berhenti', a.tahun_berhenti],
        ['Riwayat asrama', a.asrama], ['Rayon IKSASS', a.rayon], ['Sub rayon IKSASS', a.sub_rayon]]) + '</section>';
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
     <h2>Data diri</h2>${input('nama', 'Nama lengkap', 'minlength="3" maxlength="120"')}${input('tempat_lahir', 'Tempat lahir', 'maxlength="80"')}
     ${input('tanggal_lahir', 'Tanggal lahir', 'type="date"')}${input('alamat', 'Alamat / domisili saat ini', 'maxlength="300"')}${input('whatsapp', 'Nomor WhatsApp', 'type="tel"')}
     <h2>Riwayat mondok dan IKSASS</h2>${input('tahun_mondok', 'Tahun mondok', tahun)}${input('tahun_berhenti', 'Tahun berhenti', tahun)}
     ${input('asrama', 'Riwayat asrama', 'maxlength="300"')}${input('rayon', 'Rayon IKSASS', 'maxlength="100"')}${input('sub_rayon', 'Sub rayon IKSASS', 'maxlength="100"')}
     <label><span><input type="checkbox" required style="width:auto;height:auto"> Saya setuju data ini disimpan. Nama, foto, domisili, dan riwayat mondok dapat dilihat orang yang mencari nama saya.</span></label>
     <button class="btn">Kirim data</button><p class="pesan" id="pesan" role="status"></p></form>${kembali}`);
  kirimForm(async () => {
    const d = Object.fromEntries(new FormData(app.querySelector('form')));
    for (const k in d) d[k] = d[k].trim();
    d.whatsapp = nomor(d.whatsapp);
    if (!/^0\d{8,14}$/.test(d.whatsapp)) throw new Error('nomor WhatsApp tidak valid');
    if (+d.tahun_berhenti < +d.tahun_mondok) throw new Error('tahun berhenti lebih awal dari tahun mondok');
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
     <select id="fr" aria-label="Rayon"><option value="">Semua rayon</option>${opsi('rayon')}</select>
     <select id="ft" aria-label="Tahun mondok"><option value="">Semua tahun mondok</option>${opsi('tahun_mondok')}</select></div>
     <div class="geser"><table><thead><tr>${['Foto', 'Nama', 'Tempat, tgl lahir', 'Domisili', 'Mondok', 'WhatsApp', 'Asrama', 'Rayon', 'Sub rayon'].map((t) => `<th>${t}</th>`).join('')}</tr></thead><tbody id="isi"></tbody></table></div></section>${keluar}`, true);
  const saring = () => {
    const q = $('q').value.toLowerCase();
    $('isi').innerHTML = semua.filter((a) => a.nama.toLowerCase().includes(q) && (!$('fr').value || a.rayon === $('fr').value) && (!$('ft').value || String(a.tahun_mondok) === $('ft').value))
      .map((a) => `<tr><td><a href="${fotoUrl(a.foto_path)}" target="_blank" rel="noopener"><img loading="lazy" alt="Foto ${esc(a.nama)}" src="${fotoUrl(a.foto_path)}"></a></td><td><b>${esc(a.nama)}</b></td><td>${esc(a.tempat_lahir)}, ${esc(a.tanggal_lahir)}</td><td>${esc(a.alamat)}</td><td>${a.tahun_mondok}–${a.tahun_berhenti}</td><td><a href="https://wa.me/62${esc(a.whatsapp.slice(1))}" target="_blank" rel="noopener">${esc(a.whatsapp)}</a></td><td>${esc(a.asrama)}</td><td>${esc(a.rayon)}</td><td>${esc(a.sub_rayon)}</td></tr>`).join('') || '<tr><td colspan="9">Belum ada data.</td></tr>';
  };
  $('q').oninput = $('fr').onchange = $('ft').onchange = saring;
  saring();
  pasangKeluar();
}

const rute = () => ({ '#cari': cari, '#daftar': daftar, '#admin': admin }[location.hash] || beranda)();
addEventListener('hashchange', rute);
rute();

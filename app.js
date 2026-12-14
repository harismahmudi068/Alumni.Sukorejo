const URL_DB = 'https://wyxpvhhopqqegbdghcmn.supabase.co';
// Kunci publishable aman di kode; data dilindungi aturan akses (RLS) di database.
const db = supabase.createClient(URL_DB, 'sb_publishable_wvE7FVi2fIMYoKz-pE6f1A_E6HMNK_v');
const app = document.getElementById('app');
let pageController = new AbortController();
const wilayahCache = new Map();
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const fotoUrl = (p) => `${URL_DB}/storage/v1/object/public/foto/${esc(p)}`;
const nomor = (s) => String(s || '').replace(/\D/g, '').replace(/^62/, '0');
const normalisasiNomorWA = s => { let d=String(s||'').replace(/\D/g,''); if(d.startsWith('62')) d=d.slice(2); if(d.startsWith('0')) d=d.slice(1); return d; };
const formatNomor = (s) => { const d=nomor(String(s||'')); return d.length>8 ? [d.slice(0,4),d.slice(4,8),d.slice(8)].filter(Boolean).join('-') : d; };
const formatTanggal = (s) => { if(!s)return '—'; const m=String(s).match(/^(\d{4})-(\d{2})-(\d{2})/); const d=m?new Date(+m[1],+m[2]-1,+m[3]):new Date(s); return Number.isNaN(d.getTime())?s:new Intl.DateTimeFormat('id-ID',{weekday:'long',day:'2-digit',month:'long',year:'numeric'}).format(d); };
const dataAlamat = (s, a = {}) => {
  const bagian=String(s||'').split(',').map(x=>x.trim()).filter(Boolean);
  const bersihkanKabupaten = v => String(v||'').replace(/^(kabupaten|kota)\s+/i,'').trim();
  return [
    ['Dusun',String(a.domisili_dusun || (bagian.length>=4?bagian[0]:'' )).trim()],
    ['Desa',String(a.desa || (bagian.length>=3?bagian[bagian.length-3]:'' )).trim()],
    ['Kecamatan',String(a.kecamatan || (bagian.length>=2?bagian[bagian.length-2]:'' )).trim()],
    ['Kabupaten',bersihkanKabupaten(a.kabupaten || (bagian.length?bagian[bagian.length-1]:''))]
  ];
};
const barisAlamat = (s,a={}) => '<dl class="detail-data"><div class="baris-alamat"><dt>Alamat</dt><dd class="alamat-detail">'+dataAlamat(s,a).map(([label,nilai])=>'<span class="alamat-label">'+label+'</span><span class="alamat-titik">:</span><span class="alamat-isi">'+esc(nilai||'—')+'</span>').join('')+'</dd></div></dl>';
function tampil(judul, sub, isi, lebar, adminLogout = false) {
  const tombolBeranda = (adminLogout || judul === 'IKSASS Sub Rayon Jelbuk') ? '' : `<a class="home-back" href="#" aria-label="Kembali ke beranda" title="Kembali ke beranda"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/></svg></a>`;
  const tombolKeluarAdmin = adminLogout ? `<button class="admin-logout" id="keluar" type="button" aria-label="Keluar" title="Keluar"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 17l5-5-5-5M15 12H3"/><path d="M12 3h6a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-6"/></svg></button>` : '';
  pageController.abort();
  pageController = new AbortController();
  document.body.classList.toggle('halaman-dashboard', judul === 'IKSASS Sub Rayon Jelbuk');
  if (judul !== 'IKSASS Sub Rayon Jelbuk') document.body.style.removeProperty('--dashboard-bg');
  app.innerHTML = `<header>${tombolBeranda}${tombolKeluarAdmin}<h1>${judul}</h1><p>${sub}</p></header><main class="${lebar ? 'lebar' : ''}">${isi}</main>`;
  scrollTo(0, 0);
}
const input = (id, label, attr = '') => `<label>${label}<input id="${id}" name="${id}" required ${attr}></label>`;
const baris = (data) => `<dl>${data.map(([a, b]) => `<div><dt>${a}</dt><dd>${esc(b)}</dd></div>`).join('')}</dl>`;
const kembali = '';

function kirimForm(aksi) {
  const form = app.querySelector('form');
  form.onsubmit = async (e) => {
    e.preventDefault();
    const tombol = form.querySelector('button');
    const teksAwal = tombol.textContent;
    tombol.disabled = true;
    tombol.classList.add('sedang-memuat');
    tombol.setAttribute('aria-busy', 'true');
    $('pesan').textContent = 'Memproses...';
    try { await aksi(); }
    catch (err) { if ($('pesan')) $('pesan').textContent = 'Gagal: ' + err.message; }
    finally {
      tombol.disabled = false;
      tombol.classList.remove('sedang-memuat');
      tombol.removeAttribute('aria-busy');
      if (tombol.isConnected) tombol.textContent = teksAwal;
    }
  };
}


// Data wilayah dibaca langsung dari tabel referensi Supabase; setiap tingkat dimuat sesuai pilihan induknya.
async function ambilWilayah(tabel, kolomInduk, idInduk, kolomTambahan = '') {
  if (kolomInduk && !idInduk) return [];
  const key=JSON.stringify([tabel,kolomInduk||'',idInduk||'',kolomTambahan||'']);
  if(wilayahCache.has(key)) return wilayahCache.get(key);
  const request=(async()=>{
    let q = db.from(tabel).select(kolomTambahan ? 'id,nama,' + kolomTambahan : 'id,nama').order('nama');
    if (kolomInduk) q = q.eq(kolomInduk, idInduk);
    const { data, error } = await q;
    if (error) throw error;
    return (data || []).map(x => ({...x, code:x.id, label:x.nama}));
  })();
  wilayahCache.set(key,request);
  try{return await request;}catch(error){wilayahCache.delete(key);throw error;}
}
function combo(id, label, placeholder = 'Ketik untuk mencari...') {
  return `<label>${label}<div class="combo"><input id="${id}" name="${id}" autocomplete="off" placeholder="${placeholder}" required><div class="combo-list" id="${id}_opsi" hidden></div></div></label>`;
}
function pasangCombo(id, ambil, pilih, signal = pageController.signal) {
  const el = $(id), box = $(id + '_opsi');
  if (!el || !box) return;
  let hasil = [], renderSeq=0;
  const render = async () => {
    const seq=++renderSeq;
    const q = el.value.trim().toLocaleLowerCase('id');
    try {
      const items = await ambil();
      if(seq!==renderSeq || !el.isConnected) return;
      const nilai = x => String(x.label || x.name || x).toLocaleLowerCase('id').replace(/\s+/g,' ').trim();
      const jarak = (a,b) => {
        const prev=Array.from({length:b.length+1},(_,i)=>i);
        for(let i=1;i<=a.length;i++){let kiri=prev[0];prev[0]=i;for(let j=1;j<=b.length;j++){const atas=prev[j];prev[j]=Math.min(prev[j]+1,prev[j-1]+1,kiri+(a[i-1]===b[j-1]?0:1));kiri=atas;}}
        return prev[b.length];
      };
      hasil = q ? items.map(x=>({x,n:nilai(x)})).map(o=>({...o,rank:o.n.startsWith(q)?0:o.n.includes(q)?1:jarak(q,o.n.split(' ')[0])<=2?2:9})).filter(o=>o.rank<9).sort((a,b)=>a.rank-b.rank||a.n.localeCompare(b.n,'id')).slice(0,40).map(o=>o.x) : items.slice(0,40);
      box.innerHTML = hasil.map((x,i) => `<button type="button" data-i="${i}">${esc(x.label || x.name || x)}</button>`).join('') || '<span class="combo-kosong">Tidak ditemukan. Anda tetap bisa mengetik.</span>';
      box.hidden = false;
    } catch (e) { if(seq!==renderSeq || !el.isConnected) return; box.innerHTML = '<span class="combo-kosong">Data belum tersedia. Silakan ketik manual.</span>'; box.hidden = false; }
  };
  el.addEventListener('focus', render); el.addEventListener('input', () => { el.dataset.kode = ''; el.dataset.provinsiId = ''; el.dataset.indukId = ''; render(); });
  box.addEventListener('click', e => {
    const b = e.target.closest('button[data-i]'); if (!b) return;
    const x = hasil[+b.dataset.i], v = x.label || x.name || x;
    el.value = v; box.hidden = true; el.dataset.kode = x.code || x.id || ''; el.dataset.provinsiId = x.provinsi_id || ''; el.dataset.indukId = x.rayon_id || '';
    if (pilih) pilih(x);
  });
  document.addEventListener('click', e => { if (!el.parentElement.contains(e.target)) box.hidden = true; }, {signal});
}
function pasangWilayah() {
  let kab = null, kec = null, desa = null;
  pasangCombo('kabupaten', () => ambilWilayah('wilayah_kabupaten', null, null, 'provinsi_id'), x => {
    kab = x; kec = null; desa = null;
    for (const id of ['kecamatan','desa','dusun']) { $(id).value=''; $(id).dataset.kode=''; $(id).dataset.provinsiId=''; }
  });
  pasangCombo('kecamatan', () => ambilWilayah('wilayah_kecamatan','kabupaten_id',kab?.id), x => {
    kec = x; desa = null;
    for (const id of ['desa','dusun']) { $(id).value=''; $(id).dataset.kode=''; }
  });
  pasangCombo('desa', () => ambilWilayah('wilayah_desa','kecamatan_id',kec?.id), x => {
    desa = x; $('dusun').value=''; $('dusun').dataset.kode='';
  });
  pasangCombo('dusun', () => ambilWilayah('wilayah_dusun','desa_id',desa?.id));
}
function konfirmasiNomorWhatsApp(a) {
  return new Promise(resolve => {
    document.getElementById('verifikasi-wa')?.remove();
    document.body.insertAdjacentHTML('beforeend', `<dialog id="verifikasi-wa" class="confirm-dialog wa-dialog"><form id="verifikasi-wa-form"><div class="confirm-icon"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5h16v14H4z"/><path d="m4 6 8 7 8-7"/></svg></div><h2>Verifikasi nomor WhatsApp</h2><p>Masukkan nomor WhatsApp yang terdaftar saat ini. Tidak perlu OTP.</p><label class="wa-verifikasi-label">Nomor WhatsApp terdaftar<input id="nomor-wa-verifikasi" type="tel" inputmode="numeric" autocomplete="tel" placeholder="Masukkan nomor yang terdaftar saat ini" required></label><p class="pesan" id="pesan-verifikasi-wa" role="status"></p><div class="confirm-actions"><button type="button" class="btn garis" id="batal-verifikasi-wa">Batal</button><button type="submit" class="btn">Verifikasi</button></div></form></dialog>`);
    const dlg=$('verifikasi-wa'),form=$('verifikasi-wa-form'),field=$('nomor-wa-verifikasi');
    const selesai=nilai=>{dlg.close();dlg.remove();resolve(nilai);};
    $('batal-verifikasi-wa').onclick=()=>selesai(null);
    form.onsubmit=e=>{
      e.preventDefault();
      const masuk=normalisasiNomorWA(field.value);
      const terdaftar=normalisasiNomorWA(a.whatsapp);
      if(!masuk || masuk!==terdaftar){
        $('pesan-verifikasi-wa').textContent='Nomor WhatsApp tidak cocok dengan data yang terdaftar.';
        field.focus();
        return;
      }
      selesai(nomor(a.whatsapp));
    };
    dlg.addEventListener('cancel',e=>{e.preventDefault();selesai(null);},{once:true});
    dlg.showModal();
    field.focus();
  });
}

function konfirmasiSimpan() {
  return new Promise(resolve => {
    const lama=document.getElementById('konfirmasi-simpan');
    lama?.remove();
    document.body.insertAdjacentHTML('beforeend', `<dialog id="konfirmasi-simpan" class="confirm-dialog" aria-labelledby="konfirmasi-judul"><div class="confirm-icon"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3 2.8 20h18.4L12 3Z"/><path d="M12 9v5m0 3h.01"/></svg></div><h2 id="konfirmasi-judul">Simpan perubahan?</h2><p>Pastikan data yang diperbaiki sudah benar.</p><div class="confirm-actions"><button type="button" class="btn garis" id="konfirmasi-batal">Batal</button><button type="button" class="btn" id="konfirmasi-ok">Ya, simpan</button></div></dialog>`);
    const dlg=document.getElementById('konfirmasi-simpan');
    const selesai=nilai=>{dlg.close();dlg.remove();resolve(nilai);};
    document.getElementById('konfirmasi-batal').onclick=()=>selesai(false);
    document.getElementById('konfirmasi-ok').onclick=()=>selesai(true);
    dlg.addEventListener('cancel',e=>{e.preventDefault();selesai(false);},{once:true});
    dlg.showModal();
  });
}

function konfirmasiHapusAlumni(daftar) {
  return new Promise(resolve => {
    document.getElementById('konfirmasi-hapus-alumni')?.remove();
    const jumlah=daftar.length;
    const nama=daftar.slice(0,4).map(a=>esc(a.nama)).join(', ');
    const tambahan=jumlah>4?'<br>dan '+(jumlah-4)+' alumni lainnya.':'';
    document.body.insertAdjacentHTML('beforeend', `<dialog id="konfirmasi-hapus-alumni" class="confirm-dialog confirm-delete-dialog" aria-labelledby="konfirmasi-hapus-judul"><div class="confirm-icon confirm-delete-icon"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3m3 0-1 14H7L6 7m4 4v6m4-6v6"/></svg></div><h2 id="konfirmasi-hapus-judul">Hapus ${jumlah} data alumni?</h2><p>Data berikut beserta foto profilnya akan dihapus permanen dari aplikasi dan Supabase Storage:</p><div class="daftar-konfirmasi-hapus">${nama}${tambahan}</div><p class="peringatan-hapus">Tindakan ini tidak dapat dibatalkan.</p><div class="confirm-actions"><button type="button" class="btn garis" id="konfirmasi-hapus-batal">Batal</button><button type="button" class="btn btn-hapus" id="konfirmasi-hapus-ok">Ya, hapus data</button></div></dialog>`);
    const dlg=$('konfirmasi-hapus-alumni');
    const selesai=nilai=>{dlg.close();dlg.remove();resolve(nilai);};
    $('konfirmasi-hapus-batal').onclick=()=>selesai(false);
    $('konfirmasi-hapus-ok').onclick=()=>selesai(true);
    dlg.addEventListener('cancel',e=>{e.preventDefault();selesai(false);},{once:true});
    dlg.showModal();
  });
}

async function hapusAlumniBatch(daftar) {
  if(!Array.isArray(daftar)||!daftar.length) throw new Error('Pilih minimal satu alumni.');
  if(daftar.some(a=>String(a.nama||'').trim().toLocaleLowerCase('id')==='haris mahmudi')) throw new Error('Haris Mahmudi dilindungi dan tidak dapat dihapus.');
  const ids=daftar.map(a=>a.id);
  const dataAwal=await db.from('alumni').select('*').in('id',ids);
  if(dataAwal.error) throw new Error('Data alumni gagal diperiksa: '+dataAwal.error.message);
  if((dataAwal.data||[]).length!==ids.length) throw new Error('Sebagian data alumni sudah tidak tersedia. Muat ulang halaman.');
  const paths=[...new Set(dataAwal.data.map(a=>a.foto_path).filter(Boolean))];
  const cadangan=[];
  for(const path of paths){
    const hasil=await db.storage.from('foto').download(path);
    if(hasil.error) throw new Error('Foto '+path+' tidak dapat diamankan. Tidak ada data yang dihapus: '+hasil.error.message);
    cadangan.push({path,blob:hasil.data});
  }
  let pathsAman=paths;
  if(paths.length){
    const pemakai=await db.from('alumni').select('id,foto_path').in('foto_path',paths);
    if(pemakai.error) throw new Error('Tidak dapat memeriksa penggunaan foto: '+pemakai.error.message);
    const idsTerpilih=new Set(ids);
    const dipakaiLain=new Set((pemakai.data||[]).filter(x=>!idsTerpilih.has(x.id)).map(x=>x.foto_path));
    pathsAman=paths.filter(path=>!dipakaiLain.has(path));
  }
  let fotoDihapus=false;
  try{
    if(pathsAman.length){
      const hapusFoto=await db.storage.from('foto').remove(pathsAman);
      if(hapusFoto.error) throw new Error('Foto gagal dihapus. Data alumni tetap dipertahankan: '+hapusFoto.error.message);
      fotoDihapus=true;
    }
    const hasilHapus=await db.from('alumni').delete().in('id',ids).select('id');
    if(hasilHapus.error) throw hasilHapus.error;
    if((hasilHapus.data||[]).length!==ids.length){
      const pulihData=await db.from('alumni').upsert(dataAwal.data,{onConflict:'id'});
      if(pulihData.error) throw new Error('Sebagian data terhapus dan pemulihan database gagal: '+pulihData.error.message);
      throw new Error('Sebagian data tidak terhapus. Data yang sempat terhapus telah dipulihkan.');
    }
    return {jumlah:hasilHapus.data.length,foto:pathsAman.length};
  }catch(error){
    if(fotoDihapus){
      const gagalPulih=[];
      for(const item of cadangan.filter(x=>pathsAman.includes(x.path))){
        const pulih=await db.storage.from('foto').upload(item.path,item.blob,{upsert:true,contentType:'image/jpeg'});
        if(pulih.error)gagalPulih.push(item.path+': '+pulih.error.message);
      }
      if(gagalPulih.length)throw new Error(error.message+' Foto cadangan gagal dipulihkan: '+gagalPulih.join('; '));
    }
    throw error;
  }
}

function salinNomor(no, tombol) {
  const hasil = nomor(String(no || '')).replace(/^0/, '');
  navigator.clipboard.writeText(hasil).then(() => {
    const lama = tombol.textContent; tombol.textContent = 'Tersalin'; setTimeout(() => tombol.textContent = lama, 1200);
  }).catch(() => console.warn('Tidak dapat menyalin nomor.'));
}



async function pasangAlamatEditor(a, signal = pageController.signal){
  let kab=null,kec=null,desa=null;
  const isiAwal=String(a.alamat||'').split(',').map(x=>x.trim()).filter(Boolean);
  const awal={dusun:isiAwal.length>=4?isiAwal[isiAwal.length-4]:'',desa:isiAwal.length>=3?isiAwal[isiAwal.length-3]:'',kecamatan:isiAwal.length>=2?isiAwal[isiAwal.length-2]:'',kabupaten:isiAwal.length?isiAwal[isiAwal.length-1]:''};
  const setAwal=async(tabel,id,el,induk)=>{if(!id)return null;const {data,error}=await db.from(tabel).select('id,nama,provinsi_id').eq('id',id).maybeSingle();if(error||!data)return null;el.value=data.nama;el.dataset.kode=data.id;el.dataset.provinsiId=data.provinsi_id||'';el.dataset.indukId=induk||'';return data;};
  kab=await setAwal('wilayah_kabupaten',a.domisili_kabupaten_id,$('kabupaten'));
  kec=await setAwal('wilayah_kecamatan',a.domisili_kecamatan_id,$('kecamatan'),kab?.id);
  desa=await setAwal('wilayah_desa',a.domisili_desa_id,$('desa'),kec?.id);
  $('dusun').value=a.domisili_dusun||awal.dusun;
  if(!kab)$('kabupaten').value=awal.kabupaten;if(!kec)$('kecamatan').value=awal.kecamatan;if(!desa)$('desa').value=awal.desa;
  pasangCombo('kabupaten',()=>ambilWilayah('wilayah_kabupaten',null,null,'provinsi_id'),x=>{kab=x;kec=null;desa=null;for(const id of ['kecamatan','desa']){$(id).value='';$(id).dataset.kode='';}},signal);
  pasangCombo('kecamatan',()=>ambilWilayah('wilayah_kecamatan','kabupaten_id',kab?.id),x=>{kec=x;desa=null;$('desa').value='';$('desa').dataset.kode='';},signal);
  pasangCombo('desa',()=>ambilWilayah('wilayah_desa','kecamatan_id',kec?.id),null,signal);
}

function abrirEditorAlumni(a, modo='admin', whatsappTerverifikasi=null) {
  const campos = [['nama','Nama lengkap','text'],['tanggal_lahir','Tanggal lahir','date'],['tahun_berhenti','Tahun berhenti','number'],['whatsapp','Nomor WhatsApp','text']];
  const html = `<dialog id="editor-alumni" class="editor-dialog">
    <form id="form-editor" class="editor-form"><div class="editor-scroll"><h2 class="editor-title" style="margin-top:0">Detail Data IKSASS Sub Rayon Jelbuk</h2>
    
    ${a.foto_path ? `<img class="editor-foto" src="${fotoUrl(a.foto_path)}" alt="Foto IKSASS Sub Rayon Jelbuk">` : ''}
    ${campos.map(([k,l,t])=>`<label>${l}<input name="${k}" type="${t}" value="${esc(k==='whatsapp'?formatNomor(a[k]):(a[k] ?? ''))}" required ${k==='nama'?'minlength="3" maxlength="120"':''}></label>`).join('')}
    <h3 class="editor-section-title">Alamat</h3><div class="editor-address">${combo('kabupaten','Kabupaten / Kota')}${combo('kecamatan','Kecamatan')}${combo('desa','Desa / Kelurahan')}<label>Dusun (opsional)<input id="dusun" name="dusun" autocomplete="off"></label></div>
    <label>Ganti foto (opsional)<input name="foto" type="file" accept="image/*"></label>
    <p class="pesan" id="editor-pesan" role="status"></p>
    ${modo==='admin' ? '<div class="editor-delete-row"><button class="btn garis" id="editor-hapus" type="button">Hapus alumni</button></div>' : ''}
    </div><div class="editor-actions"><button class="btn" id="editor-ubah" type="submit">Ubah</button><button class="btn garis" type="button" id="tutup-editor">Batal</button></div>
    </form></dialog>`;
  document.getElementById('editor-alumni')?.remove();
  document.body.insertAdjacentHTML('beforeend',html);
  const dlg=document.getElementById('editor-alumni'),form=document.getElementById('form-editor');
  const editorController=new AbortController();
  dlg.addEventListener('close',()=>editorController.abort(),{once:true});
  const ubah=$('editor-ubah');
  const editable=[...form.querySelectorAll('input,textarea')];
  editable.forEach(x=>x.disabled=true);
  let modeEdit=false,dirty=false;
  const aktifkanEdit=()=>{modeEdit=true;editable.forEach(x=>x.disabled=false);};
  form.addEventListener('input',()=>{if(modeEdit){dirty=true;ubah.textContent='Simpan';}});
  form.addEventListener('change',()=>{if(modeEdit){dirty=true;ubah.textContent='Simpan';}});
  dlg.showModal();
  pasangAlamatEditor(a,editorController.signal);
  const waInput=form.querySelector('[name="whatsapp"]');waInput.addEventListener('input',()=>{const d=waInput.value.replace(/\D/g,'').slice(0,15);waInput.value=d.replace(/^(\d{4})(\d{0,4})(\d*)$/,(_,x,y,z)=>[x,y,z].filter(Boolean).join('-'));});
  document.getElementById('tutup-editor').onclick=()=>dlg.close();
  const tombolHapus=$('editor-hapus');
  if(tombolHapus) tombolHapus.onclick=async()=>{
    if(String(a.nama||'').trim().toLocaleLowerCase('id')==='haris mahmudi'){ $('editor-pesan').textContent='Data Haris Mahmudi dilindungi dan tidak dapat dihapus.';return; }
    if(!await konfirmasiHapusAlumni([a]))return;
    tombolHapus.disabled=true;ubah.disabled=true;
    const msg=$('editor-pesan');msg.textContent='Menghapus data dan foto alumni...';
    try{
      await hapusAlumniBatch([a]);
      dlg.close();dlg.remove();await admin();
    }catch(err){
      msg.textContent='Gagal menghapus: '+err.message;
      tombolHapus.disabled=false;ubah.disabled=false;
    }
  };
  form.onsubmit=async e=>{
    e.preventDefault();
    const btn=ubah,msg=$('editor-pesan');
    if(!modeEdit){aktifkanEdit();msg.textContent='';return;}
    if(!dirty){msg.textContent='Belum ada perubahan.';return;}
    if(!await konfirmasiSimpan())return;
    btn.disabled=true;msg.textContent='Menyimpan perubahan...';
    let fotoBaru=null;
    try{
      const fd=new FormData(form),patch={};
      for(const [k] of campos){
        let v=String(fd.get(k)||'').trim();
        if(k==='whatsapp') v=nomor(v);
        if(k==='tahun_berhenti') v=Number(v);
        const lama=a[k] ?? '';
        const lamaBanding=(k==='whatsapp'?nomor(String(lama)):String(lama));
        if(String(v)!==String(lamaBanding)) patch[k]=v;
      }
      if(patch.tahun_berhenti && (patch.tahun_berhenti<1900||patch.tahun_berhenti>2100)) throw new Error('Tahun berhenti tidak valid.');
      const waBaru=patch.whatsapp ?? nomor(String(a.whatsapp||''));
      if(!/^0\d{8,14}$/.test(waBaru)) throw new Error('Nomor WhatsApp tidak valid.');
      const alamatBaru=[fd.get('dusun'),fd.get('desa'),fd.get('kecamatan'),fd.get('kabupaten')].map(x=>String(x||'').trim()).filter(Boolean).join(', ');
      const alamatLama=String(a.alamat||'');
      const bagianLama=alamatLama.split(',').map(x=>x.trim()).filter(Boolean);
      const wilayahLama={desa:a.desa|| (bagianLama.length>=3?bagianLama[bagianLama.length-3]:''),kecamatan:a.kecamatan|| (bagianLama.length>=2?bagianLama[bagianLama.length-2]:''),kabupaten:a.kabupaten|| (bagianLama.length?bagianLama[bagianLama.length-1]:'')};
      const wilayahBerubah=String(fd.get('desa')||'').trim()!==wilayahLama.desa||String(fd.get('kecamatan')||'').trim()!==wilayahLama.kecamatan||String(fd.get('kabupaten')||'').trim()!==wilayahLama.kabupaten;
      if(alamatBaru && alamatBaru!==alamatLama){
        if(wilayahBerubah){
          if(!$('kabupaten').dataset.kode||!$('kecamatan').dataset.kode||!$('desa').dataset.kode) throw new Error('Jika mengubah Desa, Kecamatan, atau Kabupaten/Kota, pilih wilayah dari daftar.');
          patch.domisili_provinsi_id=$('kabupaten').dataset.provinsiId||null;
          patch.domisili_kabupaten_id=$('kabupaten').dataset.kode;
          patch.domisili_kecamatan_id=$('kecamatan').dataset.kode;
          patch.domisili_desa_id=$('desa').dataset.kode;
        }
        patch.alamat=alamatBaru;
        patch.domisili_dusun=String(fd.get('dusun')||'').trim()||null;
        patch.domisili_dusun_id=null;
      }
      const file=fd.get('foto');
      if(file && file.size){
        if(!file.type.startsWith('image/')) throw new Error('File foto harus berupa gambar.');
        const blob=await siapkanFoto(file);if(!blob) throw new Error('Foto gagal diproses.');
        fotoBaru=crypto.randomUUID()+'.jpg';
        const up=await db.storage.from('foto').upload(fotoBaru,blob,{contentType:'image/jpeg',upsert:false});
        if(up.error) throw up.error;
        patch.foto_path=fotoBaru;
      }
      if(!Object.keys(patch).length){msg.textContent='Tidak ada perubahan untuk disimpan.';btn.disabled=false;return;}
      if(modo==='admin'){
        const {data,error}=await db.from('alumni').update(patch).eq('id',a.id).select('id').single();
        if(error) throw error;if(!data) throw new Error('Data tidak berhasil diperbarui.');
      }else{
        const waLama=whatsappTerverifikasi;
        if(!waLama || waLama!==nomor(String(a.whatsapp||''))) throw new Error('Verifikasi nomor WhatsApp tidak valid. Silakan cari ulang.');
        const {data,error}=await db.rpc('perbarui_alumni_terverifikasi',{p_id:a.id,p_nama:a.nama,p_whatsapp_lama:waLama,p_patch:patch});
        if(error) throw error;if(!data?.success) throw new Error(data?.message||'Verifikasi gagal atau data sudah berubah.');
      }
      if(patch.foto_path && a.foto_path) await db.storage.from('foto').remove([a.foto_path]).catch(()=>{});
      dlg.close();dlg.remove();
      if(modo==='admin') await admin();
      else {
        const namaTerbaru=String(patch.nama ?? a.nama);
        cari();
        $('nama').value=namaTerbaru;
        $('nama').form.requestSubmit();
      }
    }catch(err){
      if(fotoBaru) await db.storage.from('foto').remove([fotoBaru]).catch(()=>{});
      msg.textContent='Gagal menyimpan: '+err.message;
    }finally{btn.disabled=false;}
  };
}

function beranda() {
  tampil('IKSASS Sub Rayon Jelbuk', 'Pendataan anggota IKSASS Sub Rayon Jelbuk',
    `<section class="kartu"><p>Sambung silaturahmi antar anggota IKSASS Sub Rayon Jelbuk. Daftarkan diri Anda atau cari data dengan nama lengkap.</p>
     <a class="btn" href="#cari">Cari anggota</a><a class="btn garis" href="#daftar">Daftar Alumni</a></section>
     <a class="dashboard-admin-link" href="#admin">Masuk sebagai admin</a>`);
  pasangLatarDashboard();
}

function renderKartuAnggota(target,a) {
  target.innerHTML = `<section class="kartu kartu-hasil"><img class="foto" alt="Foto ${esc(a.nama)}" src="${fotoUrl(a.foto_path)}"><h2 class="nama-hasil">${esc(a.nama)}</h2>` +
    baris([['Tanggal lahir', formatTanggal(a.tanggal_lahir)]]) + barisAlamat(a.alamat,a) + baris([['Tahun berhenti', a.tahun_berhenti], ['WhatsApp',formatNomor(a.whatsapp)]]) +
    `<p><button type="button" class="btn" id="edit-cari">Perbaiki data saya</button> <button type="button" class="btn garis" id="salin-cari">Salin nomor</button></p></section>`;
  $('edit-cari').onclick=async()=>{const waTerverifikasi=await konfirmasiNomorWhatsApp(a);if(waTerverifikasi)abrirEditorAlumni(a,'cari',waTerverifikasi);};
  $('salin-cari').onclick=e=>salinNomor(a.whatsapp,e.currentTarget);
}

function cari() {
  tampil('Anggota IKSASS', '',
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
     renderKartuAnggota($('hasil'),a);
  });
}

// Potong foto ke rasio 4x6 dan perkecil sebelum diunggah
async function siapkanFoto(file) {
  const img = await createImageBitmap(file);
  const c = Object.assign(document.createElement('canvas'), { width: 600, height: 900 });
  const s = Math.max(600 / img.width, 900 / img.height);
  c.getContext('2d').drawImage(img, (600 - img.width * s) / 2, (900 - img.height * s) / 2, img.width * s, img.height * s);
  img.close?.();
  return new Promise((r) => c.toBlob(r, 'image/jpeg', 0.82));
}

function pilihanTahun(id, label) {
  const sekarang = new Date().getFullYear();
  const tahun = Array.from({length: sekarang - 1899}, (_,i) => sekarang - i);
  return `<label>${label}<div class="year-picker">
    <input id="${id}" name="${id}" type="text" placeholder="Pilih tahun" readonly required aria-haspopup="dialog">
    <div class="year-popup" id="${id}_popup" hidden role="dialog" aria-label="Pilih ${label}">
      <input class="picker-search" id="${id}_cari" type="search" placeholder="Cari tahun, misalnya 1998" autocomplete="off" aria-label="Cari tahun">
      <div class="year-grid" id="${id}_grid">${tahun.map(y=>`<button type="button" data-year="${y}">${y}</button>`).join('')}</div>
      <p class="picker-empty" id="${id}_kosong" hidden>Tahun tidak ditemukan.</p>
    </div>
  </div></label>`;
}
function pasangTahun(id) {
  const el=$(id), popup=$(id+'_popup'), grid=$(id+'_grid'), cari=$(id+'_cari'), kosong=$(id+'_kosong');
  const tutup=()=>{popup.hidden=true;};
  const filter=()=>{
    const q=cari.value.trim();let ada=0,ditampilkan=0;
    grid.querySelectorAll('[data-year]').forEach(b=>{const cocok=b.dataset.year.includes(q);b.hidden=!cocok||ditampilkan>=12;if(cocok){ada++;if(ditampilkan<12)ditampilkan++;}});
    kosong.hidden=ada>0;
  };
  el.addEventListener('click',()=>{popup.hidden=!popup.hidden;if(!popup.hidden){cari.value='';filter();cari.focus();}});
  cari.addEventListener('input',filter);
  grid.addEventListener('click',e=>{const b=e.target.closest('[data-year]');if(!b)return;el.value=b.dataset.year;el.dispatchEvent(new Event('change',{bubbles:true}));tutup();});
  document.addEventListener('click',e=>{if(!el.parentElement.contains(e.target))tutup();},{signal:pageController.signal});
}
function kalenderTanggal(id, label) {
  const sekarang=new Date().getFullYear();
  const bulan=Array.from({length:12},(_,i)=>new Intl.DateTimeFormat('id-ID',{month:'long'}).format(new Date(2020,i,1)));
  const tahun=Array.from({length:sekarang-1899},(_,i)=>sekarang-i);
  return `<label>${label}<div class="date-picker">
    <input id="${id}_tampil" type="text" placeholder="Pilih tanggal" readonly required aria-haspopup="dialog">
    <input id="${id}" name="${id}" type="hidden">
    <div class="date-popup" id="${id}_popup" hidden role="dialog" aria-label="Pilih ${label}">
      <div class="date-controls"><button type="button" class="date-choice" id="${id}_bulan_btn">Pilih bulan</button><button type="button" class="date-choice" id="${id}_tahun_btn">Pilih tahun</button></div>
      <div class="date-choice-panel" id="${id}_bulan_panel" hidden>
        <input class="picker-search" id="${id}_bulan_cari" type="search" placeholder="Cari nama bulan..." autocomplete="off">
        <div class="picker-options" id="${id}_bulan_opsi">${bulan.map((b,i)=>`<button type="button" data-month="${i}">${b}</button>`).join('')}</div>
        <p class="picker-empty" id="${id}_bulan_kosong" hidden>Bulan tidak ditemukan.</p>
      </div>
      <div class="date-choice-panel" id="${id}_tahun_panel" hidden>
        <input class="picker-search" id="${id}_tahun_cari" type="search" placeholder="Cari tahun, misalnya 1998" autocomplete="off">
        <div class="picker-options" id="${id}_tahun_opsi">${tahun.map(y=>`<button type="button" data-year="${y}">${y}</button>`).join('')}</div>
        <p class="picker-empty" id="${id}_tahun_kosong" hidden>Tahun tidak ditemukan.</p>
      </div>
      <div class="date-week">${['Min','Sen','Sel','Rab','Kam','Jum','Sab'].map(x=>`<span>${x}</span>`).join('')}</div>
      <div class="date-days" id="${id}_hari"></div>
    </div>
  </div></label>`;
}
function pasangKalenderTanggal(id) {
  const el=$(id),tampilEl=$(id+'_tampil'),popup=$(id+'_popup'),hari=$(id+'_hari');
  const bulanBtn=$(id+'_bulan_btn'),tahunBtn=$(id+'_tahun_btn'),bulanPanel=$(id+'_bulan_panel'),tahunPanel=$(id+'_tahun_panel');
  const bulanCari=$(id+'_bulan_cari'),tahunCari=$(id+'_tahun_cari'),bulanOpsi=$(id+'_bulan_opsi'),tahunOpsi=$(id+'_tahun_opsi');
  let bulanTerpilih=new Date().getMonth(),tahunTerpilih=new Date().getFullYear();
  const sekarang=new Date();sekarang.setHours(0,0,0,0);
  const tutupPanel=()=>{bulanPanel.hidden=true;tahunPanel.hidden=true;hari.parentElement.querySelector('.date-week').hidden=false;hari.hidden=false;};
  const render=()=>{
    const awal=new Date(tahunTerpilih,bulanTerpilih,1).getDay(),jumlah=new Date(tahunTerpilih,bulanTerpilih+1,0).getDate();
    hari.innerHTML=Array.from({length:awal},()=>'<span class="date-empty"></span>').join('')+
      Array.from({length:jumlah},(_,i)=>{
        const d=i+1,tgl=new Date(tahunTerpilih,bulanTerpilih,d),iso=`${tahunTerpilih}-${String(bulanTerpilih+1).padStart(2,'0')}-${String(d).padStart(2,'0')}`;
        return `<button type="button" data-date="${iso}" ${tgl>sekarang?'disabled':''} class="${el.value===iso?'terpilih':''}">${d}</button>`;
      }).join('');
    bulanBtn.textContent=new Intl.DateTimeFormat('id-ID',{month:'long'}).format(new Date(2020,bulanTerpilih,1));tahunBtn.textContent=String(tahunTerpilih);
  };
  const filter=(container,cari,kosong)=>{const q=cari.value.trim().toLocaleLowerCase('id');let ada=0,ditampilkan=0;container.querySelectorAll('button').forEach(b=>{const cocok=b.textContent.toLocaleLowerCase('id').includes(q);b.hidden=!cocok||ditampilkan>=12;if(cocok){ada++;if(ditampilkan<12)ditampilkan++;}});kosong.hidden=ada>0;};
  const bukaPanel=(panel,lain,cari)=>{const buka=panel.hidden;tutupPanel();if(buka){panel.hidden=false;hari.hidden=true;hari.parentElement.querySelector('.date-week').hidden=true;cari.value='';cari.dispatchEvent(new Event('input'));cari.focus();}};
  tampilEl.addEventListener('click',()=>{
    if(popup.hidden){const valid=/^\d{4}-\d{2}-\d{2}$/.test(el.value),d=valid?new Date(el.value+'T00:00:00'):sekarang;bulanTerpilih=d.getMonth();tahunTerpilih=d.getFullYear();tutupPanel();render();popup.hidden=false;}else popup.hidden=true;
  });
  bulanBtn.addEventListener('click',()=>bukaPanel(bulanPanel,tahunPanel,bulanCari));tahunBtn.addEventListener('click',()=>bukaPanel(tahunPanel,bulanPanel,tahunCari));
  bulanCari.addEventListener('input',()=>filter(bulanOpsi,bulanCari,$(id+'_bulan_kosong')));tahunCari.addEventListener('input',()=>filter(tahunOpsi,tahunCari,$(id+'_tahun_kosong')));
  bulanOpsi.addEventListener('click',e=>{const b=e.target.closest('[data-month]');if(!b)return;bulanTerpilih=+b.dataset.month;tutupPanel();render();});
  tahunOpsi.addEventListener('click',e=>{const b=e.target.closest('[data-year]');if(!b)return;tahunTerpilih=+b.dataset.year;if(tahunTerpilih===sekarang.getFullYear()&&bulanTerpilih>sekarang.getMonth())bulanTerpilih=sekarang.getMonth();tutupPanel();render();});
  hari.addEventListener('click',e=>{const b=e.target.closest('[data-date]');if(!b||b.disabled)return;el.value=b.dataset.date;const d=new Date(el.value+'T00:00:00');tampilEl.value=new Intl.DateTimeFormat('id-ID',{weekday:'long',day:'2-digit',month:'long',year:'numeric'}).format(d);el.dispatchEvent(new Event('change',{bubbles:true}));popup.hidden=true;});
  document.addEventListener('click',e=>{if(!tampilEl.parentElement.contains(e.target))popup.hidden=true;},{signal:pageController.signal});
}

function pasangPratinjauFoto(id='foto') {
  const el=$(id);
  if(!el) return;
  const wadah=document.createElement('section');
  wadah.className='foto-pratinjau';
  wadah.hidden=true;
  wadah.innerHTML=`<div class="foto-pratinjau-judul">Pratinjau foto</div>
    <div class="foto-kanvas"><img alt="Pratinjau foto yang akan dikirim" draggable="false"></div>
    <div class="foto-kontrol"><button type="button" data-zoom="out" aria-label="Perkecil foto">−</button><button type="button" data-zoom="reset">Atur ulang</button><button type="button" data-zoom="in" aria-label="Perbesar foto">+</button></div>
    <p class="foto-petunjuk">Geser foto untuk mengatur posisi. Gunakan tombol + dan − atau cubit layar untuk zoom.</p>`;
  el.closest('label').insertAdjacentElement('afterend',wadah);
  const img=wadah.querySelector('img'),kanvas=wadah.querySelector('.foto-kanvas');
  let url=null,scale=1,x=0,y=0,pointers=new Map(),awal=null,pinch=null;
  const render=()=>{img.style.transform=`translate(${x}px,${y}px) scale(${scale})`;};
  const reset=()=>{scale=1;x=0;y=0;render();};
  const bersih=()=>{if(url){URL.revokeObjectURL(url);url=null;}};
  el.addEventListener('change',()=>{
    bersih();reset();
    const file=el.files?.[0];
    if(!file){wadah.hidden=true;return;}
    if(!file.type.startsWith('image/')){wadah.hidden=true;return;}
    url=URL.createObjectURL(file);img.src=url;wadah.hidden=false;
  },{signal:pageController.signal});
  wadah.querySelectorAll('[data-zoom]').forEach(b=>b.addEventListener('click',()=>{
    const z=b.dataset.zoom;
    if(z==='reset')reset();else{scale=Math.max(1,Math.min(4,scale+(z==='in'?.25:-.25)));if(scale===1){x=0;y=0;}render();}
  },{signal:pageController.signal}));
  kanvas.addEventListener('pointerdown',e=>{
    kanvas.setPointerCapture(e.pointerId);pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
    if(pointers.size===1)awal={x:e.clientX,y:e.clientY,tx:x,ty:y};
    if(pointers.size===2){const p=[...pointers.values()];pinch={distance:Math.hypot(p[0].x-p[1].x,p[0].y-p[1].y),scale};}
  },{signal:pageController.signal});
  kanvas.addEventListener('pointermove',e=>{
    if(!pointers.has(e.pointerId))return;
    pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
    if(pointers.size===1&&awal&&scale>1){x=awal.tx+(e.clientX-awal.x);y=awal.ty+(e.clientY-awal.y);render();}
    if(pointers.size===2&&pinch){const p=[...pointers.values()];const d=Math.hypot(p[0].x-p[1].x,p[0].y-p[1].y);scale=Math.max(1,Math.min(4,pinch.scale*d/Math.max(1,pinch.distance)));if(scale===1){x=0;y=0;}render();}
  },{signal:pageController.signal});
  const lepas=e=>{pointers.delete(e.pointerId);if(pointers.size<2)pinch=null;if(!pointers.size)awal=null;};
  kanvas.addEventListener('pointerup',lepas,{signal:pageController.signal});
  kanvas.addEventListener('pointercancel',lepas,{signal:pageController.signal});
  kanvas.addEventListener('wheel',e=>{e.preventDefault();scale=Math.max(1,Math.min(4,scale+(e.deltaY<0?.15:-.15)));if(scale===1){x=0;y=0;}render();},{passive:false,signal:pageController.signal});
  pageController.signal.addEventListener('abort',bersih,{once:true});
}

function daftar() {
  tampil('Pendataan anggota', 'Lengkapi data diri Anda',
    `<form class="kartu">
     <h2>Data diri</h2>
     ${input('nama', 'Nama lengkap', 'minlength="3" maxlength="120"')}
     ${kalenderTanggal('tanggal_lahir', 'Tanggal lahir')}
     <h2>Alamat</h2>
     <div class="wilayah-kartu">
       <div class="wilayah-item">${combo('kabupaten','Kabupaten / Kota')}</div>
       <div class="wilayah-item">${combo('kecamatan','Kecamatan')}</div>
       <div class="wilayah-item">${combo('desa','Desa / Kelurahan')}</div>
       <div class="wilayah-item">${combo('dusun','Dusun (boleh ketik jika belum ada)')}</div>
     </div>
     ${input('whatsapp', 'Nomor WhatsApp', 'type="tel" inputmode="numeric" placeholder="0800-0000-0000" autocomplete="tel"')}
     <h2>Data keanggotaan</h2>
     ${pilihanTahun('tahun_berhenti','Tahun berhenti')}
     <h2>Foto (opsional)</h2><label>Foto (opsional)<input id="foto" type="file" accept="image/*"></label>
     <label><span><input type="checkbox" required style="width:auto;height:auto"> Saya setuju data ini disimpan. Nama, foto, dan domisili dapat dilihat orang yang mencari nama saya.</span></label>
     <button class="btn">Kirim data</button><p class="pesan" id="pesan" role="status"></p></form>${kembali}`);
  const wa=$('whatsapp');
  wa.addEventListener('input',()=>{const digits=wa.value.replace(/\D/g,'').slice(0,15);wa.value=digits.replace(/^(\d{4})(\d{0,4})(\d*)$/,(_,a,b,c)=>[a,b,c].filter(Boolean).join('-'));});
   pasangWilayah(); pasangKalenderTanggal('tanggal_lahir'); pasangTahun('tahun_berhenti'); pasangPratinjauFoto('foto');
  kirimForm(async () => {
    const d = Object.fromEntries(new FormData(app.querySelector('form')));
    for (const k in d) if (typeof d[k] === 'string') d[k] = d[k].trim();
    d.whatsapp = nomor(d.whatsapp);
    if (!/^0\d{8,14}$/.test(d.whatsapp)) throw new Error('nomor WhatsApp tidak valid');
    d.domisili_provinsi_id = $('kabupaten').dataset.provinsiId || null;
    d.domisili_kabupaten_id = $('kabupaten').dataset.kode || null;
    d.domisili_kecamatan_id = $('kecamatan').dataset.kode || null;
    d.domisili_desa_id = $('desa').dataset.kode || null;
    if (!d.domisili_kabupaten_id || !d.domisili_kecamatan_id || !d.domisili_desa_id) throw new Error('Pilih Kabupaten/Kota, Kecamatan, dan Desa dari daftar wilayah.');
    d.domisili_dusun_id = null;
    d.domisili_dusun = $('dusun').value.trim() || null;
    d.alamat = [d.domisili_dusun,d.desa,d.kecamatan,d.kabupaten].filter(Boolean).join(', ');
    for (const k of ['kabupaten','kecamatan','desa','dusun','foto']) delete d[k];
    if(d.domisili_dusun) {
      const {data:dusunData,error:dusunErr}=await db.rpc('simpan_dusun',{p_desa_id:d.domisili_desa_id,p_nama:d.domisili_dusun});
      if(dusunErr) throw dusunErr;
      wilayahCache.clear();
      d.domisili_dusun_id=dusunData?.[0]?.id || null;
      d.domisili_dusun=dusunData?.[0]?.nama || d.domisili_dusun;
      d.alamat = [d.domisili_dusun,d.alamat.split(', ').slice(1).join(', ')].filter(Boolean).join(', ');
    }
    d.foto_path = null;
    const file=$('foto').files?.[0];
    if(file) {
      if(!file.type.startsWith('image/')) throw new Error('File foto harus berupa gambar');
      const fotoKompres=await siapkanFoto(file);
      if(!fotoKompres) throw new Error('Foto gagal dikompres');
      d.foto_path=crypto.randomUUID()+'.jpg';
      const up=await db.storage.from('foto').upload(d.foto_path,fotoKompres,{contentType:'image/jpeg',upsert:false});
      if(up.error) throw up.error;
    }
    const { error } = await db.from('alumni').insert(d);
    if (error) { if (d.foto_path) await db.storage.from('foto').remove([d.foto_path]); throw error; }
    const {data:hasil,error:errHasil}=await db.rpc('cari_alumni',{p_nama:d.nama,p_wa:d.whatsapp,p_alamat:d.alamat});
    if(errHasil) throw new Error('Data berhasil dikirim, tetapi hasilnya belum dapat ditampilkan. Silakan buka Cari anggota.');
    if(hasil?.status!=='ok') throw new Error('Data berhasil dikirim. Silakan buka Cari anggota untuk melihat data Anda.');
    tampil('Data berhasil dikirim','Berikut hasil pendataan anggota Anda',`<div id="hasil-daftar"></div><a class="btn" href="#cari">Kembali ke Cari anggota</a>`);
    renderKartuAnggota($('hasil-daftar'),hasil.data);
  });
}

function pasangLatarDashboard() {
  const { data } = db.storage.from('dashboard-background').getPublicUrl('latar.jpg');
  if (!data?.publicUrl) return;
  const img = new Image();
  img.onload = () => document.body.style.setProperty('--dashboard-bg', `url("${data.publicUrl}?v=${Date.now()}")`);
  img.onerror = () => document.body.style.removeProperty('--dashboard-bg');
  img.src = data.publicUrl + '?v=' + Date.now();
}

function pasangPengelolaLatarDashboard() {
  const form = $('form-latar-dashboard');
  const fileInput = $('file-latar-dashboard');
  const preview = $('preview-latar-dashboard');
  const stage = $('stage-latar-dashboard');
  if (!form || !fileInput || !preview || !stage) return;
  const bucket = db.storage.from('dashboard-background');
  const path = 'latar.jpg';
  const { data } = bucket.getPublicUrl(path);
  preview.src = data.publicUrl + '?v=' + Date.now();

  let objectUrl = null, selectedFile = null, zoom = 1, offsetX = 0, offsetY = 0;
  const pointers = new Map();
  let drag = null, pinch = null;
  const ratio = Math.max(0.35,Math.min(2.5,window.innerWidth/window.innerHeight));
  stage.style.aspectRatio = String(ratio);
  stage.style.width = Math.min(stage.parentElement.clientWidth || 600, 300*ratio) + 'px';
  stage.style.maxWidth = '100%';
  stage.style.height = 'auto';
  const controls = form.parentElement.querySelector('.kontrol-latar-admin');
  const setEditing = enabled => {
    stage.classList.toggle('bisa-edit-latar', enabled);
    stage.classList.toggle('kunci-edit-latar', !enabled);
    if (controls) controls.hidden = !enabled;
  };
  setEditing(false);

  const draw = () => { preview.style.transform = `translate(${offsetX}px,${offsetY}px) scale(${zoom})`; };
  const reset = () => { zoom=1; offsetX=0; offsetY=0; draw(); };
  const releaseUrl = () => { if(objectUrl){URL.revokeObjectURL(objectUrl);objectUrl=null;} };

  fileInput.onchange = () => {
    const file = fileInput.files?.[0];
    if (!file) return;
    if (!['image/jpeg','image/png','image/webp'].includes(file.type)) {
      $('pesan-latar-dashboard').textContent = 'Gunakan foto JPG, PNG, atau WEBP.';
      fileInput.value = ''; return;
    }
    if (file.size > 25 * 1024 * 1024) {
      $('pesan-latar-dashboard').textContent = 'Ukuran foto maksimal 25 MB.';
      fileInput.value = ''; return;
    }
    selectedFile = file;
    releaseUrl(); reset();
    objectUrl = URL.createObjectURL(file);
    preview.src = objectUrl;
    setEditing(true);
    $('pesan-latar-dashboard').textContent = 'Atur posisi foto sekarang. Hasil pratinjau inilah yang akan disimpan.';
  };

  form.querySelectorAll('[data-bg-zoom]').forEach(b=>b.onclick=()=>{
    if(!selectedFile)return;
    zoom=Math.max(1,Math.min(4,zoom+(b.dataset.bgZoom==='in'?.25:-.25)));
    if(zoom===1){offsetX=0;offsetY=0;} draw();
  });
  const resetButton=$('reset-bg-zoom'); if(resetButton) resetButton.onclick=()=>{if(selectedFile)reset();};

  stage.onpointerdown=e=>{
    if(!selectedFile)return;
    stage.setPointerCapture(e.pointerId);pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
    if(pointers.size===1)drag={x:e.clientX,y:e.clientY,ox:offsetX,oy:offsetY};
    if(pointers.size===2){const p=[...pointers.values()];pinch={distance:Math.hypot(p[0].x-p[1].x,p[0].y-p[1].y),zoom};}
  };
  stage.onpointermove=e=>{
    if(!selectedFile||!pointers.has(e.pointerId))return;
    pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
    if(pointers.size===1&&drag&&zoom>1){offsetX=drag.ox+e.clientX-drag.x;offsetY=drag.oy+e.clientY-drag.y;draw();}
    if(pointers.size===2&&pinch){const p=[...pointers.values()];const d=Math.hypot(p[0].x-p[1].x,p[0].y-p[1].y);zoom=Math.max(1,Math.min(4,pinch.zoom*d/Math.max(1,pinch.distance)));if(zoom===1){offsetX=0;offsetY=0;}draw();}
  };
  const release=e=>{pointers.delete(e.pointerId);if(pointers.size<2)pinch=null;if(!pointers.size)drag=null;};
  stage.onpointerup=release;stage.onpointercancel=release;
  stage.onwheel=e=>{
    if(!selectedFile)return;
    e.preventDefault();zoom=Math.max(1,Math.min(4,zoom+(e.deltaY<0?.15:-.15)));
    if(zoom===1){offsetX=0;offsetY=0;}draw();
  };

  form.onsubmit = async e => {
    e.preventDefault();
    if (!selectedFile) { $('pesan-latar-dashboard').textContent = 'Pilih foto baru terlebih dahulu untuk mengubah latar.'; return; }
    const button = form.querySelector('button[type="submit"]');
    button.disabled = true; button.classList.add('sedang-memuat');
    $('pesan-latar-dashboard').textContent = 'Menyiapkan hasil pratinjau resolusi tinggi...';
    try {
      const image = new Image();
      image.src = objectUrl;
      await new Promise((resolve,reject)=>{image.onload=resolve;image.onerror=()=>reject(new Error('Foto tidak dapat dibaca.'));});
      const rect = stage.getBoundingClientRect();
      const baseScale = Math.max(rect.width/image.naturalWidth, rect.height/image.naturalHeight);
      const cropWidth = Math.min(image.naturalWidth, rect.width/(baseScale*zoom));
      const cropHeight = Math.min(image.naturalHeight, rect.height/(baseScale*zoom));
      const centerX = image.naturalWidth/2 - offsetX/(baseScale*zoom);
      const centerY = image.naturalHeight/2 - offsetY/(baseScale*zoom);
      const sx = Math.max(0,Math.min(image.naturalWidth-cropWidth,centerX-cropWidth/2));
      const sy = Math.max(0,Math.min(image.naturalHeight-cropHeight,centerY-cropHeight/2));
      const canvas=document.createElement('canvas');
      canvas.width=Math.max(1,Math.round(cropWidth));
      canvas.height=Math.max(1,Math.round(cropHeight));
      const ctx=canvas.getContext('2d',{alpha:false});
      ctx.drawImage(image,sx,sy,cropWidth,cropHeight,0,0,canvas.width,canvas.height);
      const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',0.92));
      if(!blob)throw new Error('Gagal menyiapkan foto hasil pratinjau.');
      const {error}=await bucket.upload(path,blob,{upsert:true,contentType:'image/jpeg',cacheControl:'0'});
      if(error)throw error;
      const bersihkanLama=await bucket.remove(['latar.webp']);
      $('pesan-latar-dashboard').textContent=bersihkanLama.error
        ? 'Foto dashboard baru berhasil disimpan sebagai JPG, tetapi file latar.webp lama belum berhasil dibersihkan: '+bersihkanLama.error.message
        : 'Berhasil! Foto dashboard lama sudah ditimpa dengan JPG baru dan file format lama dibersihkan.';
      preview.src=data.publicUrl+'?v='+Date.now();
      fileInput.value='';selectedFile=null;releaseUrl();reset();setEditing(false);
    } catch(error) {
      $('pesan-latar-dashboard').textContent='Gagal menyimpan: '+error.message;
    } finally {
      button.disabled=false;button.classList.remove('sedang-memuat');
    }
  };
}
function tambahAlumniAdmin() {
  document.getElementById('tambah-alumni-dialog')?.remove();
  const html=`<dialog id="tambah-alumni-dialog" class="editor-dialog">
    <form id="form-tambah-alumni" class="editor-form">
      <div class="editor-scroll">
        <h2 class="editor-title" style="margin-top:0">Tambah Alumni</h2>
        <label>Nama lengkap<input id="nama" name="nama" required minlength="3" maxlength="120"></label>
        ${kalenderTanggal('tanggal_lahir','Tanggal lahir')}
        <h3 class="editor-section-title">Alamat</h3>
        <div class="editor-address">${combo('kabupaten','Kabupaten / Kota')}${combo('kecamatan','Kecamatan')}${combo('desa','Desa / Kelurahan')}${combo('dusun','Dusun (boleh ketik jika belum ada)')}</div>
        <label>Nomor WhatsApp<input id="whatsapp" name="whatsapp" type="tel" inputmode="numeric" required placeholder="0800-0000-0000"></label>
        <label>Tahun berhenti${pilihanTahun('tahun_berhenti','Tahun berhenti').replace('<label>Tahun berhenti','').replace('</label>','')}</label>
        <h3 class="editor-section-title">Foto (opsional)</h3>
        <label>Foto profil<input id="foto" name="foto" type="file" accept="image/*"></label>
        <p class="pesan" id="tambah-pesan" role="status"></p>
      </div>
      <div class="editor-actions"><button class="btn" type="submit">Simpan alumni</button><button class="btn garis" id="batal-tambah-alumni" type="button">Batal</button></div>
    </form>
  </dialog>`;
  document.body.insertAdjacentHTML('beforeend',html);
  const dlg=$('tambah-alumni-dialog'),form=$('form-tambah-alumni');
  dlg.showModal();
  $('batal-tambah-alumni').onclick=()=>{dlg.close();dlg.remove();};
  const wa=$('whatsapp');
  wa.addEventListener('input',()=>{const d=wa.value.replace(/\\D/g,'').slice(0,15);wa.value=d.replace(/^(\\d{4})(\\d{0,4})(\\d*)$/,(_,x,y,z)=>[x,y,z].filter(Boolean).join('-'));});
  pasangWilayah();pasangKalenderTanggal('tanggal_lahir');pasangTahun('tahun_berhenti');pasangPratinjauFoto('foto');
  form.onsubmit=async e=>{
    e.preventDefault();const btn=form.querySelector('[type="submit"]'),msg=$('tambah-pesan');btn.disabled=true;msg.textContent='Menyimpan data alumni...';
    let fotoPath=null;
    try{
      const fd=new FormData(form),d={};
      for(const k of ['nama','tanggal_lahir','tahun_berhenti','whatsapp'])d[k]=String(fd.get(k)||'').trim();
      d.nama=d.nama.trim();d.whatsapp=nomor(d.whatsapp);d.tahun_berhenti=Number(d.tahun_berhenti);
      if(d.nama.length<3)throw new Error('Nama lengkap minimal 3 karakter.');
      if(!/^0\\d{8,14}$/.test(d.whatsapp))throw new Error('Nomor WhatsApp tidak valid.');
      if(!d.tanggal_lahir)throw new Error('Tanggal lahir wajib diisi.');
      if(!Number.isInteger(d.tahun_berhenti)||d.tahun_berhenti<1900||d.tahun_berhenti>2100)throw new Error('Tahun berhenti tidak valid.');
      d.domisili_provinsi_id=$('kabupaten').dataset.provinsiId||null;
      d.domisili_kabupaten_id=$('kabupaten').dataset.kode||null;
      d.domisili_kecamatan_id=$('kecamatan').dataset.kode||null;
      d.domisili_desa_id=$('desa').dataset.kode||null;
      if(!d.domisili_kabupaten_id||!d.domisili_kecamatan_id||!d.domisili_desa_id)throw new Error('Pilih Kabupaten/Kota, Kecamatan, dan Desa dari daftar wilayah.');
      d.domisili_dusun_id=null;d.domisili_dusun=$('dusun').value.trim()||null;
      d.alamat=[d.domisili_dusun,$('desa').value.trim(),$('kecamatan').value.trim(),$('kabupaten').value.trim()].filter(Boolean).join(', ');
      if(d.domisili_dusun){
        const {data:dusunData,error:dusunErr}=await db.rpc('simpan_dusun',{p_desa_id:d.domisili_desa_id,p_nama:d.domisili_dusun});
        if(dusunErr)throw dusunErr;wilayahCache.clear();d.domisili_dusun_id=dusunData?.[0]?.id||null;d.domisili_dusun=dusunData?.[0]?.nama||d.domisili_dusun;
        d.alamat=[d.domisili_dusun,$('desa').value.trim(),$('kecamatan').value.trim(),$('kabupaten').value.trim()].filter(Boolean).join(', ');
      }
      const file=$('foto').files?.[0];d.foto_path=null;
      if(file){if(!file.type.startsWith('image/'))throw new Error('File foto harus berupa gambar.');const blob=await siapkanFoto(file);if(!blob)throw new Error('Foto gagal diproses.');fotoPath=crypto.randomUUID()+'.jpg';const up=await db.storage.from('foto').upload(fotoPath,blob,{contentType:'image/jpeg',upsert:false});if(up.error)throw up.error;d.foto_path=fotoPath;}
      const {error}=await db.from('alumni').insert(d);if(error)throw error;
      dlg.close();dlg.remove();await admin();
      const notice=document.createElement('p');notice.className='admin-toast';notice.setAttribute('role','status');notice.textContent='Data alumni berhasil ditambahkan.';app.querySelector('main')?.prepend(notice);
    }catch(err){if(fotoPath)await db.storage.from('foto').remove([fotoPath]).catch(()=>{});msg.textContent='Gagal menyimpan: '+err.message;btn.disabled=false;}
  };
}

function pasangNavigasiAdmin(aktif) {
  const menu=[
    ['#admin-dashboard','Dashboard','<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/></svg>'],
    ['#admin-alumni','Data Alumni','<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="9" cy="8" r="3.5"/><path d="M2.5 20v-1.5A5.5 5.5 0 0 1 8 13h2a5.5 5.5 0 0 1 5.5 5.5V20M16 4.8a3.5 3.5 0 0 1 0 6.7M17 14h.5a4 4 0 0 1 4 4v2"/></svg>'],
    ['#admin-latar','Foto Latar','<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="m21 15-5-5L5 21"/></svg>']
  ];
  app.insertAdjacentHTML('beforeend','<nav class="admin-bottom-nav" aria-label="Navigasi pengurus">'+menu.map(([href,label,icon])=>'<a href="'+href+'" class="'+(aktif===href?'aktif':'')+'" '+(aktif===href?'aria-current="page"':'')+'><span class="nav-admin-icon">'+icon+'</span><span>'+label+'</span></a>').join('')+'</nav>');
}
async function admin() {
  const routes=['#admin','#admin-dashboard','#admin-alumni','#admin-latar'];
  if(!routes.includes(location.hash))return;
  const {data:{session}}=await db.auth.getSession();
  if(!session){
    tampil('SELAMAT DATANG','Pengurus IKSASS','<p class="login-intro">Silakan masukkan username dan kata sandi Anda.</p><form class="kartu login-form">'+input('user','Username','autocapitalize="none" autocomplete="username"')+input('sandi','Kata sandi','type="password"')+'<button class="btn">Masuk</button><p class="pesan" id="pesan" role="status"></p></form>'+kembali);
    return kirimForm(async()=>{const u=$('user').value.trim().toLowerCase();const {error}=await db.auth.signInWithPassword({email:u.includes('@')?u:u+'@alumni.invalid',password:$('sandi').value});if(error)throw new Error('username atau kata sandi salah');location.hash='#admin-dashboard';});
  }
  const pasangKeluar=()=>{const b=$('keluar');if(b)b.onclick=async()=>{await db.auth.signOut();location.hash='';};};
  const cek=await db.rpc('is_admin');let semua=[],error=cek.error;
  for(let i=0;!error&&cek.data;i+=1000){const r=await db.from('alumni').select('id,nama,alamat,whatsapp,foto_path').order('nama').order('id').range(i,i+999);error=r.error;semua=semua.concat(r.data||[]);if(!r.data||r.data.length<1000)break;}
  if(!routes.includes(location.hash))return;
  if(error||!cek.data){tampil('Tidak bisa membuka data',error?esc(error.message):'Akun ini belum terdaftar sebagai admin','',false,true);pasangKeluar();return;}
  if(location.hash==='#admin'){location.hash='#admin-dashboard';return;}
  const page=location.hash;
  if(page==='#admin-dashboard'){
    tampil('Dashboard Pengurus','Pendataan anggota IKSASS Sub Rayon Jelbuk','<section class="admin-dashboard-hero"><div class="admin-hero-glow"></div><div class="admin-hero-top"><span class="admin-hero-mark"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 10.5 12 3l9 7.5V21h-6v-6H9v6H3z"/></svg></span><span class="admin-hero-tag">RUANG PENGELOLA</span></div><p class="admin-hero-kicker">IKSASS SUB RAYON JELBUK</p><h2>Selamat Datang,<br><strong>Pengurus!</strong></h2><p class="admin-hero-desc">Senang melihat Anda kembali. Kelola data anggota dan tampilan halaman dengan mudah melalui menu di bawah ini.</p><div class="admin-hero-stat"><span class="admin-stat-icon"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="9" cy="8" r="3.5"/><path d="M2.5 20v-1.5A5.5 5.5 0 0 1 8 13h2a5.5 5.5 0 0 1 5.5 5.5V20M16 4.8a3.5 3.5 0 0 1 0 6.7M17 14h.5a4 4 0 0 1 4 4v2"/></svg></span><span class="admin-stat-copy"><strong>'+semua.length.toLocaleString('id-ID')+'</strong><small>Total anggota terdata</small></span><span class="admin-stat-live"><i></i> DATA ANGGOTA</span></div></section><section class="admin-dashboard-section"><div class="admin-section-heading"><span>MENU PENGELOLA</span><small>Pilih layanan</small></div><div class="admin-menu-cards"><a href="#admin-alumni" class="admin-menu-card alumni"><span class="admin-menu-icon"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="9" cy="8" r="3.5"/><path d="M2.5 20v-1.5A5.5 5.5 0 0 1 8 13h2a5.5 5.5 0 0 1 5.5 5.5V20M16 4.8a3.5 3.5 0 0 1 0 6.7M17 14h.5a4 4 0 0 1 4 4v2"/></svg></span><span class="admin-menu-card-copy"><strong>Data Alumni</strong><small>Lihat, cari, tambah, dan kelola data anggota.</small></span><span class="admin-menu-arrow">→</span></a><a href="#admin-latar" class="admin-menu-card latar"><span class="admin-menu-icon"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="m21 15-5-5L5 21"/></svg></span><span class="admin-menu-card-copy"><strong>Foto Latar</strong><small>Atur foto latar agar halaman tampil menarik.</small></span><span class="admin-menu-arrow">→</span></a></div><p class="admin-dashboard-foot">Terima kasih atas dedikasi Anda untuk IKSASS.</p></section>',true,true);
  } else if(page==='#admin-latar'){
    tampil('Foto Latar Dashboard','Kelola tampilan latar halaman utama','<section class="kartu latar-admin"><h2>Foto latar dashboard</h2><p>Ganti foto beranda kapan saja. Foto disimpan di Supabase Storage.</p><div id="stage-latar-dashboard" class="stage-latar-admin"><img id="preview-latar-dashboard" class="preview-latar-admin" alt="Pratinjau foto latar dashboard" draggable="false"></div><div class="kontrol-latar-admin"><button type="button" data-bg-zoom="out" aria-label="Perkecil">−</button><button type="button" data-bg-zoom="in" aria-label="Perbesar">+</button><button type="button" id="reset-bg-zoom">Atur ulang</button></div><form id="form-latar-dashboard"><label>Pilih foto baru<input id="file-latar-dashboard" type="file" accept="image/jpeg,image/png,image/webp"></label><button class="btn" type="submit">Simpan foto latar</button><p class="pesan" id="pesan-latar-dashboard" role="status"></p></form></section>',true,true);
    pasangPengelolaLatarDashboard();
  } else {
    tampil('Data Alumni','Pendataan anggota IKSASS Sub Rayon Jelbuk','<div class="alumni-total-top"><div><span class="alumni-total-kicker">TOTAL ANGGOTA</span><strong id="jumlah-total-atas">'+semua.length.toLocaleString('id-ID')+'</strong></div><span class="alumni-total-caption">Anggota terdata<br>IKSASS Sub Rayon Jelbuk</span></div><section class="kartu"><div class="saring"><label class="filter-nama">Nama Lengkap<input id="q" aria-label="Cari nama lengkap" placeholder="Cari nama atau alamat"></label></div><p class="petunjuk-cari"><span class="petunjuk-desktop">Isi nama lengkap untuk menyaring anggota IKSASS Sub Rayon Jelbuk. Jumlah hasil mengikuti pencarian. Tekan nama untuk melihat detail.</span><span class="petunjuk-mobile">Cari nama untuk menyaring anggota IKSASS Sub Rayon Jelbuk. Tekan nama untuk melihat detail.</span></p><div class="admin-alumni-actions"><button type="button" class="btn mode-hapus-toggle" id="aktifkan-mode-hapus" aria-label="Aktifkan mode hapus massal" title="Aktifkan mode hapus massal"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6h18M8 6V4h8v2m-11 0 1 14h12l1-14M10 11v5m4-5v5"/></svg></button><button type="button" class="btn tambah-alumni-toggle" id="tambah-alumni" aria-label="Tambah alumni" title="Tambah alumni"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg><span>Tambah Alumni</span></button></div><div id="kontrol-batch-alumni" class="aksi-batch-alumni" hidden><label class="pilih-semua-alumni"><input id="pilih-semua-alumni" type="checkbox"> Pilih semua hasil</label><span id="jumlah-dipilih-alumni" aria-live="polite">0 dipilih</span><button type="button" class="btn btn-hapus" id="hapus-batch-alumni" disabled>Hapus yang dipilih</button><button type="button" class="btn garis" id="batal-mode-hapus">Selesai</button></div><div class="geser"><table><thead><tr><th class="kolom-pilih" hidden>Pilih</th><th class="kolom-nomor" hidden>No.</th><th class="kolom-foto">Foto</th><th class="kolom-nama">Nama</th><th class="kolom-alamat">Alamat</th><th class="kolom-wa">WhatsApp</th></tr></thead><tbody id="isi"></tbody></table></div><p class="alumni-filter-count"><strong id="jumlah-terfilter">'+semua.length.toLocaleString('id-ID')+'</strong> anggota ditampilkan</p></section>',true,true);
    const selected=new Set();let mode=false;
    const saring=()=>{
      const q=$('q').value.toLocaleLowerCase('id'),hasil=semua.filter(x=>(x.nama||'').toLocaleLowerCase('id').includes(q)||(x.alamat||'').toLocaleLowerCase('id').includes(q));
      $('jumlah-terfilter').textContent=hasil.length.toLocaleString('id-ID');$('jumlah-total-atas').textContent=semua.length.toLocaleString('id-ID');
      $('isi').innerHTML=hasil.map((x,i)=>{const locked=String(x.nama||'').trim().toLocaleLowerCase('id')==='haris mahmudi';return '<tr class="baris-alumni" data-edit-id="'+esc(x.id)+'" tabindex="0" title="Tekan untuk melihat detail"><td class="kolom-pilih" '+(mode?'':'hidden')+'><input type="checkbox" class="pilih-alumni" data-pilih-id="'+esc(x.id)+'" '+(selected.has(x.id)?'checked':'')+' '+(locked?'disabled title="Data ini dilindungi"':'')+'></td><td class="kolom-nomor" '+(mode?'':'hidden')+'>'+(i+1)+'</td><td>'+(x.foto_path?'<img loading="lazy" alt="Foto '+esc(x.nama)+'" src="'+fotoUrl(x.foto_path)+'" style="width:48px;height:68px;object-fit:cover;border-radius:6px">':'—')+'</td><td class="nama-alumni">'+esc(x.nama)+'</td><td>'+esc(x.alamat)+'</td><td><span class="admin-wa-cell">'+(x.whatsapp?'<a class="wa-langsung" href="https://wa.me/'+esc(nomor(x.whatsapp).replace(/^0/,'62'))+'" target="_blank" rel="noopener noreferrer" data-wa-link>'+esc(formatNomor(x.whatsapp))+'</a><button type="button" class="salin-wa" data-copy-wa="'+esc(x.whatsapp)+'" aria-label="Salin nomor WhatsApp"><svg viewBox="0 0 24 24"><rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3"/></svg></button>':'—')+'</span></td></tr>';}).join('')||'<tr><td colspan="6">Belum ada data.</td></tr>';
      $('jumlah-dipilih-alumni').textContent=selected.size+' dipilih';$('hapus-batch-alumni').disabled=!selected.size;
      $('pilih-semua-alumni').checked=hasil.length>0&&hasil.every(x=>selected.has(x.id));$('pilih-semua-alumni').indeterminate=hasil.some(x=>selected.has(x.id))&&!$('pilih-semua-alumni').checked;
    };
    const setMode=v=>{mode=v;$('kontrol-batch-alumni').hidden=!v;$('aktifkan-mode-hapus').hidden=v;document.querySelectorAll('.kolom-pilih,.kolom-nomor').forEach(x=>x.hidden=!v);if(!v){selected.clear();$('pilih-semua-alumni').checked=false;}saring();};
    $('q').oninput=saring;saring();$('aktifkan-mode-hapus').onclick=()=>setMode(true);$('batal-mode-hapus').onclick=()=>setMode(false);$('tambah-alumni').onclick=tambahAlumniAdmin;
    $('isi').addEventListener('change',e=>{const cb=e.target.closest('.pilih-alumni');if(!cb)return;if(cb.checked)selected.add(cb.dataset.pilihId);else selected.delete(cb.dataset.pilihId);saring();});
    $('pilih-semua-alumni').onchange=()=>{const q=$('q').value.toLocaleLowerCase('id');semua.filter(x=>(String(x.nama||'').toLocaleLowerCase('id').includes(q)||String(x.alamat||'').toLocaleLowerCase('id').includes(q))&&String(x.nama||'').trim().toLocaleLowerCase('id')!=='haris mahmudi').forEach(x=>{$('pilih-semua-alumni').checked?selected.add(x.id):selected.delete(x.id);});saring();};
    $('hapus-batch-alumni').onclick=async()=>{
      const daftar=semua.filter(x=>selected.has(x.id)&&String(x.nama||'').trim().toLocaleLowerCase('id')!=='haris mahmudi');if(!daftar.length)return;if(!await konfirmasiHapusAlumni(daftar))return;
      const btn=$('hapus-batch-alumni');btn.disabled=true;btn.classList.add('sedang-memuat');$('jumlah-dipilih-alumni').textContent='Menghapus '+daftar.length+' data...';
      try{const result=await hapusAlumniBatch(daftar),ids=new Set(daftar.map(x=>x.id));semua=semua.filter(x=>!ids.has(x.id));ids.forEach(id=>selected.delete(id));saring();const msg=document.createElement('p');msg.className='pesan hasil-hapus-batch';msg.textContent=result.jumlah+' data alumni dan '+result.foto+' foto profil berhasil dihapus.';$('isi').closest('.kartu').append(msg);}
      catch(err){$('jumlah-dipilih-alumni').textContent='Gagal menghapus: '+err.message;btn.disabled=false;}finally{btn.classList.remove('sedang-memuat');}
    };
    $('isi').addEventListener('click',async e=>{
      if(e.target.closest('.pilih-alumni')){e.stopPropagation();return;}const btn=e.target.closest('[data-copy-wa]');if(!btn)return;e.stopPropagation();const no=nomor(String(btn.dataset.copyWa||'')).replace(/^0/,'');
      try{await navigator.clipboard.writeText(no);btn.classList.add('tersalin');btn.title='Tersalin';setTimeout(()=>{if(btn.isConnected){btn.classList.remove('tersalin');btn.title='Salin nomor WhatsApp';}},1200);}catch(err){alert('Tidak dapat menyalin nomor. Silakan salin manual: '+no);}
    });
    const buka=async e=>{if(e.target.closest('a,button,input'))return;const tr=e.target.closest('tr[data-edit-id]');if(!tr||tr.dataset.loading)return;tr.dataset.loading='1';tr.style.opacity='.65';try{const {data,error}=await db.from('alumni').select('*').eq('id',tr.dataset.editId).single();if(error)throw error;if(data&&location.hash==='#admin-alumni')abrirEditorAlumni(data,'admin');}catch(err){alert('Gagal membuka detail alumni: '+err.message);}finally{delete tr.dataset.loading;tr.style.opacity='';}};
    $('isi').addEventListener('click',buka);$('isi').addEventListener('keydown',e=>{if((e.key==='Enter'||e.key===' ')&&e.target.matches('tr[data-edit-id]')){e.preventDefault();buka(e);}});
  }
  pasangKeluar();pasangNavigasiAdmin(page);
}

// Efek proses singkat pada tombol navigasi dan tombol aksi non-form agar sentuhan langsung mendapat umpan balik.
app.addEventListener('click', e => {
  const tombol = e.target.closest('button, a.btn');
  if (!tombol || tombol.matches('button[type="submit"], button:not([type])') && tombol.closest('form')) return;
  tombol.classList.add('sedang-memuat');
  tombol.setAttribute('aria-busy', 'true');
  setTimeout(() => {
    if (!tombol.isConnected) return;
    tombol.classList.remove('sedang-memuat');
    tombol.removeAttribute('aria-busy');
  }, 650);
});

const rute = () => ({ '#cari': cari, '#daftar': daftar, '#admin': admin, '#admin-dashboard': admin, '#admin-alumni': admin, '#admin-latar': admin }[location.hash] || beranda)();
addEventListener('hashchange', rute);
rute();

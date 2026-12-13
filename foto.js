// Baca berbagai format foto, atur potongan 4x6, lalu kompres menjadi JPG.
(() => {
  const HEIC_LIB = 'https://cdn.jsdelivr.net/npm/heic-to@1.5.2/dist/iife/heic-to.js';
  const TIFF_LIB = 'https://cdn.jsdelivr.net/npm/utif@3.1.0/UTIF.js';
  const MAKS_UNGGAH = 5 * 1024 * 1024;
  const MAKS_SIMPAN = 800 * 1024;
  const LEBAR = 220, TINGGI = 330; // bingkai pratinjau 4x6
  const skrip = new Map();
  const potongan = new WeakMap(); // File -> bagian foto yang dipilih pengguna

  const muat = (src) => {
    if (!skrip.has(src)) skrip.set(src, new Promise((ok, gagal) => {
      const s = document.createElement('script');
      s.src = src;
      s.onload = ok;
      s.onerror = () => { skrip.delete(src); s.remove(); gagal(new Error('Gagal memuat pembaca foto. Periksa koneksi internet.')); };
      document.head.appendChild(s);
    }));
    return skrip.get(src);
  };

  async function bacaBawaan(blob) {
    try { return await createImageBitmap(blob, { imageOrientation: 'from-image' }); }
    catch {
      const url = URL.createObjectURL(blob);
      try {
        const img = new Image();
        img.src = url;
        await img.decode();
        return img;
      } finally { URL.revokeObjectURL(url); }
    }
  }

  async function bacaTiff(file) {
    await muat(TIFF_LIB);
    const data = await file.arrayBuffer();
    const halaman = UTIF.decode(data)[0];
    UTIF.decodeImage(data, halaman);
    const rgba = UTIF.toRGBA8(halaman);
    const c = Object.assign(document.createElement('canvas'), { width: halaman.width, height: halaman.height });
    c.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(rgba.buffer), c.width, c.height), 0, 0);
    return c;
  }

  async function baca(file) {
    try { return await bacaBawaan(file); }
    catch {
      if (file.type === 'image/tiff' || /\.tiff?$/i.test(file.name)) return bacaTiff(file);
      await muat(HEIC_LIB);
      if (await HeicTo.isHeic(file)) return bacaBawaan(await HeicTo({ blob: file, type: 'image/jpeg', quality: 0.95 }));
      throw new Error('Format foto ini tidak dapat dibaca. Gunakan JPG, PNG, WEBP, atau HEIC.');
    }
  }

  function keJpg(sumber, sx, sy, sw, sh, lebar, tinggi, mutu) {
    const c = Object.assign(document.createElement('canvas'), { width: lebar, height: tinggi });
    const g = c.getContext('2d');
    g.fillStyle = '#fff';
    g.fillRect(0, 0, lebar, tinggi);
    g.imageSmoothingQuality = 'high';
    g.drawImage(sumber, sx, sy, sw, sh, 0, 0, lebar, tinggi);
    return new Promise((ok, gagal) => c.toBlob((b) => b ? ok(b) : gagal(new Error('Foto gagal diproses.')), 'image/jpeg', mutu));
  }

  // Menggantikan fungsi app.js: maksimal 800x1200 dan 800 KB.
  window.siapkanFoto = async (file) => {
    const img = await baca(file);
    const p = potongan.get(file);
    const sw = p ? p.fw * img.width : Math.min(img.width, img.height * 2 / 3);
    const sh = p ? p.fh * img.height : sw * 1.5;
    const sx = p ? p.fx * img.width : (img.width - sw) / 2;
    const sy = p ? p.fy * img.height : (img.height - sh) / 2;
    const lebar = Math.max(1, Math.min(800, Math.round(sw)));
    let mutu = 0.9, blob;
    do {
      blob = await keJpg(img, sx, sy, sw, sh, lebar, Math.round(lebar * 1.5), mutu);
      mutu -= 0.05;
    } while (blob.size > MAKS_SIMPAN && mutu >= 0.55);
    return blob;
  };

  function pratinjau(el, file) {
    const label = el.closest('label');
    label.parentElement.querySelector('.foto-pratinjau')?.remove();
    if (!file) return;
    const wadah = document.createElement('section');
    wadah.className = 'foto-pratinjau';
    wadah.innerHTML = `<div class="foto-pratinjau-judul">Pratinjau foto 4×6</div>
      <div class="foto-kanvas" style="width:${LEBAR}px;height:${TINGGI}px;margin:0 auto;flex:none"><img alt="Pratinjau foto" draggable="false" style="position:absolute;max-width:none;max-height:none"></div>
      <div class="foto-kontrol"><button type="button" data-z="-0.25" aria-label="Perkecil foto">−</button><button type="button" data-z="0">Atur ulang</button><button type="button" data-z="0.25" aria-label="Perbesar foto">+</button></div>
      <p class="foto-petunjuk">Geser atau cubit foto. Yang terlihat di dalam bingkai adalah yang disimpan.</p>`;
    label.after(wadah);
    const kanvas = wadah.querySelector('.foto-kanvas'), img = kanvas.querySelector('img');
    let zoom = 1, x = 0, y = 0;
    const jari = new Map();

    const gambar = () => {
      if (!img.naturalWidth) return;
      const k = Math.max(LEBAR / img.naturalWidth, TINGGI / img.naturalHeight) * zoom;
      const w = img.naturalWidth * k, h = img.naturalHeight * k;
      const bx = (w - LEBAR) / 2, by = (h - TINGGI) / 2;
      x = Math.max(-bx, Math.min(bx, x));
      y = Math.max(-by, Math.min(by, y));
      Object.assign(img.style, { width: w + 'px', height: h + 'px', left: (x - bx) + 'px', top: (y - by) + 'px' });
      potongan.set(file, { fx: (bx - x) / w, fy: (by - y) / h, fw: LEBAR / w, fh: TINGGI / h });
    };
    const perbesar = (z) => { zoom = Math.max(1, Math.min(4, z)); gambar(); };

    const url = URL.createObjectURL(file);
    img.onload = () => { URL.revokeObjectURL(url); gambar(); };
    img.src = url;

    wadah.querySelectorAll('[data-z]').forEach((b) => b.onclick = () => {
      const d = Number(b.dataset.z);
      if (!d) { x = 0; y = 0; perbesar(1); } else perbesar(zoom + d);
    });
    const jarak = () => { const [a, b] = [...jari.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
    kanvas.onpointerdown = (e) => { kanvas.setPointerCapture(e.pointerId); jari.set(e.pointerId, { x: e.clientX, y: e.clientY }); };
    kanvas.onpointermove = (e) => {
      const lama = jari.get(e.pointerId);
      if (!lama) return;
      const sebelum = jari.size === 2 ? jarak() : 0;
      jari.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (jari.size === 1) { x += e.clientX - lama.x; y += e.clientY - lama.y; gambar(); }
      else if (sebelum) perbesar(zoom * jarak() / sebelum);
    };
    kanvas.onpointerup = kanvas.onpointercancel = (e) => jari.delete(e.pointerId);
    kanvas.onwheel = (e) => { e.preventDefault(); perbesar(zoom + (e.deltaY < 0 ? 0.15 : -0.15)); };
  }

  // Pratinjau lama di app.js dimatikan, diganti yang di atas.
  window.pasangPratinjauFoto = () => {};

  const inputFoto = (el) => el instanceof HTMLInputElement && el.type === 'file' && (el.id === 'foto' || el.name === 'foto');

  document.addEventListener('click', (e) => {
    if (inputFoto(e.target)) e.target.accept = 'image/*,.heic,.heif,.tif,.tiff';
  }, true);

  document.addEventListener('change', async (e) => {
    const el = e.target;
    if (!inputFoto(el)) return;
    if (el.dataset.siap) { delete el.dataset.siap; return; }
    const file = el.files?.[0];
    pratinjau(el, null);
    if (!file) return;
    e.stopImmediatePropagation();

    const label = el.closest('label');
    let pesan = label.querySelector('.pesan-foto');
    if (!pesan) {
      pesan = Object.assign(document.createElement('span'), { className: 'pesan pesan-foto' });
      label.appendChild(pesan);
    }
    pesan.textContent = 'Memproses foto...';
    el.setCustomValidity('Foto sedang diproses, tunggu sebentar.');

    try {
      if (file.size > MAKS_UNGGAH) throw new Error('Ukuran foto maksimal 5 MB. Pilih foto yang lebih kecil.');
      const img = await baca(file);
      const skala = Math.min(1, 2400 / Math.max(img.width, img.height));
      const blob = await keJpg(img, 0, 0, img.width, img.height, Math.round(img.width * skala), Math.round(img.height * skala), 0.95);
      if (el.files?.[0] !== file) return;
      const wadah = new DataTransfer();
      wadah.items.add(new File([blob], 'foto.jpg', { type: 'image/jpeg' }));
      el.files = wadah.files;
      pesan.textContent = '';
      pratinjau(el, el.files[0]);
    } catch (err) {
      if (el.files?.[0] !== file) return;
      el.value = '';
      pesan.textContent = err.message || 'Foto tidak dapat dibaca.';
    }
    el.setCustomValidity('');
    el.dataset.siap = '1';
    el.dispatchEvent(new Event('change', { bubbles: true }));
  }, true);

  // Jika halaman dibuka langsung di formulir daftar, render ulang agar pratinjau baru dipakai.
  if (location.hash === '#daftar') rute();
})();

// Membaca berbagai format foto lalu mengubahnya menjadi JPG sebelum dipakai app.js.
(() => {
  const HEIC_LIB = 'https://cdn.jsdelivr.net/npm/heic-to@1.5.2/dist/iife/heic-to.js';
  const TIFF_LIB = 'https://cdn.jsdelivr.net/npm/utif@3.1.0/UTIF.js';
  const skrip = new Map();

  // Pustaka hanya diunduh saat benar-benar dibutuhkan.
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
    g.fillStyle = '#fff'; // latar putih agar PNG transparan tidak menjadi hitam
    g.fillRect(0, 0, lebar, tinggi);
    g.imageSmoothingQuality = 'high';
    g.drawImage(sumber, sx, sy, sw, sh, 0, 0, lebar, tinggi);
    return new Promise((ok, gagal) => c.toBlob((b) => b ? ok(b) : gagal(new Error('Foto gagal diproses.')), 'image/jpeg', mutu));
  }

  // Menggantikan fungsi di app.js: rasio 4x6, maksimal 800x1200, foto kecil tidak diperbesar.
  window.siapkanFoto = async (file) => {
    const img = await baca(file);
    const sw = Math.min(img.width, img.height * 2 / 3);
    const sh = sw * 1.5;
    const lebar = Math.max(1, Math.min(800, Math.round(sw)));
    return keJpg(img, (img.width - sw) / 2, (img.height - sh) / 2, sw, sh, lebar, Math.round(lebar * 1.5), 0.86);
  };

  const inputFoto = (el) => el instanceof HTMLInputElement && el.type === 'file' && (el.id === 'foto' || el.name === 'foto');

  document.addEventListener('click', (e) => {
    if (inputFoto(e.target)) e.target.accept = 'image/*,.heic,.heif,.tif,.tiff';
  }, true);

  // Ubah ke JPG begitu dipilih, supaya pratinjau dan pengiriman selalu menerima JPG.
  document.addEventListener('change', async (e) => {
    const el = e.target;
    if (!inputFoto(el)) return;
    if (el.dataset.siap) { delete el.dataset.siap; return; }
    const file = el.files?.[0];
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
      const img = await baca(file);
      const skala = Math.min(1, 2400 / Math.max(img.width, img.height));
      const blob = await keJpg(img, 0, 0, img.width, img.height, Math.round(img.width * skala), Math.round(img.height * skala), 0.95);
      if (el.files?.[0] !== file) return; // pengguna sudah memilih foto lain
      const wadah = new DataTransfer();
      wadah.items.add(new File([blob], 'foto.jpg', { type: 'image/jpeg' }));
      el.files = wadah.files;
      pesan.textContent = '';
    } catch (err) {
      if (el.files?.[0] !== file) return;
      el.value = '';
      pesan.textContent = err.message || 'Foto tidak dapat dibaca.';
    }
    el.setCustomValidity('');
    el.dataset.siap = '1';
    el.dispatchEvent(new Event('change', { bubbles: true }));
  }, true);
})();

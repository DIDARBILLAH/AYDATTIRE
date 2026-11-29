// ===================== Helper Watermark Foto KTP (HTML5 Canvas) =====================
// Memproses gambar KTP di sisi browser sebelum diunggah ke Supabase Storage
// dengan menambahkan teks watermark diagonal semi-transparan:
// "VERIFIKASI SEWA AYDATTIRE - [TANGGAL]"

function formatWatermarkDate(date = new Date()) {
  const dd = String(date.getDate()).padStart(2, "0");
  const mm = String(date.getMonth() + 1).padStart(2, "0");
  const yyyy = date.getFullYear();
  return `${dd}/${mm}/${yyyy}`;
}

function loadImageFromFile(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error("Gagal membaca file gambar KTP."));
      img.src = reader.result;
    };
    reader.onerror = () => reject(new Error("Gagal membuka file KTP."));
    reader.readAsDataURL(file);
  });
}

/**
 * Menerapkan watermark diagonal semi-transparan ke foto KTP menggunakan HTML5 Canvas.
 * @param {File} file File gambar KTP asli dari input
 * @returns {Promise<{ file: File, previewUrl: string, watermarkText: string }>}
 */
export async function applyKtpWatermark(file) {
  if (!file) throw new Error("File foto KTP belum dipilih.");
  if (!file.type.startsWith("image/")) {
    throw new Error("Foto KTP harus berupa file gambar (JPG, PNG, atau WebP).");
  }
  if (file.size > 8 * 1024 * 1024) {
    throw new Error("Ukuran foto KTP maksimal 8 MB.");
  }

  const img = await loadImageFromFile(file);
  const maxWidth = 1280;
  const scale = img.width > maxWidth ? maxWidth / img.width : 1;
  const width = Math.round(img.width * scale);
  const height = Math.round(img.height * scale);

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");

  // 1. Gambar foto KTP asli
  ctx.drawImage(img, 0, 0, width, height);

  // 2. Teks watermark diagonal semi-transparan berulang agar tidak mudah dipotong
  const watermarkText = `VERIFIKASI SEWA AYDATTIRE - ${formatWatermarkDate()}`;
  const fontSize = Math.max(16, Math.round(width / 26));

  ctx.save();
  ctx.font = `700 ${fontSize}px system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  // Rotasi diagonal -30 derajat
  ctx.translate(width / 2, height / 2);
  ctx.rotate((-30 * Math.PI) / 180);

  const diagonal = Math.hypot(width, height);
  const stepY = Math.max(fontSize * 3.4, 72);
  const textWidth = ctx.measureText(watermarkText).width;
  const stepX = textWidth + Math.max(fontSize * 2.5, 64);

  for (let y = -diagonal; y <= diagonal; y += stepY) {
    for (let x = -diagonal; x <= diagonal; x += stepX) {
      // Bayangan tipis agar terbaca di latar terang maupun gelap
      ctx.strokeStyle = "rgba(0, 0, 0, 0.22)";
      ctx.lineWidth = Math.max(1.5, fontSize / 12);
      ctx.strokeText(watermarkText, x, y);

      ctx.fillStyle = "rgba(255, 255, 255, 0.42)";
      ctx.fillText(watermarkText, x, y);
    }
  }
  ctx.restore();

  // 3. Pita penanda halus di bagian bawah foto
  const stripHeight = Math.max(26, Math.round(height * 0.065));
  ctx.fillStyle = "rgba(107, 29, 43, 0.72)";
  ctx.fillRect(0, height - stripHeight, width, stripHeight);
  ctx.fillStyle = "rgba(255, 255, 255, 0.92)";
  ctx.font = `600 ${Math.max(11, Math.round(stripHeight * 0.48))}px system-ui, sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(watermarkText, width / 2, height - stripHeight / 2);

  const previewUrl = canvas.toDataURL("image/jpeg", 0.85);

  const blob = await new Promise((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error("Gagal mengonversi gambar KTP ber-watermark."))),
      "image/jpeg",
      0.85
    );
  });

  const baseName = file.name.replace(/\.[^/.]+$/, "").replace(/[^a-zA-Z0-9_-]/g, "_");
  const watermarkedFile = new File([blob], `${baseName}-watermark.jpg`, {
    type: "image/jpeg",
    lastModified: Date.now(),
  });

  return { file: watermarkedFile, previewUrl, watermarkText };
}

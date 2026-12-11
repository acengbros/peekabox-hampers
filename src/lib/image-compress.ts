export interface CompressedImageResult {
  dataUrl: string;
  blob: Blob;
  contentType: string;
  ext: string;
}

function readAsDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(new Error("Gagal membaca file gambar."));
    reader.readAsDataURL(blob);
  });
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Format gambar tidak dapat diproses."));
    img.src = src;
  });
}

/**
 * Kompres gambar di browser (maks lebar 800px, JPEG quality 0.72)
 * agar ringan disimpan sebagai Base64 Data URL atau diunggah ke Supabase Storage.
 */
export async function compressImageToUpload(
  file: File,
  maxWidth = 800,
  quality = 0.72
): Promise<CompressedImageResult> {
  if (!file.type.startsWith("image/")) {
    throw new Error("File harus berupa gambar (JPG, PNG, atau WebP).");
  }

  const rawDataUrl = await readAsDataUrl(file);
  if (file.type === "image/gif" || file.type === "image/svg+xml") {
    return {
      dataUrl: rawDataUrl,
      blob: file,
      contentType: file.type,
      ext: file.type === "image/gif" ? "gif" : "svg",
    };
  }

  try {
    const img = await loadImage(rawDataUrl);
    const scale = img.width > maxWidth ? maxWidth / img.width : 1;
    const targetW = Math.max(1, Math.round(img.width * scale));
    const targetH = Math.max(1, Math.round(img.height * scale));

    const canvas = document.createElement("canvas");
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      return {
        dataUrl: rawDataUrl,
        blob: file,
        contentType: file.type || "image/jpeg",
        ext: "jpg",
      };
    }

    // Isi background putih agar gambar PNG transparan tidak menghitam saat dikonversi ke JPEG
    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(0, 0, targetW, targetH);
    ctx.drawImage(img, 0, 0, targetW, targetH);

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), "image/jpeg", quality)
    );
    if (!blob) {
      return {
        dataUrl: rawDataUrl,
        blob: file,
        contentType: file.type || "image/jpeg",
        ext: "jpg",
      };
    }

    const compressedDataUrl = await readAsDataUrl(blob);
    return {
      dataUrl: compressedDataUrl,
      blob,
      contentType: "image/jpeg",
      ext: "jpg",
    };
  } catch {
    return {
      dataUrl: rawDataUrl,
      blob: file,
      contentType: file.type || "image/jpeg",
      ext: "jpg",
    };
  }
}

export interface OptimizedImageResult {
  dataUrl: string;
  width: number;
  height: number;
  originalBytes: number;
  optimizedBytes: number;
  savingsPercent: number;
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export async function optimizeFashionImage(
  file: File,
  maxDimension = 1400,
  quality = 0.85
): Promise<OptimizedImageResult> {
  const originalDataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Falha ao ler arquivo de imagem.'));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('Imagem corrompida ou não suportada.'));
    el.src = originalDataUrl;
  });

  let targetW = img.naturalWidth || img.width;
  let targetH = img.naturalHeight || img.height;

  if (targetW > maxDimension || targetH > maxDimension) {
    if (targetW >= targetH) {
      targetH = Math.round((targetH * maxDimension) / targetW);
      targetW = maxDimension;
    } else {
      targetW = Math.round((targetW * maxDimension) / targetH);
      targetH = maxDimension;
    }
  }

  const canvas = document.createElement('canvas');
  canvas.width = targetW;
  canvas.height = targetH;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return {
      dataUrl: originalDataUrl,
      width: targetW,
      height: targetH,
      originalBytes: file.size,
      optimizedBytes: file.size,
      savingsPercent: 0,
    };
  }

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, targetW, targetH);

  let compressedUrl = canvas.toDataURL('image/webp', quality);
  if (!compressedUrl.startsWith('data:image/webp')) {
    compressedUrl = canvas.toDataURL('image/jpeg', quality);
  }

  const base64Part = compressedUrl.split(',')[1] || '';
  const optimizedBytes = Math.round((base64Part.length * 3) / 4);
  const savingsPercent =
    file.size > 0
      ? Math.max(0, Math.round(((file.size - optimizedBytes) / file.size) * 100))
      : 0;

  return {
    dataUrl: compressedUrl,
    width: targetW,
    height: targetH,
    originalBytes: file.size,
    optimizedBytes,
    savingsPercent,
  };
}

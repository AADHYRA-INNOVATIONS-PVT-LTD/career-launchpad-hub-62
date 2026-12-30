/**
 * Minimal-storage media utilities for the AADHYRA Student Ambassador Portal.
 * - Images (poster photo, social follow proof, LinkedIn post proof) are resized & JPEG-compressed
 *   so they stay tiny (typically 35–120 KB) in localStorage & Supabase Storage.
 * - Videos (5–10 min promo & campus awareness proofs) are stored as binary Blobs in IndexedDB
 *   with a lightweight compressed thumbnail frame & duration metadata so localStorage never overflows.
 */

const VIDEO_DB_NAME = "aadhyra_ambassador_videos_v1";
const VIDEO_STORE_NAME = "videos";

export interface CompressedImageResult {
  dataUrl: string;
  sizeKb: number;
  width: number;
  height: number;
}

export interface StoredVideoMeta {
  videoKey: string;
  fileName: string;
  mimeType: string;
  sizeMb: number;
  durationSec: number | null;
  thumbnailDataUrl: string | null;
  uploadedAt: string;
}

/** Resize & JPEG-compress any image file for minimal storage. */
export function compressImageToDataUrl(
  file: File,
  maxDim = 720,
  quality = 0.65
): Promise<CompressedImageResult> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Could not read image file."));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () =>
        reject(new Error("Unsupported image format. Please use JPG, PNG, or WebP."));
      img.onload = () => {
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          if (width >= height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, width);
        canvas.height = Math.max(1, height);
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          const fallback = String(reader.result);
          resolve({
            dataUrl: fallback,
            sizeKb: Math.round((fallback.length * 0.75) / 1024),
            width,
            height,
          });
          return;
        }
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const dataUrl = canvas.toDataURL("image/jpeg", quality);
        resolve({
          dataUrl,
          sizeKb: Math.max(1, Math.round((dataUrl.length * 0.75) / 1024)),
          width: canvas.width,
          height: canvas.height,
        });
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

function openVideoDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      reject(new Error("IndexedDB is not supported in this browser."));
      return;
    }
    const req = indexedDB.open(VIDEO_DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(VIDEO_STORE_NAME)) {
        db.createObjectStore(VIDEO_STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error("Failed to open video storage."));
  });
}

/** Extract lightweight duration & first-frame JPEG thumbnail from a video file. */
function extractVideoMetadata(
  file: File
): Promise<{ durationSec: number | null; thumbnailDataUrl: string | null }> {
  return new Promise((resolve) => {
    if (typeof document === "undefined") {
      resolve({ durationSec: null, thumbnailDataUrl: null });
      return;
    }
    const url = URL.createObjectURL(file);
    const video = document.createElement("video");
    let settled = false;

    const finish = (durationSec: number | null, thumbnailDataUrl: string | null) => {
      if (settled) return;
      settled = true;
      URL.revokeObjectURL(url);
      resolve({ durationSec, thumbnailDataUrl });
    };

    const timer = setTimeout(() => finish(null, null), 4000);

    video.preload = "metadata";
    video.muted = true;
    video.playsInline = true;
    video.src = url;

    video.onloadedmetadata = () => {
      const duration = Number.isFinite(video.duration) ? Math.round(video.duration) : null;
      try {
        video.currentTime = Math.min(1, (duration || 1) * 0.1);
      } catch {
        clearTimeout(timer);
        finish(duration, null);
      }
    };

    video.onseeked = () => {
      clearTimeout(timer);
      try {
        const w = 320;
        const h = video.videoWidth
          ? Math.max(120, Math.round((video.videoHeight * w) / video.videoWidth))
          : 180;
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        if (ctx) {
          ctx.drawImage(video, 0, 0, w, h);
          finish(
            Number.isFinite(video.duration) ? Math.round(video.duration) : null,
            canvas.toDataURL("image/jpeg", 0.55)
          );
          return;
        }
      } catch {
        // Ignore canvas taint/failure
      }
      finish(Number.isFinite(video.duration) ? Math.round(video.duration) : null, null);
    };

    video.onerror = () => {
      clearTimeout(timer);
      finish(null, null);
    };
  });
}

/** Persist video blob in IndexedDB (minimal footprint outside localStorage). */
export async function saveVideoProofToIndexedDb(
  videoKey: string,
  file: File
): Promise<StoredVideoMeta> {
  const meta = await extractVideoMetadata(file);
  const db = await openVideoDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(VIDEO_STORE_NAME, "readwrite");
    tx.objectStore(VIDEO_STORE_NAME).put(file, videoKey);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error("Failed to save video proof."));
  });
  db.close();

  return {
    videoKey,
    fileName: file.name,
    mimeType: file.type || "video/mp4",
    sizeMb: Math.max(0.01, Number((file.size / (1024 * 1024)).toFixed(2))),
    durationSec: meta.durationSec,
    thumbnailDataUrl: meta.thumbnailDataUrl,
    uploadedAt: new Date().toISOString(),
  };
}

/** Retrieve an Object URL for inline playback of a stored video proof. */
export async function loadVideoProofUrl(videoKey: string): Promise<string | null> {
  try {
    const db = await openVideoDb();
    const blob = await new Promise<Blob | undefined>((resolve, reject) => {
      const tx = db.transaction(VIDEO_STORE_NAME, "readonly");
      const req = tx.objectStore(VIDEO_STORE_NAME).get(videoKey);
      req.onsuccess = () => resolve(req.result as Blob | undefined);
      req.onerror = () => reject(req.error);
    });
    db.close();
    if (!blob) return null;
    return URL.createObjectURL(blob);
  } catch {
    return null;
  }
}

export function formatDuration(seconds: number | null | undefined): string {
  if (!seconds || seconds <= 0) return "—";
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${String(secs).padStart(2, "0")}`;
}

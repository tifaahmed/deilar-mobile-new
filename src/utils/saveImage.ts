import { Capacitor, registerPlugin } from '@capacitor/core';
import { Directory, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';

const GallerySaver = registerPlugin<{ save(options: { data: string; filename: string }): Promise<{ path: string }> }>('GallerySaver');

const toBase64 = (blob: Blob) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(',')[1] ?? '');
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });

/**
 * Saves a PNG for the member. In the app it goes to the phone's gallery (Pictures/Deilar) — a WebView cannot save a
 * blob through `<a download>`, it only shows a notification. In a browser it is an ordinary download.
 */
export async function saveImage(blob: Blob, filename: string): Promise<void> {
  // iOS has no GallerySaver plugin (it is Android-only): the picture goes to the share sheet, where «Save Image» puts it in
  // Photos (NSPhotoLibraryAddUsageDescription) — the member chooses where it goes. Closing the sheet is not an error.
  if (Capacitor.getPlatform() === 'ios') {
    const saved = await Filesystem.writeFile({ path: filename, data: await toBase64(blob), directory: Directory.Cache });
    try {
      await Share.share({ files: [saved.uri] });
    } catch (e) {
      if (!/cancel/i.test(String((e as Error)?.message ?? e))) throw e;
    }
    return;
  }
  if (Capacitor.isNativePlatform()) {
    await GallerySaver.save({ data: await toBase64(blob), filename });
    return;
  }

  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

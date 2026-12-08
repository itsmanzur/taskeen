import { invoke } from '@tauri-apps/api/core';

const isTauri = () => typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
export const canSetWallpaper = () =>
  isTauri() && typeof navigator !== 'undefined' && /windows/i.test(navigator.userAgent);

const b64 = (dataUrl: string) => dataUrl.split(',')[1] || '';

/** Saves the PNG into Pictures\Taskeen and makes it the desktop wallpaper. Resolves to the saved path. */
export const setWallpaper = (pngDataUrl: string) => invoke<string>('set_wallpaper', { pngBase64: b64(pngDataUrl) });
/** Puts back the wallpaper that was active before Taskeen first changed it. */
export const restoreWallpaper = () => invoke<void>('restore_wallpaper');
export const wallpaperCanRestore = async (): Promise<boolean> => {
  if (!isTauri()) return false;
  try { return await invoke<boolean>('wallpaper_can_restore'); } catch { return false; }
};

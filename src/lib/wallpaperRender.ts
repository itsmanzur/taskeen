import type { TaskeenItem } from '../types';
import type { PosterTheme } from './poster';
import { drawWallpaper, ensureWallpaperFonts, wallpaperSize } from './wallpaper';

/** Draws one wallpaper off-screen at the screen's physical size and returns a PNG data URL (null if the item is not eligible). */
export async function renderWallpaperDataUrl(item: TaskeenItem, theme: PosterTheme, pronunciation: boolean): Promise<string | null> {
  await ensureWallpaperFonts();
  const { width, height } = wallpaperSize(window.screen?.width || 0, window.screen?.height || 0, window.devicePixelRatio || 1);
  const c = document.createElement('canvas');
  c.width = width; c.height = height;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  return drawWallpaper(ctx, item, { theme, pronunciation }, width, height) ? c.toDataURL('image/png') : null;
}

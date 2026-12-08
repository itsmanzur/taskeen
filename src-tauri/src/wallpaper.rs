//! Set the desktop wallpaper from a PNG made in the app, and put the previous one back.
//!
//! The image is written to Pictures\Taskeen (a normal, non-virtualised folder, so Explorer can read it even
//! when the app runs from an MSIX package). The wallpaper that was active before our first change is
//! remembered in the app data folder so the user can always restore it. Windows only; elsewhere the
//! commands return a clear error and change nothing.

use std::fs;
use std::path::Path;

pub const MAX_BYTES: usize = 40 * 1024 * 1024;
pub const FILE_PREFIX: &str = "taskeen-wallpaper-";
pub const PREV_FILE: &str = "wallpaper_prev.txt";

pub fn is_png(bytes: &[u8]) -> bool {
    bytes.len() > 8 && bytes[..8] == [0x89, b'P', b'N', b'G', 0x0D, 0x0A, 0x1A, 0x0A]
}

/// True for files this feature created (and so may delete): `taskeen-wallpaper-<digits>.png`.
pub fn is_our_file(name: &str) -> bool {
    match name.strip_prefix(FILE_PREFIX).and_then(|r| r.strip_suffix(".png")) {
        Some(mid) => !mid.is_empty() && mid.chars().all(|c| c.is_ascii_digit()),
        None => false,
    }
}

/// Deletes our earlier wallpaper files in `dir`, keeping `keep` (if any). Never touches other files.
pub fn remove_ours(dir: &Path, keep: Option<&Path>) {
    let Ok(rd) = fs::read_dir(dir) else { return };
    for e in rd.flatten() {
        let p = e.path();
        let name = e.file_name().to_string_lossy().to_string();
        if is_our_file(&name) && keep.map_or(true, |k| k != p) {
            let _ = fs::remove_file(&p);
        }
    }
}

#[cfg(windows)]
mod sys {
    use std::ffi::c_void;
    use std::os::windows::ffi::OsStrExt;

    #[link(name = "user32")]
    extern "system" {
        fn SystemParametersInfoW(ui_action: u32, ui_param: u32, pv_param: *mut c_void, f_win_ini: u32) -> i32;
    }
    const SPI_SETDESKWALLPAPER: u32 = 0x0014;
    const SPI_GETDESKWALLPAPER: u32 = 0x0073;
    const SPIF_UPDATEINIFILE: u32 = 0x01;
    const SPIF_SENDCHANGE: u32 = 0x02;

    /// Path of the current wallpaper ("" when none / a solid colour).
    pub fn current() -> Result<String, String> {
        let mut buf = [0u16; 520];
        let ok = unsafe { SystemParametersInfoW(SPI_GETDESKWALLPAPER, buf.len() as u32, buf.as_mut_ptr() as *mut c_void, 0) };
        if ok == 0 {
            return Err("বর্তমান ওয়ালপেপার জানা গেল না".to_string());
        }
        let len = buf.iter().position(|&c| c == 0).unwrap_or(buf.len());
        Ok(String::from_utf16_lossy(&buf[..len]))
    }

    pub fn set(path: &str) -> Result<(), String> {
        let mut wide: Vec<u16> = std::ffi::OsStr::new(path).encode_wide().chain(std::iter::once(0)).collect();
        let ok = unsafe {
            SystemParametersInfoW(SPI_SETDESKWALLPAPER, 0, wide.as_mut_ptr() as *mut c_void, SPIF_UPDATEINIFILE | SPIF_SENDCHANGE)
        };
        if ok == 0 {
            Err("Windows ওয়ালপেপার বদলাতে দেয়নি".to_string())
        } else {
            Ok(())
        }
    }
}

#[cfg(not(windows))]
mod sys {
    pub fn current() -> Result<String, String> {
        Err("ওয়ালপেপার বসানো এখন শুধু Windows-এ চলে".to_string())
    }
    pub fn set(_path: &str) -> Result<(), String> {
        Err("ওয়ালপেপার বসানো এখন শুধু Windows-এ চলে".to_string())
    }
}

// ---- tauri commands ----------------------------------------------------------------------------

use tauri::Manager;

fn pictures_dir(app: &tauri::AppHandle) -> Result<std::path::PathBuf, String> {
    let base = app.path().picture_dir().map_err(|_| "Pictures ফোল্ডার পাওয়া যায়নি".to_string())?;
    let dir = base.join("Taskeen");
    fs::create_dir_all(&dir).map_err(|e| format!("ফোল্ডার তৈরি করা যায়নি: {e}"))?;
    Ok(dir)
}

fn prev_path(app: &tauri::AppHandle) -> Result<std::path::PathBuf, String> {
    let dir = app.path().app_data_dir().map_err(|e| e.to_string())?;
    fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    Ok(dir.join(PREV_FILE))
}

/// Writes the PNG to Pictures\Taskeen and makes it the wallpaper. Returns the saved file path.
#[tauri::command(async)]
pub fn set_wallpaper(png_base64: String, app: tauri::AppHandle) -> Result<String, String> {
    use base64::{engine::general_purpose::STANDARD, Engine as _};
    if png_base64.len() > MAX_BYTES * 2 {
        return Err("ছবি অনেক বড়".to_string());
    }
    let bytes = STANDARD.decode(png_base64.as_bytes()).map_err(|e| e.to_string())?;
    if bytes.len() > MAX_BYTES || !is_png(&bytes) {
        return Err("ছবিটি সঠিক PNG নয়".to_string());
    }

    let dir = pictures_dir(&app)?;
    let ms = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|d| d.as_millis())
        .unwrap_or(0);
    let file = dir.join(format!("{FILE_PREFIX}{ms}.png"));
    fs::write(&file, &bytes).map_err(|e| format!("ছবি সংরক্ষণ করা যায়নি: {e}"))?;

    // Remember the user's own wallpaper the first time only (so "restore" never points at our image).
    let prev = prev_path(&app)?;
    let created_prev = if prev.exists() {
        false
    } else {
        match sys::current() {
            Ok(cur) => {
                let ours = Path::new(&cur).file_name().map_or(false, |n| is_our_file(&n.to_string_lossy()));
                fs::write(&prev, if ours { String::new() } else { cur }).map_err(|e| e.to_string())?;
                true
            }
            Err(e) => {
                let _ = fs::remove_file(&file);
                return Err(e);
            }
        }
    };

    if let Err(e) = sys::set(&file.to_string_lossy()) {
        let _ = fs::remove_file(&file);
        if created_prev {
            let _ = fs::remove_file(&prev);
        }
        return Err(e);
    }
    remove_ours(&dir, Some(&file));
    Ok(file.to_string_lossy().to_string())
}

/// Puts back the wallpaper that was active before the first change made by Taskeen.
#[tauri::command(async)]
pub fn restore_wallpaper(app: tauri::AppHandle) -> Result<(), String> {
    let prev = prev_path(&app)?;
    let text = fs::read_to_string(&prev).map_err(|_| "আগের ওয়ালপেপারের তথ্য পাওয়া যায়নি".to_string())?;
    let path = text.trim();
    if !path.is_empty() && !Path::new(path).exists() {
        return Err("আগের ওয়ালপেপার ছবিটি আর নেই; Windows-এর Personalization থেকে বেছে নিন".to_string());
    }
    sys::set(path)?;
    let _ = fs::remove_file(&prev);
    if let Ok(dir) = pictures_dir(&app) {
        remove_ours(&dir, None);
    }
    Ok(())
}

/// Whether there is a previous wallpaper to put back.
#[tauri::command]
pub fn wallpaper_can_restore(app: tauri::AppHandle) -> bool {
    prev_path(&app).map(|p| p.exists()).unwrap_or(false)
}

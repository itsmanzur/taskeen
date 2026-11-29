//! File handling for scheduled encrypted backups. Std-only so it can be unit-tested alone.

use std::fs;
use std::io::Write;
use std::path::{Path, PathBuf};

pub const PREFIX: &str = "taskeen-auto-";
pub const EXT: &str = ".taskeen-backup";
pub const MIN_KEEP: usize = 1;
pub const MAX_KEEP: usize = 100;

/// "2026-11-29T02:51:07Z" -> "20261129-025107"
pub fn stamp_from_rfc3339(s: &str) -> String {
    let digits: String = s.chars().filter(|c| c.is_ascii_digit()).take(14).collect();
    if digits.len() < 14 {
        return "00000000-000000".to_string();
    }
    format!("{}-{}", &digits[..8], &digits[8..14])
}

fn is_backup_name(name: &str) -> bool {
    name.starts_with(PREFIX) && name.ends_with(EXT)
}

/// Writes `content` atomically (temp file + rename) into `dir` and keeps only the newest `keep`
/// auto-backups. Only files matching `taskeen-auto-*.taskeen-backup` are ever touched.
pub fn write_rotating(dir: &Path, stamp: &str, content: &str, keep: usize) -> Result<PathBuf, String> {
    if !dir.is_absolute() {
        return Err("ব্যাকআপ ফোল্ডারের পাথ সম্পূর্ণ (absolute) হতে হবে".into());
    }
    if !dir.is_dir() {
        return Err("ব্যাকআপ ফোল্ডার পাওয়া যায়নি (ড্রাইভ বা ফোল্ডার সরানো হয়েছে?)".into());
    }
    if content.is_empty() {
        return Err("খালি ব্যাকআপ লেখা হবে না".into());
    }
    if !stamp.chars().all(|c| c.is_ascii_digit() || c == '-') {
        return Err("অবৈধ সময়চিহ্ন".into());
    }
    let keep = keep.clamp(MIN_KEEP, MAX_KEEP);
    let final_path = dir.join(format!("{}{}{}", PREFIX, stamp, EXT));
    let tmp_path = dir.join(format!(".{}{}.tmp", PREFIX, stamp));

    let write = || -> std::io::Result<()> {
        let mut f = fs::File::create(&tmp_path)?;
        f.write_all(content.as_bytes())?;
        f.sync_all()?;
        Ok(())
    };
    if let Err(e) = write() {
        let _ = fs::remove_file(&tmp_path);
        return Err(format!("ব্যাকআপ লেখা যায়নি: {}", e));
    }
    // Verify what landed on disk before it can displace an older backup.
    let ok = fs::metadata(&tmp_path).map(|m| m.len() as usize == content.len()).unwrap_or(false);
    if !ok {
        let _ = fs::remove_file(&tmp_path);
        return Err("ব্যাকআপ ফাইলের আকার মেলেনি".into());
    }
    fs::rename(&tmp_path, &final_path).map_err(|e| {
        let _ = fs::remove_file(&tmp_path);
        format!("ব্যাকআপ চূড়ান্ত করা যায়নি: {}", e)
    })?;

    // Rotate: newest first by name (timestamps sort lexicographically).
    let mut names: Vec<String> = fs::read_dir(dir)
        .map_err(|e| e.to_string())?
        .filter_map(|e| e.ok())
        .filter(|e| e.file_type().map(|t| t.is_file()).unwrap_or(false))
        .filter_map(|e| e.file_name().into_string().ok())
        .filter(|n| is_backup_name(n))
        .collect();
    names.sort_by(|a, b| b.cmp(a));
    for old in names.into_iter().skip(keep) {
        let _ = fs::remove_file(dir.join(old));
    }
    Ok(final_path)
}


/// Common cloud-sync folders that exist on this machine: (label, path).
/// `drive_roots` are extra mount points to probe for Google Drive's "My Drive" (Windows drive letters).
pub fn cloud_candidates(home: &Path, onedrive_env: Option<&str>, drive_roots: &[PathBuf]) -> Vec<(String, PathBuf)> {
    let mut out: Vec<(String, PathBuf)> = Vec::new();
    let mut push = |label: &str, p: PathBuf| {
        if p.is_dir() && !out.iter().any(|(_, q)| *q == p) {
            out.push((label.to_string(), p));
        }
    };
    if let Some(od) = onedrive_env.filter(|s| !s.is_empty()) {
        push("OneDrive", PathBuf::from(od));
    }
    push("OneDrive", home.join("OneDrive"));
    // Work/school OneDrive: "OneDrive - <Org>"
    if let Ok(rd) = fs::read_dir(home) {
        let mut names: Vec<String> = rd.filter_map(|e| e.ok()).filter_map(|e| e.file_name().into_string().ok()).collect();
        names.sort();
        for n in names.iter().filter(|n| n.starts_with("OneDrive")) {
            push("OneDrive", home.join(n));
        }
    }
    push("Dropbox", home.join("Dropbox"));
    push("Google Drive", home.join("Google Drive"));
    push("Google Drive", home.join("Google Drive").join("My Drive"));
    push("Google Drive", home.join("My Drive"));
    // Windows: Google Drive for desktop mounts a virtual drive such as G:\My Drive
    for r in drive_roots {
        push("Google Drive", r.join("My Drive"));
    }
    // macOS: ~/Library/CloudStorage/GoogleDrive-<account>/My Drive, Dropbox, OneDrive-*
    let cs = home.join("Library").join("CloudStorage");
    if let Ok(rd) = fs::read_dir(&cs) {
        let mut names: Vec<String> = rd.filter_map(|e| e.ok()).filter_map(|e| e.file_name().into_string().ok()).collect();
        names.sort();
        for n in names {
            if n.starts_with("GoogleDrive-") {
                push("Google Drive", cs.join(&n).join("My Drive"));
            } else if n.starts_with("Dropbox") {
                push("Dropbox", cs.join(&n));
            } else if n.starts_with("OneDrive") {
                push("OneDrive", cs.join(&n));
            }
        }
    }
    push("iCloud Drive", home.join("Library").join("Mobile Documents").join("com~apple~CloudDocs"));
    push("iCloud Drive", home.join("iCloudDrive"));
    out
}

/// Creates (if needed) and returns `<base>/Taskeen-Backup`.
pub fn make_subfolder(base: &Path) -> Result<PathBuf, String> {
    if !base.is_absolute() || !base.is_dir() {
        return Err("ফোল্ডার পাওয়া যায়নি".into());
    }
    let sub = base.join("Taskeen-Backup");
    fs::create_dir_all(&sub).map_err(|e| format!("ফোল্ডার বানানো যায়নি: {}", e))?;
    Ok(sub)
}

/// Auto-backup files in `dir`, newest first: (file name, size in bytes).
pub fn list_backups(dir: &Path) -> Result<Vec<(String, u64)>, String> {
    if !dir.is_absolute() || !dir.is_dir() {
        return Err("ব্যাকআপ ফোল্ডার পাওয়া যায়নি".into());
    }
    let mut v: Vec<(String, u64)> = fs::read_dir(dir)
        .map_err(|e| e.to_string())?
        .filter_map(|e| e.ok())
        .filter_map(|e| {
            let name = e.file_name().into_string().ok()?;
            let meta = e.metadata().ok()?;
            (meta.is_file() && is_backup_name(&name)).then_some((name, meta.len()))
        })
        .collect();
    v.sort_by(|a, b| b.0.cmp(&a.0));
    Ok(v)
}

/// Reads one auto-backup by bare file name (no path separators allowed).
pub fn read_backup(dir: &Path, name: &str) -> Result<String, String> {
    if name.contains('/') || name.contains('\\') || name.contains("..") || !is_backup_name(name) {
        return Err("অবৈধ ব্যাকআপ ফাইলের নাম".into());
    }
    if !dir.is_absolute() || !dir.is_dir() {
        return Err("ব্যাকআপ ফোল্ডার পাওয়া যায়নি".into());
    }
    let path = dir.join(name);
    let len = fs::metadata(&path).map_err(|e| e.to_string())?.len();
    if len > 200 * 1024 * 1024 {
        return Err("ফাইল অনেক বড়".into());
    }
    fs::read_to_string(&path).map_err(|e| e.to_string())
}

#[cfg(test)]
mod tests {
    use super::*;

    fn tmpdir(tag: &str) -> PathBuf {
        let d = std::env::temp_dir().join(format!("taskeen-ab-{}-{}", tag, std::process::id()));
        let _ = fs::remove_dir_all(&d);
        fs::create_dir_all(&d).unwrap();
        d
    }

    #[test]
    fn stamp_format() {
        assert_eq!(stamp_from_rfc3339("2026-11-29T02:51:07Z"), "20261129-025107");
        assert_eq!(stamp_from_rfc3339("junk"), "00000000-000000");
    }

    #[test]
    fn rotates_and_spares_foreign_files() {
        let d = tmpdir("rot");
        fs::write(d.join("notes.txt"), "mine").unwrap();
        fs::write(d.join("taskeen-2026.taskeen-backup"), "manual").unwrap();
        for i in 1..=5 {
            write_rotating(&d, &format!("2026112{}-000000", i), "data", 3).unwrap();
        }
        let mut left: Vec<String> = fs::read_dir(&d).unwrap().map(|e| e.unwrap().file_name().into_string().unwrap()).collect();
        left.sort();
        assert_eq!(
            left,
            vec![
                "notes.txt",
                "taskeen-2026.taskeen-backup",
                "taskeen-auto-20261123-000000.taskeen-backup",
                "taskeen-auto-20261124-000000.taskeen-backup",
                "taskeen-auto-20261125-000000.taskeen-backup",
            ]
        );
        assert!(!fs::read_dir(&d).unwrap().any(|e| e.unwrap().file_name().to_string_lossy().ends_with(".tmp")));
        let _ = fs::remove_dir_all(&d);
    }

    #[test]
    fn rejects_bad_input() {
        let d = tmpdir("bad");
        assert!(write_rotating(Path::new("relative"), "1", "x", 3).is_err());
        assert!(write_rotating(&d.join("missing"), "1", "x", 3).is_err());
        assert!(write_rotating(&d, "1", "", 3).is_err());
        assert!(write_rotating(&d, "../evil", "x", 3).is_err());
        // keep=0 is clamped to 1, never deletes the file just written
        let p = write_rotating(&d, "20260101-000000", "x", 0).unwrap();
        assert!(p.exists());
        let _ = fs::remove_dir_all(&d);
    }

    #[test]
    fn cloud_list_read_and_subfolder() {
        let home = tmpdir("home");
        fs::create_dir_all(home.join("Dropbox")).unwrap();
        fs::create_dir_all(home.join("OneDrive")).unwrap();
        let fake_g = tmpdir("gdrive");
        fs::create_dir_all(fake_g.join("My Drive")).unwrap();
        let c = cloud_candidates(&home, Some(home.join("OneDrive").to_str().unwrap()), &[fake_g.clone()]);
        let labels: Vec<&str> = c.iter().map(|x| x.0.as_str()).collect();
        assert_eq!(labels, vec!["OneDrive", "Dropbox", "Google Drive"]); // no duplicate OneDrive
        assert!(c[2].1.ends_with("My Drive"));
        let sub = make_subfolder(&home.join("Dropbox")).unwrap();
        assert!(sub.ends_with("Taskeen-Backup"));
        write_rotating(&sub, "20261101-000000", "AAA", 5).unwrap();
        write_rotating(&sub, "20261102-000000", "BBB", 5).unwrap();
        let l = list_backups(&sub).unwrap();
        assert_eq!(l[0].0, "taskeen-auto-20261102-000000.taskeen-backup");
        assert_eq!(read_backup(&sub, &l[1].0).unwrap(), "AAA");
        assert!(read_backup(&sub, "../x.taskeen-backup").is_err());
        assert!(read_backup(&sub, "notes.txt").is_err());
        let _ = fs::remove_dir_all(&home);
    }
}

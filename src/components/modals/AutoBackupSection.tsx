import { useCallback, useEffect, useState } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { AutoBackupConfig } from '../../hooks/useAutoBackup';
import { Notify } from '../../lib/constants';
import { getCryptoStatus, setSecureWritesFrozen } from '../../lib/secureStorage';

interface Props {
  cfg: AutoBackupConfig;
  update: (patch: Partial<AutoBackupConfig>) => void;
  runNow: () => Promise<boolean>;
  notify: Notify;
  reloadAllUserData: () => Promise<void>;
  onClose: () => void;
}

interface CloudFolder { label: string; path: string }
interface BackupFile { name: string; size: number }

/** taskeen-auto-20261129-025107.taskeen-backup (UTC) -> local date string */
export function backupNameToDate(name: string): string {
  const m = /^taskeen-auto-(\d{4})(\d{2})(\d{2})-(\d{2})(\d{2})(\d{2})\./.exec(name);
  if (!m) return name;
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6]));
  return d.toLocaleString('bn-BD');
}

const CLOUD_DOWNLOAD: Record<string, string> = {
  'OneDrive': 'https://www.microsoft.com/microsoft-365/onedrive/download',
  'Google Drive': 'https://www.google.com/drive/download/',
  'Dropbox': 'https://www.dropbox.com/install',
};

const fmtSize = (n: number) => (n > 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);

function Step({ n, title, done, children }: { n: number; title: string; done: boolean; children: React.ReactNode }) {
  return (
    <div className="flex gap-2.5">
      <div className={`shrink-0 w-6 h-6 rounded-full text-[11px] font-bold flex items-center justify-center ${done ? 'bg-[#0E5A45] text-white' : 'bg-[#E3E9E6] text-[#5B6B66]'}`}>
        {done ? '✓' : n.toLocaleString('bn-BD')}
      </div>
      <div className="flex-1 space-y-1.5">
        <p className="font-semibold">{title}</p>
        {children}
      </div>
    </div>
  );
}

export default function AutoBackupSection({ cfg, update, runNow, notify, reloadAllUserData, onClose }: Props) {
  const [hasPass, setHasPass] = useState<boolean>(false);
  const [pass, setPass] = useState<string>('');
  const [busy, setBusy] = useState<boolean>(false);
  const [clouds, setClouds] = useState<CloudFolder[]>([]);
  const [files, setFiles] = useState<BackupFile[] | null>(null);
  const [restorePass, setRestorePass] = useState<string>('');
  const [confirming, setConfirming] = useState<string>('');

  useEffect(() => {
    invoke<boolean>('auto_backup_has_passphrase').then(setHasPass).catch(() => setHasPass(false));
    invoke<CloudFolder[]>('detect_cloud_folders').then(setClouds).catch(() => setClouds([]));
  }, []);

  const loadFiles = useCallback(async () => {
    if (!cfg.folder) return;
    try {
      setFiles(await invoke<BackupFile[]>('auto_backup_list', { folder: cfg.folder }));
    } catch (err) {
      setFiles(null);
      notify(String(err));
    }
  }, [cfg.folder, notify]);

  const useCloud = async (c: CloudFolder) => {
    try {
      const sub = await invoke<string>('make_backup_subfolder', { base: c.path });
      update({ folder: sub, lastError: '' });
      notify(`${c.label}-এ ব্যাকআপ ফোল্ডার তৈরি হয়েছে`);
    } catch (err) {
      notify(String(err));
    }
  };

  const pickFolder = async () => {
    try {
      const f = await invoke<string | null>('pick_backup_folder');
      if (f) update({ folder: f, lastError: '' });
    } catch (err) {
      notify(String(err));
    }
  };

  const savePass = async () => {
    try {
      await invoke('auto_backup_set_passphrase', { passphrase: pass });
      setHasPass(true);
      setPass('');
      notify('পাসওয়ার্ড নিরাপদে কীচেইনে রাখা হয়েছে');
    } catch (err) {
      notify(String(err));
    }
  };

  const restore = async (name: string) => {
    try {
      setSecureWritesFrozen(true);
      const count = await invoke<number>('auto_backup_restore', { folder: cfg.folder, name, passphrase: restorePass || null });
      if (getCryptoStatus().enabled) {
        notify(`${count}টি রেকর্ড রিস্টোর হয়েছে — অ্যাপ রিলোড হচ্ছে`);
        window.setTimeout(() => window.location.reload(), 700);
        return;
      }
      setSecureWritesFrozen(false);
      await reloadAllUserData();
      onClose();
      notify(`${count}টি রেকর্ড রিস্টোর হয়েছে`);
    } catch (err) {
      setSecureWritesFrozen(false);
      setConfirming('');
      notify(String(err));
    }
  };

  const ready = hasPass && Boolean(cfg.folder);
  const last = cfg.lastRunAt ? new Date(cfg.lastRunAt).toLocaleString('bn-BD') : 'এখনও হয়নি';

  return (
    <div className="p-3 rounded-xl border border-[#0E5A45]/30 bg-[#0E5A45]/5 space-y-3">
      <div>
        <p className="font-semibold text-[#0A4736]">স্বয়ংক্রিয় ও অনলাইন ব্যাকআপ</p>
        <p className="text-[11px] text-[#5B6B66]">একবার সাজিয়ে নিন, এরপর অ্যাপ নিজে নিজেই ব্যাকআপ রাখবে। OneDrive/Dropbox/Google Drive বাছলে কপি অনলাইনেও থাকবে।</p>
      </div>

      <Step n={1} title="কোথায় রাখবেন?" done={Boolean(cfg.folder)}>
        <div className="flex flex-wrap gap-1.5">
          {['OneDrive', 'Google Drive', 'Dropbox'].map((label) => {
            const found = clouds.find((c) => c.label === label);
            return (
              <button
                key={label}
                onClick={() => {
                  if (found) { void useCloud(found); return; }
                  notify(`${label} এই পিসিতে নেই — ব্রাউজারে ডাউনলোড পাতা খুলছি। ইনস্টল ও সাইন-ইনের পর অ্যাপ আবার খুলে এখানে ফিরুন`, 7000);
                  invoke('open_external_url', { url: CLOUD_DOWNLOAD[label] }).catch((err) => notify(String(err)));
                }}
                className={`px-2.5 py-1.5 rounded-lg border font-semibold ${found ? 'border-[#0E5A45] text-[#0A4736] bg-white' : 'border-[#DCE3E0] text-[#9AA7A2] bg-[#F4F7F5]'}`}
              >
                ☁ {label}
              </button>
            );
          })}
          {clouds.some((c) => c.label === 'iCloud Drive') && (
            <button onClick={() => useCloud(clouds.find((c) => c.label === 'iCloud Drive')!)} className="px-2.5 py-1.5 rounded-lg border border-[#0E5A45] text-[#0A4736] font-semibold bg-white">☁ iCloud Drive</button>
          )}
          <button onClick={pickFolder} className="px-2.5 py-1.5 rounded-lg border border-[#C9D3CF] bg-white">📁 অন্য ফোল্ডার</button>
        </div>
        <p className="text-[10px] text-[#5B6B66]">ধূসর বোতাম মানে ওই অ্যাপ এই পিসিতে পাওয়া যায়নি — চাপলে ব্রাউজারে তার ডাউনলোড পাতা খুলবে। স্বয়ংক্রিয় ব্যাকআপের জন্য ডেস্কটপ অ্যাপ লাগে, শুধু ওয়েবসাইটে সাইন-ইন যথেষ্ট নয়।</p>
        {cfg.folder && <p className="text-[11px] text-[#0A4736] break-all">✓ {cfg.folder}</p>}
      </Step>

      <Step n={2} title="পাসওয়ার্ড দিন" done={hasPass}>
        {hasPass ? (
          <div className="flex items-center justify-between text-[11px]">
            <span className="text-[#0A4736]">কীচেইনে সংরক্ষিত</span>
            <button
              className="underline text-[#8B2D2D]"
              onClick={async () => {
                try {
                  await invoke('auto_backup_clear_passphrase');
                  setHasPass(false);
                  update({ enabled: false });
                } catch (err) {
                  notify(String(err));
                }
              }}
            >
              বদলান / মুছুন
            </button>
          </div>
        ) : (
          <>
            <div className="flex gap-2">
              <input type="password" value={pass} onChange={(e) => setPass(e.target.value)} placeholder="কমপক্ষে ১০ অক্ষর" className="flex-1 px-2.5 py-1.5 rounded border bg-white" />
              <button onClick={savePass} disabled={pass.trim().length < 10} className="px-3 rounded-lg bg-[#0E5A45] text-white font-semibold disabled:opacity-50">সেভ</button>
            </div>
            <p className="text-[10px] text-[#8B2D2D]">এই পাসওয়ার্ড হারালে ব্যাকআপ খোলা যাবে না। অন্য জায়গায় লিখে রাখুন।</p>
          </>
        )}
      </Step>

      <Step n={3} title="চালু করুন" done={cfg.enabled && ready}>
        <label className="flex items-center gap-1.5">
          <input type="checkbox" checked={cfg.enabled} disabled={!ready} onChange={(e) => update({ enabled: e.target.checked, lastError: '' })} />
          <span>নিজে নিজে ব্যাকআপ নিন{!ready && ' (আগে ১ ও ২ শেষ করুন)'}</span>
        </label>
        <div className="grid grid-cols-2 gap-2">
          <select value={cfg.everyHours} onChange={(e) => update({ everyHours: Number(e.target.value) })} className="px-2 py-1.5 rounded border bg-white">
            <option value={6}>প্রতি ৬ ঘণ্টায়</option>
            <option value={24}>প্রতিদিন</option>
            <option value={168}>প্রতি সপ্তাহে</option>
          </select>
          <select value={cfg.keep} onChange={(e) => update({ keep: Number(e.target.value) })} className="px-2 py-1.5 rounded border bg-white">
            {[3, 7, 14, 30].map((n) => <option key={n} value={n}>শেষ {n.toLocaleString('bn-BD')}টি রাখুন</option>)}
          </select>
        </div>
        <div className="flex items-center justify-between text-[11px]">
          <span className={cfg.lastError ? 'text-[#8B2D2D]' : 'text-[#5B6B66]'}>
            {cfg.lastError ? `⚠ ${cfg.lastError}` : `শেষ ব্যাকআপ: ${last}`}
          </span>
          <button
            disabled={!ready || busy}
            onClick={async () => {
              setBusy(true);
              const ok = await runNow();
              setBusy(false);
              notify(ok ? 'ব্যাকআপ তৈরি হয়েছে' : 'ব্যাকআপ ব্যর্থ হয়েছে');
              if (ok && files) void loadFiles();
            }}
            className="px-3 py-1 rounded-lg border border-[#0E5A45] text-[#0A4736] font-semibold bg-white disabled:opacity-50"
          >
            {busy ? '…' : 'এখনই নিন'}
          </button>
        </div>
      </Step>

      {cfg.folder && (
        <details onToggle={(e) => { if ((e.currentTarget as HTMLDetailsElement).open) void loadFiles(); }} className="rounded-lg bg-white border border-[#DCE3E0] p-2">
          <summary className="cursor-pointer font-semibold">এই ফোল্ডারের ব্যাকআপ থেকে ফেরত আনুন</summary>
          <div className="mt-2 space-y-1.5">
            {!hasPass && (
              <input type="password" value={restorePass} onChange={(e) => setRestorePass(e.target.value)} placeholder="ব্যাকআপের পাসওয়ার্ড" className="w-full px-2.5 py-1.5 rounded border" />
            )}
            {files === null && <p className="text-[11px] text-[#5B6B66]">লোড হচ্ছে…</p>}
            {files && files.length === 0 && <p className="text-[11px] text-[#5B6B66]">এখনও কোনো স্বয়ংক্রিয় ব্যাকআপ নেই।</p>}
            {files && files.map((f) => (
              <div key={f.name} className="flex items-center justify-between gap-2 text-[11px] py-1 border-b border-[#EEF2F0]">
                <span>{backupNameToDate(f.name)} <span className="text-[#5B6B66]">· {fmtSize(f.size)}</span></span>
                {confirming === f.name ? (
                  <span className="flex gap-1">
                    <button onClick={() => restore(f.name)} className="px-2 py-0.5 rounded bg-[#8B2D2D] text-white">হ্যাঁ, বর্তমান ডেটা বদলান</button>
                    <button onClick={() => setConfirming('')} className="px-2 py-0.5 rounded border">না</button>
                  </span>
                ) : (
                  <button onClick={() => setConfirming(f.name)} className="px-2 py-0.5 rounded border border-[#0E5A45] text-[#0A4736]">ফেরত আনুন</button>
                )}
              </div>
            ))}
          </div>
        </details>
      )}
    </div>
  );
}

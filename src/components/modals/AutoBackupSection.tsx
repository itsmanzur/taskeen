import { useEffect, useState } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { AutoBackupConfig } from '../../hooks/useAutoBackup';
import { Notify } from '../../lib/constants';

interface Props {
  cfg: AutoBackupConfig;
  update: (patch: Partial<AutoBackupConfig>) => void;
  runNow: () => Promise<boolean>;
  notify: Notify;
}

export default function AutoBackupSection({ cfg, update, runNow, notify }: Props) {
  const [hasPass, setHasPass] = useState<boolean>(false);
  const [pass, setPass] = useState<string>('');
  const [busy, setBusy] = useState<boolean>(false);

  useEffect(() => {
    invoke<boolean>('auto_backup_has_passphrase').then(setHasPass).catch(() => setHasPass(false));
  }, []);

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

  const ready = hasPass && Boolean(cfg.folder);
  const last = cfg.lastRunAt ? new Date(cfg.lastRunAt).toLocaleString('bn-BD') : 'এখনও হয়নি';

  return (
    <div className="p-3 rounded-xl border border-[#DCE3E0] space-y-2">
      <div className="flex items-center justify-between">
        <p className="font-semibold">স্বয়ংক্রিয় ব্যাকআপ</p>
        <label className="flex items-center gap-1.5">
          <input
            type="checkbox"
            checked={cfg.enabled}
            disabled={!ready}
            onChange={(e) => update({ enabled: e.target.checked, lastError: '' })}
          />
          <span>চালু</span>
        </label>
      </div>

      <div className="flex gap-2 items-center">
        <button onClick={pickFolder} className="px-3 py-1.5 rounded-lg border border-[#0E5A45] text-[#0A4736] font-semibold">
          ফোল্ডার বাছুন
        </button>
        <span className="truncate text-[11px] text-[#5B6B66]" title={cfg.folder}>{cfg.folder || 'কোনো ফোল্ডার নেই'}</span>
      </div>

      {hasPass ? (
        <div className="flex items-center justify-between text-[11px]">
          <span className="text-[#0A4736]">✓ পাসওয়ার্ড কীচেইনে সংরক্ষিত</span>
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
            মুছুন
          </button>
        </div>
      ) : (
        <div className="flex gap-2">
          <input
            type="password"
            value={pass}
            onChange={(e) => setPass(e.target.value)}
            placeholder="ব্যাকআপের পাসওয়ার্ড (কমপক্ষে ১০ অক্ষর)"
            className="flex-1 px-2.5 py-1.5 rounded border bg-white"
          />
          <button onClick={savePass} disabled={pass.trim().length < 10} className="px-3 rounded-lg bg-[#0E5A45] text-white font-semibold disabled:opacity-50">
            সেভ
          </button>
        </div>
      )}

      <div className="grid grid-cols-2 gap-2">
        <label className="space-y-1">
          <span className="text-[11px] text-[#5B6B66]">কত সময় পরপর</span>
          <select
            value={cfg.everyHours}
            onChange={(e) => update({ everyHours: Number(e.target.value) })}
            className="w-full px-2 py-1.5 rounded border bg-white"
          >
            <option value={6}>৬ ঘণ্টা</option>
            <option value={24}>প্রতিদিন</option>
            <option value={168}>প্রতি সপ্তাহে</option>
          </select>
        </label>
        <label className="space-y-1">
          <span className="text-[11px] text-[#5B6B66]">শেষ কয়টি রাখবেন</span>
          <select value={cfg.keep} onChange={(e) => update({ keep: Number(e.target.value) })} className="w-full px-2 py-1.5 rounded border bg-white">
            {[3, 7, 14, 30].map((n) => (
              <option key={n} value={n}>{n.toLocaleString('bn-BD')}টি</option>
            ))}
          </select>
        </label>
      </div>

      <div className="flex items-center justify-between text-[11px]">
        <span className="text-[#5B6B66]">শেষ ব্যাকআপ: {last}</span>
        <button
          disabled={!ready || busy}
          onClick={async () => {
            setBusy(true);
            const ok = await runNow();
            setBusy(false);
            notify(ok ? 'ব্যাকআপ তৈরি হয়েছে' : 'ব্যাকআপ ব্যর্থ হয়েছে');
          }}
          className="px-3 py-1 rounded-lg border border-[#0E5A45] text-[#0A4736] font-semibold disabled:opacity-50"
        >
          এখনই নিন
        </button>
      </div>
      {cfg.lastError && <p className="text-[11px] text-[#8B2D2D]">ত্রুটি: {cfg.lastError}</p>}
      <p className="text-[10px] text-[#5B6B66]">
        ফাইলগুলো এনক্রিপ্টেড; Dropbox/Google Drive-এর সিঙ্ক-করা ফোল্ডার বাছলে অনলাইন কপিও থাকবে। পাসওয়ার্ড হারালে ব্যাকআপ খোলা যাবে না, তাই আলাদা জায়গায় লিখে রাখুন।
      </p>
    </div>
  );
}

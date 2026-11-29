import { useCallback, useEffect, useRef, useState } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { Notify } from '../lib/constants';

export const AUTO_BACKUP_KEY = 'taskeen_autobackup_v1';
const CHECK_EVERY_MS = 30 * 60 * 1000;
const FIRST_CHECK_MS = 20 * 1000;

export interface AutoBackupConfig {
  enabled: boolean;
  folder: string;
  keep: number;
  everyHours: number;
  lastRunAt: number; // epoch ms of the last successful backup
  lastFile: string;
  lastError: string;
}

export const DEFAULT_AUTO_BACKUP: AutoBackupConfig = {
  enabled: false,
  folder: '',
  keep: 7,
  everyHours: 24,
  lastRunAt: 0,
  lastFile: '',
  lastError: '',
};

export function readAutoBackupConfig(): AutoBackupConfig {
  try {
    const raw = JSON.parse(localStorage.getItem(AUTO_BACKUP_KEY) || '{}');
    return { ...DEFAULT_AUTO_BACKUP, ...raw };
  } catch {
    return { ...DEFAULT_AUTO_BACKUP };
  }
}

export function isBackupDue(cfg: AutoBackupConfig, now: number): boolean {
  if (!cfg.enabled || !cfg.folder) return false;
  return now - cfg.lastRunAt >= cfg.everyHours * 3600 * 1000;
}

/** Scheduled encrypted backups into a user-chosen folder. The passphrase lives only in the OS keychain. */
export function useAutoBackup(notify: Notify, locked: boolean) {
  const [cfg, setCfg] = useState<AutoBackupConfig>(readAutoBackupConfig);
  const busy = useRef(false);
  const cfgRef = useRef(cfg);
  cfgRef.current = cfg;

  const update = useCallback((patch: Partial<AutoBackupConfig>) => {
    setCfg((prev) => {
      const next = { ...prev, ...patch };
      try { localStorage.setItem(AUTO_BACKUP_KEY, JSON.stringify(next)); } catch { /* ignore */ }
      return next;
    });
  }, []);

  const runNow = useCallback(async (): Promise<boolean> => {
    const c = cfgRef.current;
    if (busy.current || !c.folder) return false;
    busy.current = true;
    try {
      const file = await invoke<string>('auto_backup_run', { folder: c.folder, keep: c.keep });
      update({ lastRunAt: Date.now(), lastFile: file, lastError: '' });
      return true;
    } catch (err) {
      const msg = String(err);
      const first = !cfgRef.current.lastError;
      update({ lastError: msg });
      if (first) notify(`স্বয়ংক্রিয় ব্যাকআপ ব্যর্থ: ${msg}`, 8000);
      return false;
    } finally {
      busy.current = false;
    }
  }, [notify, update]);

  useEffect(() => {
    if (locked) return;
    const check = () => {
      if (isBackupDue(cfgRef.current, Date.now())) void runNow();
    };
    const first = window.setTimeout(check, FIRST_CHECK_MS);
    const timer = window.setInterval(check, CHECK_EVERY_MS);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(timer);
    };
  }, [locked, runNow]);

  return { cfg, update, runNow };
}

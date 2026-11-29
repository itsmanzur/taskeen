import { invoke } from '@tauri-apps/api/core';
import { ReminderSettings } from '../../types';
import { Notify } from '../../lib/constants';
import { HijriRemindersApi } from '../../hooks/useHijriReminders';
import { TodayDuaApi } from '../../hooks/useTodayDua';

export default function ReminderModal({
  todayDua,
  hijri,
  reminders,
  setReminders,
  onClose,
  notify,
}: {
  todayDua: TodayDuaApi;
  hijri: HijriRemindersApi;
  reminders: ReminderSettings;
  setReminders: (r: ReminderSettings) => void;
  onClose: () => void;
  notify: Notify;
}) {
  return (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white text-[#0F1A17] w-full max-w-md rounded-2xl p-6 space-y-3 text-sm">
            <div className="flex justify-between items-center">
              <h3 className="font-serif-bn font-bold text-lg">রিমাইন্ডার সেটিংস</h3>
              <button onClick={() => onClose()}>✕</button>
            </div>
            <label className="flex justify-between"><span>রিমাইন্ডার চালু</span><input type="checkbox" checked={reminders.enabled} onChange={(e) => setReminders({ ...reminders, enabled: e.target.checked })} /></label>
            <label className="flex justify-between items-center">
              <span>বিরতি (মিনিট)</span>
              <select value={reminders.interval} onChange={(e) => setReminders({ ...reminders, interval: e.target.value })} className="px-2 py-1 rounded border text-xs">
                <option value="30">৩০ মিনিট</option>
                <option value="60">১ ঘণ্টা</option>
                <option value="120">২ ঘণ্টা</option>
              </select>
            </label>
            <label className="flex justify-between"><span>সাইলেন্ট / মিটিং মোড</span><input type="checkbox" checked={reminders.silent} onChange={(e) => setReminders({ ...reminders, silent: e.target.checked })} /></label>
            <label className="flex justify-between"><span>জুমআর দরূদ স্মরণ</span><input type="checkbox" checked={reminders.fridayDurood} onChange={(e) => setReminders({ ...reminders, fridayDurood: e.target.checked })} /></label>
            <div className="border-t border-[#DCE3E0] pt-3 space-y-2">
              <label className="flex justify-between font-semibold"><span>আজকের দোয়ার নোটিফিকেশন</span><input type="checkbox" checked={todayDua.prefs.enabled} onChange={(e) => todayDua.setPrefs({ ...todayDua.prefs, enabled: e.target.checked })} /></label>
              <label className={`flex justify-between items-center ${todayDua.prefs.enabled ? '' : 'opacity-50'}`}>
                <span>সময়</span>
                <select disabled={!todayDua.prefs.enabled} value={todayDua.prefs.hour} onChange={(e) => todayDua.setPrefs({ ...todayDua.prefs, hour: Number(e.target.value) })} className="px-2 py-1 rounded border text-xs">
                  {[5, 6, 7, 8, 9, 10, 12, 15, 18, 20].map((h) => <option key={h} value={h}>{h.toLocaleString('bn-BD', { useGrouping: false })}:০০</option>)}
                </select>
              </label>
              <p className="text-[11px] opacity-70">দোয়া, দরূদ ও ইস্তেগফার মিলিয়ে শুধু "যাচাইকৃত" ও কোনো রিভিউয়ে ত্রুটি-চিহ্নিত নয় এমন এন্ট্রি থেকে প্রতিদিন একটি। ফোকাস মোড চলাকালে নোটিফিকেশন আটকে থাকে, শেষে আসে।</p>
            </div>
            <div className="border-t border-[#DCE3E0] pt-3 space-y-2">
              <label className="flex justify-between font-semibold"><span>হিজরি দিনের রিমাইন্ডার</span><input type="checkbox" checked={hijri.prefs.enabled} onChange={(e) => hijri.setPrefs({ ...hijri.prefs, enabled: e.target.checked })} /></label>
              <p className="text-[11px] opacity-70">উপরের বিরতি ও সাইলেন্ট মোড থেকে আলাদা। রোজার দিনগুলোর আগের রাত ৮টায় এবং জুমআর সকাল ৭টায় জানাবে; অ্যাপ তখন বন্ধ থাকলে খুললেই জানাবে।</p>
              {([['bid', 'আইয়ামে বীজ (প্রতি মাসের ১৩-১৫)'], ['arafah', 'আরাফার দিন (৯ জিলহজ)'], ['ashura', 'আশুরা (১০ মুহাররম)'], ['friday', 'জুমআর দিন (সকালে)']] as const).map(([k, label]) => (
                <label key={k} className={`flex justify-between ${hijri.prefs.enabled ? '' : 'opacity-50'}`}><span>{label}</span><input type="checkbox" disabled={!hijri.prefs.enabled} checked={hijri.prefs[k]} onChange={(e) => hijri.setPrefs({ ...hijri.prefs, [k]: e.target.checked })} /></label>
              ))}
            </div>
            <div className="flex gap-2 pt-1">
              <button
                onClick={() => {
                  invoke('send_reminder_notification', {
                    title: 'তাসকীন — টেস্ট নোটিফিকেশন',
                    body: 'আলহামদুলিল্লাহ! ডেস্কটপ নোটিফিকেশন সঠিকভাবে কাজ করছে।',
                  })
                    .then(() => notify('নোটিফিকেশন পাঠানো হয়েছে'))
                    .catch(() => notify('ডেস্কটপ অ্যাপ মোডে নোটিফিকেশন কাজ করে'));
                }}
                className="flex-1 py-2 rounded-lg border border-[#0E5A45] text-[#0A4736] text-xs font-semibold"
              >
                টেস্ট নোটিফিকেশন
              </button>
              <button onClick={() => { onClose(); notify('রিমাইন্ডার সেভ হয়েছে'); }} className="flex-1 py-2 rounded-lg bg-[#0E5A45] text-white text-xs font-semibold">সেভ করুন</button>
            </div>
          </div>
        </div>
  );
}

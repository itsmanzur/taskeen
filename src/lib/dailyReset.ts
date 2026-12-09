/**
 * "দৈনিক আমল"-এর টিক প্রতিদিন নতুন হবে। `dailyDone` একটি সমতল map (সংরক্ষণ-কাঠামো অপরিবর্তিত রাখতে),
 * তাই কোন দিনের টিক সেটা একটি মার্কার-কী `__day:YYYY-MM-DD` দিয়ে রাখা হয়। আজকের মার্কার না থাকলে পুরনো টিক মুছে নতুন দিন শুরু।
 */
export const DAY_MARK = '__day:';

/** আজকের মার্কার থাকলে একই map (রেফারেন্স অপরিবর্তিত), না থাকলে শুধু আজকের মার্কারসহ নতুন map। */
export function rolloverDailyDone(done: Record<string, boolean>, todayKey: string): Record<string, boolean> {
  const mark = DAY_MARK + todayKey;
  if (done[mark]) return done;
  return { [mark]: true };
}

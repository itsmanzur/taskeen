# Microsoft Store — রিলিজ চেকলিস্ট (MSIX পথ)

## আপনার দিক
- [ ] Partner Center ড্যাশবোর্ডে ঢোকা: https://partner.microsoft.com/dashboard/apps-and-games/overview (না থাকলে https://developer.microsoft.com/microsoft-store/register/ → Individual)
- [ ] পরিচয় যাচাই (সরকারি আইডি + সেলফি) সম্পূর্ণ
- [ ] নতুন অ্যাপ → নাম রিজার্ভ ("Taskeen" ফাঁকা না থাকলে বিকল্প)
- [ ] Product management → **Product identity** থেকে তিনটি মান কপি: *Package/Identity/Name*, *Package/Identity/Publisher*, *Package/Properties/PublisherDisplayName*
- [ ] সেই মান `store/store-config.json`-এ বসানো (অথবা আমাকে পাঠান, আমি বসাব)
- [ ] `docs/store/PRIVACY.md`-এর ইমেইল বদলে পাবলিক URL-এ হোস্ট (GitHub Pages)
- [ ] স্ক্রিনশট ও 1:1 লোগো
- [ ] ১৭১ সূত্রের যাচাই (বিশেষত ১০টি অমিল) → `review:apply` → `build:db`
- [ ] সর্বশেষ ফিচারগুলো `Pull-Updates.bat` + `Start-Taskeen.bat` দিয়ে নিজের পিসিতে চালিয়ে দেখা (Rust বিল্ডসহ)

## প্যাকেজ বানানো (Windows পিসিতে)
1. Windows SDK আছে কিনা: `winget install Microsoft.WindowsSDK.10.0.26100`
2. টেস্ট বিল্ড: `Build-Msix.bat -SelfSign` → স্ক্রিপ্টের ছাপানো দুটো কমান্ড Admin PowerShell-এ চালিয়ে ইনস্টল
3. ইনস্টল-করা অ্যাপে দেখুন: চালু হয় কিনা, ডেটা সেভ হয় কিনা (বন্ধ করে আবার খুলুন), নোটিফিকেশন আসে কিনা, গ্লোবাল শর্টকাট, PDF/পোস্টার সেভ-ডায়ালগ, সূত্র যাচাই (ইন্টারনেট), ট্রে
4. টেস্ট শেষে আনইনস্টল: `Get-AppxPackage Taskeen.Local | Remove-AppxPackage`
5. Store বিল্ড (identity বসানোর পর): `Build-Msix.bat` → `store\out\Taskeen_0.4.3.0_x64.msix` (আনসাইনড; Store সই করে — জমার আগে Partner Center-এর নথিতে এটা আবার মিলিয়ে নেব)

## জমা দেওয়া
- [ ] Pricing & availability: ফ্রি, বাজার নির্বাচন
- [ ] Properties: বিভাগ, গোপনীয়তা URL, সাপোর্ট ঠিকানা, রেটিং প্রশ্নাবলি
- [ ] Packages: `.msix` আপলোড
- [ ] Store listing: `docs/store/LISTING.md` থেকে বাংলা ও ইংরেজি বর্ণনা, স্ক্রিনশট, লোগো
- [ ] Submission options: certification notes (LISTING.md-র শেষ অংশ থেকে)
- [ ] Submit → সাধারণত কয়েক দিনের মধ্যে ফলাফল
- [ ] পরের রিলিজে `tauri.conf.json`-এর ভার্সন বাড়ান (Store-এ প্রতিবার বড় ভার্সন লাগে)

## নিয়ন্ত্রিত অজানা (প্রথম টেস্টেই ধরা পড়বে)
- MSIX-এ `%APPDATA%`-লেখা ভার্চুয়ালাইজড হয়; অ্যাপের নিজের ডেটা ঠিকই থাকবে, কিন্তু আগের (Setup.exe) ইনস্টলের ডেটা নতুন প্যাকেজে আসবে না — দরকারে অ্যাপের এক্সপোর্ট/ইমপোর্ট ব্যবহার করুন
- WebView2 রানটাইম না থাকলে অ্যাপ খুলবে না (Windows 11-এ থাকে)

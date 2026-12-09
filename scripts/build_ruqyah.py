#!/usr/bin/env python3
"""Builds src/data/ruqyah.json (রুকইয়াহ শারইয়াহ, roadmap #25).

Rules (docs/RUQYAH_PLAN.md):
 * Every Quran passage is pulled from the Uthmani dataset (scripts/quran_text.py) - never typed.
 * Every hadith Arabic string is asserted to be a verbatim substring of the hadith dataset text
   (fawazahmed0/hadith-api; Muslim numbers use `arabicnumber`, i.e. the standard numbering).
 * Items stay `alim_approved: false` until the alim signs off; the app shows only approved items.
Usage: python3 scripts/build_ruqyah.py [--hadith-dir DIR]
"""
import json, os, re, sys, urllib.request
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import quran_text as Q

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
HD = sys.argv[sys.argv.index('--hadith-dir') + 1] if '--hadith-dir' in sys.argv else '/tmp/refc'
BASE = 'https://raw.githubusercontent.com/fawazahmed0/hadith-api/1/editions/'
BOOKS = {'bukhari': 'সহীহ বুখারী', 'muslim': 'সহীহ মুসলিম', 'abudawud': 'সুনানে আবু দাউদ',
         'tirmidhi': 'জামে তিরমিযী', 'ibnmajah': 'সুনানে ইবনে মাজাহ'}
BN = str.maketrans('0123456789', '০১২৩৪৫৬৭৮৯')

_cache = {}
def hadiths(b):
    if b not in _cache:
        p = os.path.join(HD, f'ara-{b}.json')
        if not os.path.exists(p):
            os.makedirs(HD, exist_ok=True); urllib.request.urlretrieve(f'{BASE}ara-{b}.json', p)
        _cache[b] = json.load(open(p, encoding='utf-8'))['hadiths']
    return _cache[b]

def htext(b, n):
    """Return (text, record). Muslim: `arabicnumber` is the standard number; "2201" matches 2201 or its first sub-number 2201.01."""
    for h in hadiths(b):
        an = str(h.get('arabicnumber', ''))
        if b == 'muslim':
            if an == str(n) or an == f'{n}.01':
                return h['text'], h
        elif str(h['hadithnumber']) == str(n):
            return h['text'], h
    raise SystemExit(f'hadith not found: {b} {n}')

NAMES = {'Al-Albani': 'আলবানী', 'Zubair Ali Zai': 'যুবাইর আলী যাঈ', 'Ahmad Muhammad Shakir': 'আহমাদ শাকির',
         'Muhammad Muhyi Al-Din Abdul Hamid': 'মুহিউদ্দীন আবদুল হামীদ', 'Shuaib Al Arnaut': 'শুআইব আরনাউত',
         'Muhammad Fouad Abd al-Baqi': 'ফুআদ আবদুল বাকী', 'Bashar Awad Maarouf': 'বাশশার আওয়াদ মারূফ'}
def bn_grade(g):
    g = g.replace('Isnaad', 'সনদ').replace('Lighairihi', 'লিগাইরিহি')
    for k, v in (('Sahih', 'সহীহ'), ('Hasan', 'হাসান'), ('Daif', 'দুর্বল')): g = g.replace(k, v)
    return g
def grades(h): return [f"{NAMES.get(g.get('name'), g.get('name'))}: {bn_grade(g['grade'])}" for g in h.get('grades', [])]

def src(b, n, grade=None, note=None):
    text, h = htext(b, n)
    s = {'book': BOOKS[b], 'number': str(n).translate(BN), 'grade': grade or ('; '.join(grades(h)) or 'সহীহ (বুখারী/মুসলিমে সংকলিত)')}
    if note: s['note'] = note
    return s

def _clusters(t):
    """Split into (canonical, original) grapheme clusters: a base char + its marks, marks order-insensitive."""
    out = []
    for ch in t:
        if '\u064b' <= ch <= '\u065f' or ch in '\u0670\u06d6\u06d7\u06da':
            if out: out[-1][1].append(ch)
        else:
            out.append([ch, []])
    return [(c + ''.join(sorted(m)), c + ''.join(m)) for c, m in out]

def need(b, n, arabic):
    """Find `arabic` in the hadith text, ignoring only the ORDER of vowel marks on a letter (typing vs dataset),
    and return the dataset's own spelling of that span. Fails if any letter or mark differs."""
    text, _ = htext(b, n)
    hay = _clusters(re.sub(r'\s+', ' ', text))
    nee = [c for c, _ in _clusters(arabic)]
    for i in range(len(hay) - len(nee) + 1):
        if [c for c, _ in hay[i:i + len(nee)]] == nee:
            return ''.join(o for _, o in hay[i:i + len(nee)])
    raise AssertionError(f'Arabic not found in {b} {n}: {arabic}')

def quran(*spans):
    return ' ۝ '.join(Q.rng(s, a, b) for s, a, b in spans)
def qsrc(*spans):
    return [{'book': 'আল-কুরআন', 'number': f'{s}:{a}' + (f'–{b}' if b != a else ''), 'grade': 'কুরআন'} for s, a, b in spans]

ITEMS = []
def add(**k):
    k.setdefault('alim_approved', False)
    k.setdefault('ikhtilaf_flag', False)
    k.setdefault('scholar_note', '')
    k.setdefault('bangla_pronunciation', '')
    ITEMS.append(k)

# ───────────── অংশ ক-১ : সহীহ হাদীসে প্রমাণিত আয়াত ─────────────
add(id='ruq-fatiha', section='core', kind='recitation', title_bn='সূরা আল-ফাতিহা দিয়ে রুকইয়াহ',
    arabic_uthmani=quran((1, 1, 7)),
    bangla_meaning='পরম করুণাময় অসীম দয়ালু আল্লাহর নামে। সকল প্রশংসা আল্লাহর, যিনি সমগ্র সৃষ্টির প্রতিপালক। যিনি পরম করুণাময়, অসীম দয়ালু। যিনি বিচার দিনের মালিক। আমরা কেবল আপনারই ইবাদত করি এবং কেবল আপনারই সাহায্য চাই। আমাদের সরল পথ দেখান— তাদের পথ, যাদের আপনি নিয়ামত দিয়েছেন; তাদের পথ নয়, যাদের ওপর আপনার গযব এসেছে এবং যারা পথভ্রষ্ট হয়েছে।',
    how_bn='সাহাবীরা সাপ/বিচ্ছুর দংশনে আক্রান্ত ব্যক্তির ওপর সূরা ফাতিহা পড়ে ফুঁ দিয়েছিলেন এবং নবী ﷺ তা অনুমোদন করেছেন। নবী ﷺ বলেছেন, "তুমি কীভাবে জানলে এটি রুকইয়াহ?"',
    sources=[src('bukhari', 5736), src('muslim', '2201'), src('muslim', '806', note='ফাতিহা ও বাকারার শেষ আয়াতকে "দুটি নূর" বলা হয়েছে')],
    primary_source='সহীহ বুখারী: ৫৭৩৬, সহীহ মুসলিম: ২২০১', hadith_grade='Sahih', recommended_count=7)

add(id='ruq-ayat-kursi', section='core', kind='ref', ref_id='dua-ayat-ul-kursi', title_bn='আয়াতুল কুরসী',
    how_bn='ঘুমানোর আগে পড়লে সকাল পর্যন্ত আল্লাহর পক্ষ থেকে একজন হেফাজতকারী থাকে এবং শয়তান কাছে আসতে পারে না।',
    sources=[src('bukhari', 2311)], primary_source='সহীহ বুখারী: ২৩১১', hadith_grade='Sahih')

add(id='ruq-baqarah-end', section='core', kind='recitation', title_bn='সূরা আল-বাকারার শেষ দুই আয়াত (২৮৫–২৮৬)',
    arabic_uthmani=quran((2, 285, 286)),
    bangla_meaning='রাসূল তাঁর প্রভুর পক্ষ থেকে যা নাযিল হয়েছে তাতে ঈমান এনেছেন, মুমিনরাও। সকলেই ঈমান এনেছে আল্লাহ, তাঁর ফেরেশতাগণ, তাঁর কিতাবসমূহ ও তাঁর রাসূলগণের প্রতি। (তারা বলে,) "আমরা তাঁর রাসূলগণের মধ্যে কোনো পার্থক্য করি না।" আর তারা বলে, "আমরা শুনলাম ও মানলাম; হে আমাদের প্রভু! আপনার ক্ষমা চাই, আর প্রত্যাবর্তন আপনারই কাছে।" আল্লাহ কারো ওপর তার সাধ্যের বাইরে দায়িত্ব চাপান না। সে যা অর্জন করেছে তার ফল তারই, আর যা করেছে তার দায়ও তারই। "হে আমাদের প্রভু! আমরা ভুলে গেলে বা ভুল করলে আমাদের পাকড়াও করবেন না। হে আমাদের প্রভু! আমাদের পূর্ববর্তীদের ওপর যেমন বোঝা চাপিয়েছিলেন, তেমন বোঝা আমাদের ওপর চাপাবেন না। হে আমাদের প্রভু! যা বহনের সামর্থ্য আমাদের নেই, তা আমাদের ওপর চাপাবেন না। আমাদের মার্জনা করুন, আমাদের ক্ষমা করুন, আমাদের প্রতি দয়া করুন। আপনিই আমাদের অভিভাবক; অতএব কাফির সম্প্রদায়ের বিরুদ্ধে আমাদের সাহায্য করুন।"',
    how_bn='যে ব্যক্তি রাতে এই দুই আয়াত পড়ে, তার জন্য এ দুটিই যথেষ্ট হয়ে যায়।',
    sources=[src('bukhari', 5009), src('muslim', '808.01'.split('.')[0], note='আবু মাসউদ আনসারী (রা.) থেকে'), src('muslim', '806')],
    primary_source='সহীহ বুখারী: ৫০০৯, সহীহ মুসলিম: ৮০৮', hadith_grade='Sahih', recommended_count=1)

add(id='ruq-three-quls', section='core', kind='recitation', title_bn='তিন কুল (ইখলাস, ফালাক, নাস)',
    arabic_uthmani=quran((112, 1, 4), (113, 1, 5), (114, 1, 6)),
    bangla_meaning='সূরা ইখলাস: বলুন, তিনি আল্লাহ, এক-অদ্বিতীয়। আল্লাহ অমুখাপেক্ষী। তিনি কাউকে জন্ম দেননি এবং তাঁকেও জন্ম দেওয়া হয়নি। আর তাঁর সমকক্ষ কেউ নেই।\n\nসূরা ফালাক: বলুন, আমি আশ্রয় চাই ভোরের প্রভুর কাছে— তিনি যা সৃষ্টি করেছেন তার অনিষ্ট থেকে; অন্ধকার রাতের অনিষ্ট থেকে যখন তা ছেয়ে যায়; গিঁটে ফুঁৎকারকারিণীদের অনিষ্ট থেকে; এবং হিংসুকের অনিষ্ট থেকে যখন সে হিংসা করে।\n\nসূরা নাস: বলুন, আমি আশ্রয় চাই মানুষের প্রভুর কাছে, মানুষের অধিপতির কাছে, মানুষের ইলাহের কাছে— আত্মগোপনকারী কুমন্ত্রণাদাতার অনিষ্ট থেকে, যে মানুষের অন্তরে কুমন্ত্রণা দেয়— জিন ও মানুষের মধ্য থেকে।',
    how_bn='নবী ﷺ অসুস্থ হলে নিজের ওপর মু\'আওয়িযাত পড়ে ফুঁ দিতেন (আয়েশা রা.)। ঘুমানোর আগে দুই হাত একত্র করে পড়ে ফুঁ দিয়ে সারা শরীরে হাত বুলাতেন। জিন ও মানুষের নজর থেকে আশ্রয় চাইতেন; মু\'আওয়িযাতান নাযিল হলে তা-ই ধরলেন এবং অন্য সব ছেড়ে দিলেন (আবু সাঈদ রা.)।',
    sources=[src('bukhari', 5017), src('bukhari', 5016), src('abudawud', 5082), src('tirmidhi', 3575), src('tirmidhi', 2058), src('ibnmajah', 3511)],
    primary_source='সহীহ বুখারী: ৫০১৭, ৫০১৬; আবু দাউদ: ৫০৮২; তিরমিযী: ৩৫৭৫, ২০৫৮; ইবনে মাজাহ: ৩৫১১', hadith_grade='Sahih', recommended_count=3)

add(id='ruq-baqarah-home', section='core', kind='practice', title_bn='ঘরে সূরা আল-বাকারা পাঠ',
    arabic_uthmani='', bangla_meaning='নবী ﷺ বলেছেন: "তোমরা তোমাদের ঘরকে কবরস্থান বানিও না। যে ঘরে সূরা বাকারা পড়া হয়, শয়তান সেখান থেকে পালায়।"',
    how_bn='ঘরে নিয়মিত সূরা আল-বাকারা পড়া বা শোনা। (কুরআন অডিওর সুবিধা এলে এখানে যুক্ত হবে।)',
    sources=[src('muslim', '780', note=htext('muslim', '780')[0][-0:0] or None)], primary_source='সহীহ মুসলিম: ৭৮০', hadith_grade='Sahih')
need('muslim', '780', 'لاَ تَجْعَلُوا بُيُوتَكُمْ مَقَابِرَ')  # sanity: the hadith is the "graves" one

# ───────────── অংশ ক-২ : চিহ্নসহ (মতভেদ) ─────────────
IKH = 'এই আয়াতগুলো কুরআনেরই; কিন্তু রুকইয়াহ-তে বিশেষভাবে এগুলো পড়ার নির্দিষ্ট সহীহ হাদীস নেই। কোনো কোনো আলিম অভিজ্ঞতা বা আয়াতের বিষয়বস্তু (জাদু বাতিল, হেফাজত) থেকে এগুলো পড়া জায়েয বা মুস্তাহাব বলেছেন; এ বিষয়ে আলিমদের মধ্যে মতভেদ আছে। একে সুন্নাহ-প্রমাণিত নির্দিষ্ট আমল ভাববেন না।'
def ikh(i, title, spans, meaning):
    add(id=i, section='ikhtilaf', kind='recitation', title_bn=title, arabic_uthmani=quran(*spans), bangla_meaning=meaning,
        how_bn='', ikhtilaf_flag=True, scholar_note=IKH, sources=qsrc(*spans),
        primary_source='আল-কুরআন: ' + ', '.join(f'{s}:{a}' + (f'–{b}' if b != a else '') for s, a, b in spans),
        hadith_grade='কুরআনের আয়াত; রুকইয়ায় নির্দিষ্ট ব্যবহারে মতভেদ')

ikh('ruq-sihr-verses', 'জাদু বাতিলের আয়াত (আ\'রাফ ১১৭–১২২, ইউনুস ৮১–৮২, ত্বহা ৬৯)', [(7, 117, 122), (10, 81, 82), (20, 69, 69)],
    'আ\'রাফ: আমি মূসার কাছে ওহী পাঠালাম, "তোমার লাঠি নিক্ষেপ করো।" তখনই তা তাদের মিথ্যা বানানো সবকিছু গিলে ফেলল। ফলে সত্য প্রতিষ্ঠিত হলো এবং তারা যা করছিল তা বাতিল হয়ে গেল। সেখানেই তারা পরাজিত হলো এবং লাঞ্ছিত হয়ে ফিরল। আর জাদুকররা সিজদায় লুটিয়ে পড়ল। তারা বলল, "আমরা সমগ্র সৃষ্টির প্রতিপালকের প্রতি ঈমান আনলাম— মূসা ও হারূনের প্রতিপালক।"\n\nইউনুস: তারা যখন নিক্ষেপ করল, মূসা বললেন, "তোমরা যা এনেছ তা জাদু; আল্লাহ অবশ্যই তা অসার করে দেবেন। নিশ্চয়ই আল্লাহ বিপর্যয় সৃষ্টিকারীদের কাজ সফল করেন না।" আর আল্লাহ তাঁর বাণী দ্বারা সত্যকে প্রতিষ্ঠিত করেন, অপরাধীরা তা অপছন্দ করলেও।\n\nত্বহা: তোমার ডান হাতে যা আছে তা নিক্ষেপ করো; তারা যা বানিয়েছে, তা সে গ্রাস করে ফেলবে। তারা যা বানিয়েছে তা কেবল জাদুকরের কৌশল; আর জাদুকর যেখানেই আসুক, সফল হয় না।')
ikh('ruq-muminun-saffat', 'মুমিনূন ১১৫–১১৮ ও সাফফাত ১–১০', [(23, 115, 118), (37, 1, 10)],
    'মুমিনূন: তোমরা কি মনে করেছিলে যে, আমি তোমাদের অনর্থক সৃষ্টি করেছি এবং তোমাদের আমার কাছে ফিরিয়ে আনা হবে না? অতএব মহিমান্বিত আল্লাহ, যিনি প্রকৃত অধিপতি; তিনি ছাড়া কোনো ইলাহ নেই; তিনি মহান আরশের প্রভু। যে ব্যক্তি আল্লাহর সাথে অন্য ইলাহকে ডাকে— যার কোনো প্রমাণ তার কাছে নেই— তার হিসাব তার প্রভুর কাছেই; নিশ্চয়ই কাফিররা সফল হবে না। বলুন, "হে আমার প্রভু! ক্ষমা করুন ও দয়া করুন; আপনিই শ্রেষ্ঠ দয়ালু।"\n\nসাফফাত: শপথ সারিবদ্ধ ফেরেশতাদের, অতঃপর যারা ধমক দিয়ে তাড়ায় তাদের, অতঃপর যারা যিকির তিলাওয়াত করে তাদের— নিশ্চয়ই তোমাদের ইলাহ এক; আসমান-জমিন ও এ দুইয়ের মধ্যবর্তী সবকিছুর প্রতিপালক এবং উদয়স্থলসমূহের প্রতিপালক। আমি নিকটবর্তী আসমানকে তারকার সৌন্দর্যে সাজিয়েছি এবং প্রত্যেক অবাধ্য শয়তান থেকে তা সংরক্ষণ করেছি। তারা ঊর্ধ্ব জগতের কিছু শুনতে পারে না; সব দিক থেকে তাদের ওপর নিক্ষেপ করা হয় তাড়িয়ে দেওয়ার জন্য, আর তাদের জন্য রয়েছে স্থায়ী শাস্তি। তবে কেউ হঠাৎ কিছু ছোঁ মেরে নিলে জ্বলন্ত উল্কা তার পিছু নেয়।')
ikh('ruq-hashr-rahman', 'হাশর ২১–২৪ ও আর-রহমান ৩৩–৩৬', [(59, 21, 24), (55, 33, 36)],
    'হাশর: আমি যদি এই কুরআন কোনো পাহাড়ের ওপর নাযিল করতাম, তুমি দেখতে তা আল্লাহর ভয়ে বিনীত ও বিদীর্ণ হয়ে গেছে। এসব দৃষ্টান্ত আমি মানুষের জন্য বর্ণনা করি, যাতে তারা চিন্তা করে। তিনিই আল্লাহ, যিনি ছাড়া কোনো ইলাহ নেই; অদৃশ্য ও দৃশ্যের জ্ঞানী; তিনি পরম করুণাময়, অসীম দয়ালু। তিনিই আল্লাহ, যিনি ছাড়া কোনো ইলাহ নেই; তিনি অধিপতি, পবিত্র, শান্তিদাতা, নিরাপত্তাদাতা, রক্ষক, পরাক্রমশালী, প্রবল, মহিমান্বিত। তারা যাকে শরিক করে, তা থেকে আল্লাহ পবিত্র। তিনিই আল্লাহ— স্রষ্টা, উদ্ভাবক, রূপদাতা; সুন্দর নামসমূহ তাঁরই। আসমান ও জমিনের সবকিছু তাঁর পবিত্রতা ঘোষণা করে; আর তিনি পরাক্রমশালী, প্রজ্ঞাময়।\n\nআর-রহমান: হে জিন ও মানবসমাজ! আসমান ও জমিনের সীমা অতিক্রম করতে পারলে করো; কিন্তু শক্তি ছাড়া তোমরা তা পারবে না। অতএব তোমরা তোমাদের প্রভুর কোন নিয়ামত অস্বীকার করবে? তোমাদের ওপর ছাড়া হবে আগুনের শিখা ও ধোঁয়া, তখন তোমরা প্রতিরোধ করতে পারবে না। অতএব তোমরা তোমাদের প্রভুর কোন নিয়ামত অস্বীকার করবে?')
ikh('ruq-baqarah-1-5', 'সূরা আল-বাকারা ১–৫', [(2, 1, 5)],
    'আলিফ-লাম-মীম। এই সেই কিতাব, যাতে কোনো সন্দেহ নেই; মুত্তাকীদের জন্য পথনির্দেশ— যারা অদৃশ্যে ঈমান আনে, সালাত কায়েম করে এবং আমি যা দিয়েছি তা থেকে ব্যয় করে; এবং যারা আপনার প্রতি যা নাযিল হয়েছে ও আপনার পূর্বে যা নাযিল হয়েছে তাতে ঈমান আনে এবং আখিরাতে দৃঢ় বিশ্বাস রাখে। তারাই তাদের প্রভুর পক্ষ থেকে হিদায়াতের ওপর আছে, আর তারাই সফলকাম।')

# ───────────── অংশ খ-১ : অ্যাপে আগে থেকে যাচাইকৃত দোয়া (পুনর্ব্যবহার) ─────────────
REUSE = ['dua-morning-protection', 'dua-bismillahi-alladhi', 'dua-audhu-bikalimatillah', 'dua-shifa-illness', 'dua-visit-sick',
         'dua-sleep-before', 'dua-sleep-restless', 'dua-hasbiyallahu', 'dua-hasbunallah', 'dua-shifa-ayyub']
for rid in REUSE:
    add(id='ruq-' + rid, section='masnun', kind='ref', ref_id=rid, title_bn='', how_bn='', sources=[], primary_source='', hadith_grade='')

# ───────────── অংশ খ-২ : নতুন মাসনূন আমল (হাদীস-যাচাইকৃত) ─────────────
A = need('muslim', '2202', 'أَعُوذُ بِاللَّهِ وَقُدْرَتِهِ مِنْ شَرِّ مَا أَجِدُ وَأُحَاذِرُ')
add(id='ruq-pain-hand', section='masnun', kind='dua', title_bn='ব্যথার জায়গায় হাত রেখে পড়ার আমল',
    arabic_uthmani='بِاسْمِ اللَّهِ (৩ বার)\n' + A + ' (৭ বার)',
    bangla_pronunciation='বিসমিল্লাহ (৩ বার)। আঊযু বিল্লাহি ওয়া কুদরাতিহি মিন শাররি মা আজিদু ওয়া উহা-যির (৭ বার)।',
    bangla_meaning='আল্লাহর নামে। আমি আল্লাহর ও তাঁর ক্ষমতার আশ্রয় চাই— আমি যে কষ্ট অনুভব করছি এবং যার আশঙ্কা করছি, তার অনিষ্ট থেকে।',
    how_bn='শরীরের যে জায়গায় ব্যথা, সেখানে হাত রেখে তিনবার "বিসমিল্লাহ" বলে সাতবার এই দোয়া পড়া। (উসমান ইবনে আবিল আস রা.-কে নবী ﷺ শিখিয়েছেন।)',
    sources=[src('muslim', '2202')], primary_source='সহীহ মুসলিম: ২২০২', hadith_grade='Sahih', recommended_count=7)

B = need('muslim', '2186', 'بِاسْمِ اللَّهِ أَرْقِيكَ مِنْ كُلِّ شَىْءٍ يُؤْذِيكَ مِنْ شَرِّ كُلِّ نَفْسٍ أَوْ عَيْنِ حَاسِدٍ اللَّهُ يَشْفِيكَ بِاسْمِ اللَّهِ أَرْقِيكَ')
add(id='ruq-jibril', section='masnun', kind='dua', title_bn='জিবরীল (আ.)-এর রুকইয়াহ',
    arabic_uthmani=B,
    bangla_pronunciation='বিসমিল্লাহি আরকীকা, মিন কুল্লি শাইয়িন ইউ\'যীকা, মিন শাররি কুল্লি নাফসিন আও আইনি হা-সিদিন, আল্লাহু ইয়াশফীকা, বিসমিল্লাহি আরকীকা।',
    bangla_meaning='আল্লাহর নামে আমি আপনাকে ঝাড়ফুঁক করছি— প্রত্যেক কষ্টদায়ক বিষয় থেকে, প্রত্যেক প্রাণের ও হিংসুক চোখের অনিষ্ট থেকে। আল্লাহ আপনাকে আরোগ্য দিন। আল্লাহর নামে আমি আপনাকে ঝাড়ফুঁক করছি।',
    how_bn='জিবরীল (আ.) অসুস্থ নবী ﷺ-এর জন্য এভাবে পড়েছিলেন। নারীকে পড়ার সময় "আরকীকি", "ইউ\'যীকি", "ইয়াশফীকি" বলা হয়।',
    sources=[src('muslim', '2186')], primary_source='সহীহ মুসলিম: ২১৮৬', hadith_grade='Sahih', recommended_count=3,
    scholar_note='নারীকে পড়ার সময় "আরকীকি / ইউ\'যীকি / ইয়াশফীকি" রূপ (আলিম নিশ্চিত করেছেন)।')

C = need('bukhari', 3371, 'أَعُوذُ بِكَلِمَاتِ اللَّهِ التَّامَّةِ مِنْ كُلِّ شَيْطَانٍ وَهَامَّةٍ، وَمِنْ كُلِّ عَيْنٍ لاَمَّةٍ')
add(id='ruq-children', section='masnun', kind='dua', title_bn='শিশুদের জন্য আশ্রয়ের দোয়া',
    arabic_uthmani=C,
    bangla_pronunciation='আঊযু বিকালিমা-তিল্লা-হিত তাম্মাতি মিন কুল্লি শাইত্বা-নিউঁ ওয়া হা-ম্মাহ, ওয়া মিন কুল্লি আইনিল লা-ম্মাহ।',
    bangla_meaning='আমি আল্লাহর পরিপূর্ণ বাণীসমূহের আশ্রয় চাই— প্রত্যেক শয়তান ও কষ্টদায়ক প্রাণী থেকে এবং প্রত্যেক ক্ষতিকর নজর থেকে।',
    how_bn='নবী ﷺ হাসান ও হুসাইন (রা.)-এর জন্য এভাবে আশ্রয় চাইতেন এবং বলতেন, ইবরাহীম (আ.) ইসমাঈল ও ইসহাক (আ.)-এর জন্য এভাবে আশ্রয় চাইতেন।',
    sources=[src('bukhari', 3371)], primary_source='সহীহ বুখারী: ৩৩৭১', hadith_grade='Sahih', recommended_count=3)

need('muslim', '2018.01', 'فَذَكَرَ اللَّهَ عِنْدَ دُخُولِهِ وَعِنْدَ طَعَامِهِ')
add(id='ruq-home-dhikr', section='home', kind='practice', title_bn='ঘরে প্রবেশ ও খাওয়ার সময় আল্লাহর যিকির',
    arabic_uthmani='', bangla_meaning='নবী ﷺ বলেছেন: "কেউ ঘরে প্রবেশ করে প্রবেশের সময় ও খাওয়ার সময় আল্লাহর যিকির করলে শয়তান (সঙ্গীদের) বলে, তোমাদের জন্য রাত কাটানোর জায়গা নেই, রাতের খাবারও নেই। আর যে প্রবেশের সময় আল্লাহর যিকির করে না, শয়তান বলে, তোমরা রাত কাটানোর জায়গা পেয়ে গেলে।"',
    how_bn='ঘরে ঢুকতে ও খাবারের শুরুতে "বিসমিল্লাহ" বলা।',
    sources=[src('muslim', '2018.01'.split('.')[0])], primary_source='সহীহ মুসলিম: ২০১৮', hadith_grade='Sahih')

add(id='ruq-adhan', section='home', kind='practice', title_bn='আযানে শয়তানের পলায়ন',
    arabic_uthmani='', bangla_meaning='নবী ﷺ বলেছেন: "সালাতের জন্য আযান দেওয়া হলে শয়তান বায়ু ছেড়ে পিঠ ফিরিয়ে পালায়, যাতে আযান শুনতে না পায়।"',
    how_bn='ঘরে ও জামাতে আযানের অভ্যাস, আযানের জবাব দেওয়া।', sources=[src('bukhari', 608)], primary_source='সহীহ বুখারী: ৬০৮', hadith_grade='Sahih')
need('bukhari', 608, 'أَدْبَرَ الشَّيْطَانُ')

KH = Q.rng(18, 39, 39)
add(id='ruq-barakah', section='eye', kind='practice', title_bn='কারো কিছু ভালো লাগলে "বারাকাল্লাহ" বলা (নজর থেকে বাঁচার আদব)',
    arabic_uthmani='بَارَكَ اللَّهُ', bangla_pronunciation='বা-রাকাল্লাহ / মা-শা-আল্লাহ',
    bangla_meaning='নবী ﷺ বলেছেন: "তোমাদের কেউ নিজের ভাইয়ের এমন কিছু দেখলে, যা তার ভালো লাগে, সে যেন তার জন্য বরকতের দোয়া করে।"',
    how_bn='সাহল ইবনে হুনাইফ (রা.)-এর ঘটনায় নবী ﷺ আমির (রা.)-কে এই নির্দেশ দিয়েছিলেন। কুরআনে নিজের বাগান দেখে "মা-শা-আল্লাহ, লা কুওয়্যাতা ইল্লা বিল্লাহ" বলার শিক্ষা আছে (কাহফ ৩৯)।',
    scholar_note='হাদীসে "বরকতের দোয়া" আছে, নির্দিষ্ট শব্দ নেই; "বারাকাল্লাহ" শব্দটি আলিম নিশ্চিত করেছেন। কাহফ ৩৯-এর সাথে যুক্ত হাদীসটি এখানে ব্যবহার করা হয়নি।',
    quran_extra={'ref': '18:39', 'arabic_uthmani': KH},
    sources=[src('ibnmajah', 3509)] + qsrc((18, 39, 39)), primary_source='সুনানে ইবনে মাজাহ: ৩৫০৯; আল-কুরআন: ১৮:৩৯', hadith_grade='Sahih', recommended_count=1)

add(id='ruq-eye-wash', section='eye', kind='practice', title_bn='নজর লাগলে — যার নজর, তার ওযুর পানি',
    arabic_uthmani='', bangla_meaning='নবী ﷺ বলেছেন: "নজর সত্য... আর তোমাদের কাছে গোসল চাওয়া হলে তোমরা গোসল করো।" (মুসলিম) আয়েশা (রা.) বলেন, যার নজর লাগে তাকে ওযু করতে বলা হতো, তারপর আক্রান্ত ব্যক্তি সেই (ব্যবহৃত) পানিতে গোসল করত। (আবু দাউদ)',
    how_bn='সাহল (রা.)-এর ঘটনায় (ইবনে মাজাহ ৩৫০৯): যার নজর লেগেছে, সে পানি আনিয়ে ওযু করল— মুখ, দুই হাত কনুই পর্যন্ত, দুই হাঁটু ও লুঙ্গির ভেতরের অংশ ধুইল— এবং সেই পানি আক্রান্তের গায়ে ঢালা হলো।',
    ikhtilaf_flag=True,
    scholar_note='এই অংশে কেবল হাদীসে বর্ণিত পদ্ধতি দেওয়া হয়েছে; আবু দাউদ ৩৮৮০ (আয়েশা রা.)-এর সনদ আলবানীর মতে সহীহ, যুবাইর আলী যাঈয়ের মতে দুর্বল। কাউকে "নজরদাতা" বলে অভিযুক্ত করার বিষয়ে সতর্কতার কথা আলিম যোগ করবেন।',
    sources=[src('muslim', '2188'), src('abudawud', 3880), src('ibnmajah', 3509)],
    primary_source='সহীহ মুসলিম: ২১৮৮; আবু দাউদ: ৩৮৮০; ইবনে মাজাহ: ৩৫০৯', hadith_grade='Sahih (মুসলিম, ইবনে মাজাহ); আবু দাউদ ৩৮৮০-এ মতভেদ')
need('muslim', '2188', 'وَإِذَا اسْتُغْسِلْتُمْ فَاغْسِلُوا')

EXCLUDED = [
    {'source': 'সুনানে আবু দাউদ: ৩৮৮৫', 'what': 'সাবিত ইবনে কাইস (রা.)-এর জন্য বাতহান-মাটি ও পানিতে ফুঁ দিয়ে ঢালা',
     'reason': 'আলবানী, মুহাম্মাদ মুহিউদ্দীন আবদুল হামীদ ও যুবাইর আলী যাঈ— তিনজনের মতেই সনদ দুর্বল (ডেটাসেটের গ্রেড)। (ক)-ধারায় "শুধু হাদীস-প্রমাণিত" থাকায় বাদ।'},
    {'source': 'মূল সিদ্ধান্ত গ-৩', 'what': 'পানি/তেলে পড়ে ফুঁ, বরই পাতার গোসল ও সংখ্যা-নির্ধারিত পদ্ধতি',
     'reason': 'আলিম (ক) বেছেছেন: ইজতিহাদি পদ্ধতি অ্যাপে নেই। দেওয়া লিংকগুলোতে হাদীসের নম্বর নেই।'},
]

OUT = {
    'version': 1,
    'generated_by': 'scripts/build_ruqyah.py',
    'datasets': ['fawazahmed0/hadith-api (সূত্র-নম্বর ও আরবি মিলিয়ে দেখা)', 'fawazahmed0/quran-api (উসমানী পাঠ)'],
    'note': 'alim_approved=false এন্ট্রি অ্যাপে দেখানো হবে না। আলিমের চূড়ান্ত অনুমোদনের পর true করতে হবে।',
    'sections': [
        {'id': 'core', 'title_bn': 'সহীহ হাদীসে প্রমাণিত কুরআনি রুকইয়াহ'},
        {'id': 'masnun', 'title_bn': 'নবী ﷺ-এর শেখানো দোয়া ও আশ্রয়'},
        {'id': 'eye', 'title_bn': 'বদনজর'},
        {'id': 'home', 'title_bn': 'ঘরের হেফাজত'},
        {'id': 'ikhtilaf', 'title_bn': 'মতভেদপূর্ণ আয়াত (চিহ্নসহ)'},
    ],
    'items': ITEMS,
    'excluded': EXCLUDED,
}
# আলিমের সিদ্ধান্ত (পর্যালোচনা-ডক ও চ্যাট, ২০২৬-১২-০৯): ১৫টি নতুন আইটেম অনুমোদিত; বাংলা উচ্চারণ বাদ।
# ref-আইটেম (আয়াতুল কুরসী ও ১০টি দোয়া) আগে থেকেই যাচাইকৃত এন্ট্রি।
APPROVED_ON = '2026-12-09'
for it in ITEMS:
    it['alim_approved'] = True
    it['approved_on'] = APPROVED_ON
    if it['kind'] != 'ref': it['bangla_pronunciation'] = ''
ids = [i['id'] for i in ITEMS]
assert len(ids) == len(set(ids))
entries = {e['id'] for e in json.load(open(os.path.join(ROOT, 'src/data/entries.json'), encoding='utf-8'))}
for it in ITEMS:
    if it['kind'] == 'ref': assert it['ref_id'] in entries, f"missing ref {it['ref_id']}"
json.dump(OUT, open(os.path.join(ROOT, 'src/data/ruqyah.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
print('ok', len(ITEMS), 'items')

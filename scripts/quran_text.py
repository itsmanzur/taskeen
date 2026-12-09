#!/usr/bin/env python3
"""Quran Arabic for ruqyah entries: pulls Uthmani text from fawazahmed0/quran-api and normalises glyphs to the
set already used by entries.json (the app font). Never hand-typed. Usage: import quran_text; quran_text.rng(2,255,255)"""
import json, os, re, urllib.request
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CACHE = os.environ.get('QURAN_CACHE', '/tmp/refc/quran.json')
URL = 'https://raw.githubusercontent.com/fawazahmed0/quran-api/1/editions/ara-quranuthmanienc.json'
if not os.path.exists(CACHE):
    os.makedirs(os.path.dirname(CACHE), exist_ok=True); urllib.request.urlretrieve(URL, CACHE)
Q = json.load(open(CACHE, encoding='utf-8'))['quran']
MAP = {'ٱ': 'ا', 'ۡ': 'ْ', 'ی': 'ي', 'ـ': '', 'ۤ': '', 'ۥ': '', 'ۦ': '',
       'ࣱ': 'ٌ', 'ࣲ': 'ٍ', ' ': ' ', 'ۢ': '', 'ۭ': ''}
def norm(t):
    t = re.sub('\u00a0(?=[\u0610-\u061a\u064b-\u065f\u0670\u06d6-\u06ed])', '', t).replace('\u00a0', ' ')  # NBSP is only a carrier for a combining mark
    t = ''.join(MAP.get(c, c) for c in t)
    t = re.sub(r'(?<=\S)([ۖ-ۜ])', r' \1', t)   # waqf mark preceded by space like entries.json
    return re.sub(r'\s+', ' ', t).strip()
def verse(s, v): return norm(next(x['text'] for x in Q if x['chapter'] == s and x['verse'] == v))
def rng(s, a, b): return ' ۝ '.join(verse(s, v) for v in range(a, b + 1))

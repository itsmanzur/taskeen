import { useRef, useState } from 'react';
import { TaskeenItem } from '../types';
import { Notify } from '../lib/constants';
import { isQuranicSource, QURAN_AUDIO_PENDING_MSG } from '../lib/quranAudio';

export function useAudioPlayer(selectedItem: TaskeenItem | undefined, notify: Notify) {
  const [audioPlaying, setAudioPlaying] = useState<boolean>(false);
  const [audioProgress, setAudioProgress] = useState<number>(0);
  const [audioSpeed, setAudioSpeed] = useState<number>(1);
  const [audioMode, setAudioMode] = useState<'idle' | 'pack' | 'tts'>('idle');
  const audioElRef = useRef<HTMLAudioElement | null>(null);
  const audioTimerRef = useRef<number | null>(null);

  const stopAudio = () => {
    setAudioPlaying(false);
    setAudioProgress(0);
    setAudioMode('idle');
    if (audioTimerRef.current) { window.clearInterval(audioTimerRef.current); audioTimerRef.current = null; }
    if (audioElRef.current) {
      const a = audioElRef.current;
      // Detach handlers first: pausing/rewinding must not trigger onerror/onended and restart playback.
      a.oncanplaythrough = null; a.ontimeupdate = null; a.onended = null; a.onerror = null;
      a.pause();
      try { a.currentTime = 0; } catch { /* not seekable yet */ }
      audioElRef.current = null;
    }
    try { window.speechSynthesis?.cancel(); } catch {}
  };

  /** Ends playback and announces completion once, however many paths report "done". */
  const finishedRef = useRef(false);
  /** A missing file fires both onerror and the play() rejection; each fallback step must run only once per press. */
  const triedRef = useRef<Record<string, boolean>>({});
  const once = (k: string) => { if (triedRef.current[k]) return false; triedRef.current[k] = true; return true; };
  const finish = () => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    stopAudio();
    notify('তিলাওয়াত সম্পন্ন হয়েছে');
  };

  const playTtsFallback = () => {
    if (!once('tts')) return;
    if (selectedItem && isQuranicSource(selectedItem.primary_source)) {
      // Quran is never read by a machine voice.
      stopAudio();
      notify(QURAN_AUDIO_PENDING_MSG);
      return;
    }
    setAudioMode('tts');
    if (audioTimerRef.current) { window.clearInterval(audioTimerRef.current); audioTimerRef.current = null; }
    const canSpeak = !!(window.speechSynthesis && selectedItem);
    let pct = 0;
    // Progress bar only. The real end comes from the speech engine; without one, the bar's end is the end.
    audioTimerRef.current = window.setInterval(() => {
      pct = Math.min(canSpeak ? 95 : 100, pct + 4 * audioSpeed);
      setAudioProgress(pct);
      if (!canSpeak && pct >= 100) finish();
    }, 250);
    try {
      if (canSpeak && selectedItem) {
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(selectedItem.arabic_uthmani);
        utter.lang = 'ar-SA';
        utter.rate = audioSpeed;
        utter.onend = () => finish();
        // A cancelled/failed utterance must stop quietly, not announce completion.
        utter.onerror = () => stopAudio();
        window.speechSynthesis.speak(utter);
      }
    } catch { stopAudio(); }
  };

  const toggleAudio = () => {
    if (audioPlaying) {
      stopAudio();
      return;
    }
    if (!selectedItem) return;
    finishedRef.current = false;
    triedRef.current = {};
    setAudioPlaying(true);

    const tryAudioFile = (ext: 'opus' | 'mp3') => {
      const audio = new Audio(`/audio/${selectedItem.id}.${ext}`);
      audio.playbackRate = audioSpeed;
      audioElRef.current = audio;
      audio.oncanplaythrough = () => {
        setAudioMode('pack');
      };
      audio.ontimeupdate = () => {
        if (audio.duration > 0) {
          setAudioProgress(Math.min(100, (audio.currentTime / audio.duration) * 100));
        }
      };
      audio.onended = () => finish();
      const next = () => {
        if (ext === 'opus') { if (once('mp3')) tryAudioFile('mp3'); }
        else playTtsFallback();
      };
      audio.onerror = next;
      audio.play().catch(next);
    };

    tryAudioFile('opus');
  };

  return {
    playing: audioPlaying,
    progress: audioProgress,
    speed: audioSpeed,
    setSpeed: setAudioSpeed,
    mode: audioMode,
    toggle: toggleAudio,
    stop: stopAudio,
  };
}

export type AudioPlayer = ReturnType<typeof useAudioPlayer>;

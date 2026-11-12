"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Free speech-to-text using the browser's built-in recognition (Chrome, Edge, Safari).
 * Note: Chrome sends the audio to Google's speech service to transcribe it; no key or cost.
 */
export function useSpeech(onFinalText: (text: string) => void) {
  const recRef = useRef<any>(null);
  const cbRef = useRef(onFinalText);
  const [supported, setSupported] = useState(false);
  const [listening, setListening] = useState(false);

  useEffect(() => {
    cbRef.current = onFinalText;
  }, [onFinalText]);

  useEffect(() => {
    const SR = (window as any).SpeechRecognition ?? (window as any).webkitSpeechRecognition;
    if (!SR) return;
    setSupported(true);
    const rec = new SR();
    rec.lang = "en-IN";
    rec.continuous = true;
    rec.interimResults = false;
    rec.onresult = (e: any) => {
      for (let i = e.resultIndex; i < e.results.length; i++) {
        if (e.results[i].isFinal) cbRef.current(e.results[i][0].transcript.trim());
      }
    };
    rec.onend = () => setListening(false);
    rec.onerror = () => setListening(false);
    recRef.current = rec;
    return () => rec.abort();
  }, []);

  const start = useCallback(() => {
    try {
      recRef.current?.start();
      setListening(true);
    } catch {
      /* already started */
    }
  }, []);
  const stop = useCallback(() => {
    recRef.current?.stop();
    setListening(false);
  }, []);

  return { supported, listening, start, stop };
}

/* eslint-disable @typescript-eslint/no-deprecated -- ScriptProcessorNode: see use-voice.ts */
import { useCallback, useEffect, useRef, useState } from 'react';
import { invoke } from '@renderer/lib/ipc-client';
import { SAMPLE_RATE, arrayBufferToBase64, encodeWav } from './audio-utils';

export type DictationStatus = 'idle' | 'recording' | 'transcribing';

/** Shorter than this is a stray click or noise, not dictation. */
const MIN_SECONDS = 0.4;
/** Hard cap so a forgotten recording cannot grow without bound. */
const MAX_SECONDS = 120;

/**
 * Push-to-dictate for text fields: click to start recording, click again to stop;
 * the audio is transcribed with the configured STT provider and handed to `onText`.
 * Nothing is sent to the AI — the user reviews the text first.
 */
export function useDictation(options: { language: string; onText: (text: string) => void }) {
  const [status, setStatus] = useState<DictationStatus>('idle');
  const [error, setError] = useState<string | null>(null);

  const streamRef = useRef<MediaStream | null>(null);
  const contextRef = useRef<AudioContext | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const chunksRef = useRef<Int16Array[]>([]);
  const samplesRef = useRef(0);
  const runIdRef = useRef(0);
  const stopRef = useRef<() => void>(() => undefined);

  const optionsRef = useRef(options);
  useEffect(() => {
    optionsRef.current = options;
  }, [options]);

  const release = useCallback(() => {
    processorRef.current?.disconnect();
    processorRef.current = null;
    streamRef.current?.getTracks().forEach((track) => {
      track.stop();
    });
    streamRef.current = null;
    void contextRef.current?.close();
    contextRef.current = null;
  }, []);

  const start = useCallback(async () => {
    setError(null);
    chunksRef.current = [];
    samplesRef.current = 0;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      });
      streamRef.current = stream;
      const context = new AudioContext({ sampleRate: SAMPLE_RATE });
      contextRef.current = context;
      await context.resume();

      const source = context.createMediaStreamSource(stream);
      const processor = context.createScriptProcessor(4096, 1, 1);
      processorRef.current = processor;
      processor.onaudioprocess = (event) => {
        const input = event.inputBuffer.getChannelData(0);
        const frame = new Int16Array(input.length);
        for (let i = 0; i < input.length; i += 1) {
          const sample = Math.max(-1, Math.min(1, input[i] ?? 0));
          frame[i] = sample < 0 ? sample * 0x8000 : sample * 0x7fff;
        }
        chunksRef.current.push(frame);
        samplesRef.current += frame.length;
        if (samplesRef.current / SAMPLE_RATE >= MAX_SECONDS) stopRef.current();
      };
      // A muted sink keeps the processor running without playing the mic back.
      const sink = context.createGain();
      sink.gain.value = 0;
      source.connect(processor);
      processor.connect(sink);
      sink.connect(context.destination);
      setStatus('recording');
    } catch (caught) {
      release();
      setStatus('idle');
      setError(
        caught instanceof Error && caught.name !== 'NotAllowedError'
          ? caught.message
          : 'The microphone is blocked. Allow it in Windows Settings → Privacy & security → Microphone.',
      );
    }
  }, [release]);

  const stop = useCallback(async () => {
    const chunks = chunksRef.current;
    const seconds = samplesRef.current / SAMPLE_RATE;
    chunksRef.current = [];
    samplesRef.current = 0;
    release();

    if (seconds < MIN_SECONDS) {
      setStatus('idle');
      return;
    }

    const runId = ++runIdRef.current;
    setStatus('transcribing');
    try {
      const audio = arrayBufferToBase64(await encodeWav(chunks).arrayBuffer());
      const { text } = await invoke('voice:transcribe', {
        audio,
        language: optionsRef.current.language,
      });
      if (runIdRef.current !== runId) return;
      const transcript = text.trim();
      if (transcript) optionsRef.current.onText(transcript);
      else setError('No speech was detected. Try again.');
    } catch (caught) {
      if (runIdRef.current !== runId) return;
      setError(
        caught instanceof Error ? caught.message : 'The recording could not be transcribed.',
      );
    } finally {
      if (runIdRef.current === runId) setStatus('idle');
    }
  }, [release]);

  useEffect(() => {
    stopRef.current = () => {
      void stop();
    };
  }, [stop]);

  const toggle = useCallback(() => {
    if (status === 'recording') void stop();
    else if (status === 'idle') void start();
  }, [status, start, stop]);

  // Leaving the panel mid-recording must free the microphone and drop the result.
  useEffect(() => {
    return () => {
      runIdRef.current += 1;
      release();
    };
  }, [release]);

  return { status, error, toggle };
}

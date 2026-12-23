/*
 * ScriptProcessorNode is deprecated in favour of AudioWorklet, but AudioWorklet needs a
 * separate module file loaded into the audio thread; this capture path is simpler and
 * Chromium still ships it (Electron 45).
 */
/* eslint-disable @typescript-eslint/no-deprecated -- no AudioWorklet module in the bundle */
import { useCallback, useEffect, useRef, useState } from 'react';
import { invoke } from '@renderer/lib/ipc-client';
import { SAMPLE_RATE, arrayBufferToBase64, encodeWav } from './audio-utils';
import type { ChatMessage } from '@shared/contracts/conversations';

export type VoiceStatus =
  'idle' | 'recording' | 'paused' | 'classifying' | 'generating' | 'speaking' | 'done';

/** Below this RMS (0–1) the microphone counts as silence. */
const SILENCE_RMS = 0.012;
/** Shorter than this and the segment is treated as noise, not a question. */
const MIN_SPEECH_SECONDS = 0.35;
/** Hard cap so a monologue still becomes a question. */
const MAX_SEGMENT_SECONDS = 30;

/**
 * Voice interview assistant: records the question to WAV, waits for the user to stop
 * talking (or for the "Answer now" button), transcribes with the configured STT
 * provider, asks the assistant and reads the answer aloud. Then it listens again.
 */
export function useVoice(options: {
  language: string;
  silenceThresholdMs: number;
  providerId: string | null;
  source: 'microphone' | 'system';
}) {
  const { language, silenceThresholdMs, providerId, source } = options;

  const [status, setStatus] = useState<VoiceStatus>('idle');
  const [transcription, setTranscription] = useState('');
  const [question, setQuestion] = useState('');
  const [answer, setAnswer] = useState<ChatMessage | null>(null);
  const [history, setHistory] = useState<{ question: string; answer: string }[]>([]);
  const [playback, setPlayback] = useState<{
    playing: boolean;
    currentTime: number;
    duration: number;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [activityLevel, setActivityLevel] = useState(0);

  const streamRef = useRef<MediaStream | null>(null);
  const contextRef = useRef<AudioContext | null>(null);
  const sourceRef = useRef<MediaStreamAudioSourceNode | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const sinkRef = useRef<GainNode | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const segmentRef = useRef<Int16Array[]>([]);
  const segmentSamplesRef = useRef(0);
  const speechSamplesRef = useRef(0);
  const silenceMsRef = useRef(0);
  const levelRef = useRef(0);
  const listeningRef = useRef(false);
  const processingRef = useRef(false);
  const sessionRef = useRef(false);
  const runIdRef = useRef(0);
  const speechResolveRef = useRef<(() => void) | null>(null);
  const conversationIdRef = useRef<string | null>(null);
  const stopRef = useRef<() => void>(() => undefined);

  // The audio callback and the finalizer outlive a render: read the latest values from refs.
  const optionsRef = useRef({ language, silenceThresholdMs, providerId, source });
  useEffect(() => {
    optionsRef.current = { language, silenceThresholdMs, providerId, source };
  }, [language, silenceThresholdMs, providerId, source]);

  const releaseMicrophone = useCallback(() => {
    sessionRef.current = false;
    listeningRef.current = false;
    processorRef.current?.disconnect();
    processorRef.current = null;
    sourceRef.current?.disconnect();
    sourceRef.current = null;
    sinkRef.current?.disconnect();
    sinkRef.current = null;
    streamRef.current?.getTracks().forEach((track) => {
      track.stop();
    });
    streamRef.current = null;
    void contextRef.current?.close();
    contextRef.current = null;
    levelRef.current = 0;
    setActivityLevel(0);
  }, []);

  const speak = useCallback(async (text: string): Promise<void> => {
    const { language: speakLanguage } = optionsRef.current;
    let dataUrl: string | null = null;
    try {
      dataUrl = (await invoke('voice:speak', { text })).dataUrl;
    } catch {
      // No local/remote TTS configured (e.g. espeak-ng missing on Windows): read the
      // answer with the system voices so the flow still completes.
      dataUrl = null;
    }

    await new Promise<void>((resolve) => {
      const finish = (): void => {
        if (speechResolveRef.current === finish) speechResolveRef.current = null;
        resolve();
      };
      // Stop / Stop playback resolve the same promise, so the flow never hangs.
      speechResolveRef.current = finish;

      if (dataUrl) {
        const audio = (audioRef.current ??= new Audio());
        audio.src = dataUrl;
        audio.currentTime = 0;
        setPlayback({ playing: true, currentTime: 0, duration: 0 });
        audio.onplay = () => {
          setPlayback((prev) => (prev ? { ...prev, playing: true } : null));
        };
        audio.onpause = () => {
          setPlayback((prev) => (prev ? { ...prev, playing: false } : null));
        };
        audio.ontimeupdate = () => {
          setPlayback((prev) =>
            prev
              ? { ...prev, currentTime: audio.currentTime, duration: audio.duration || 0 }
              : null,
          );
        };
        audio.onended = finish;
        audio.onerror = finish;
        void audio.play().catch(finish);
        return;
      }

      if (!('speechSynthesis' in window)) {
        finish();
        return;
      }
      const utterance = new SpeechSynthesisUtterance(text);
      if (speakLanguage !== 'auto') utterance.lang = speakLanguage;
      utterance.onend = finish;
      utterance.onerror = finish;
      window.speechSynthesis.cancel();
      window.speechSynthesis.speak(utterance);
    });
  }, []);

  const finalizeSegment = useCallback(
    async (force = false) => {
      if (processingRef.current) return;
      const chunks = segmentRef.current;
      const speechSamples = speechSamplesRef.current;
      segmentRef.current = [];
      segmentSamplesRef.current = 0;
      speechSamplesRef.current = 0;
      silenceMsRef.current = 0;
      listeningRef.current = false;

      // Nothing but noise: keep listening (the user is still thinking).
      if (speechSamples / SAMPLE_RATE < MIN_SPEECH_SECONDS) {
        listeningRef.current = sessionRef.current;
        setStatus(sessionRef.current ? 'recording' : 'idle');
        return;
      }

      const runId = ++runIdRef.current;
      const alive = (): boolean => runIdRef.current === runId;
      processingRef.current = true;
      setError(null);
      setStatus('classifying');

      try {
        const audio = arrayBufferToBase64(await encodeWav(chunks).arrayBuffer());
        if (!alive()) return;
        const { text } = await invoke('voice:transcribe', {
          audio,
          language: optionsRef.current.language,
        });
        if (!alive()) return;

        const transcript = text.trim();
        setTranscription(transcript);
        if (!transcript) {
          if (sessionRef.current) {
            listeningRef.current = true;
            setStatus('recording');
          } else {
            setStatus('idle');
          }
          return;
        }

        const { providerId: activeProviderId } = optionsRef.current;
        if (!activeProviderId) {
          setError('No AI provider is configured. Choose one in Settings → AI.');
          releaseMicrophone();
          setStatus('idle');
          return;
        }

        // "Answer now" skips the classifier: the user explicitly asked for a reply.
        const result = force
          ? { isQuestion: true, question: transcript }
          : await invoke('voice:classify-question', {
              text: transcript,
              providerId: activeProviderId,
            });
        if (!alive()) return;

        if (!result.isQuestion) {
          // Not a question yet: keep the text on screen and listen for the rest.
          if (sessionRef.current) {
            listeningRef.current = true;
            setStatus('recording');
          } else {
            setStatus('idle');
          }
          return;
        }

        const asked = result.question || transcript;
        setQuestion(asked);
        setStatus('generating');
        const reply = await invoke('assistant:send', {
          module: 'general',
          content: asked,
          providerId: activeProviderId,
          ...(conversationIdRef.current ? { conversationId: conversationIdRef.current } : {}),
        });
        if (!alive()) return;
        conversationIdRef.current = reply.conversation.id;
        setAnswer(reply.assistantMessage);
        setHistory((current) => [
          ...current,
          { question: asked, answer: reply.assistantMessage.content },
        ]);

        // Speaking through the captured system output would feed the answer back into
        // loopback and create duplicate questions. Keep system capture listening silently.
        if (optionsRef.current.source === 'microphone') {
          setStatus('speaking');
          await speak(reply.assistantMessage.content);
        }
        if (!alive()) return;

        if (sessionRef.current) {
          listeningRef.current = true;
          setStatus('recording');
        } else {
          setStatus('done');
        }
      } catch (caught) {
        if (!alive()) return;
        releaseMicrophone();
        setStatus('idle');
        setError(caught instanceof Error ? caught.message : 'The question could not be processed.');
      } finally {
        processingRef.current = false;
      }
    },
    [releaseMicrophone, speak],
  );

  const finalizeRef = useRef(finalizeSegment);
  useEffect(() => {
    finalizeRef.current = finalizeSegment;
  }, [finalizeSegment]);

  const handleAudio = useCallback((event: AudioProcessingEvent) => {
    const input = event.inputBuffer.getChannelData(0);
    let sum = 0;
    for (const sample of input) sum += sample * sample;
    const rms = Math.sqrt(sum / input.length);
    const active = listeningRef.current && !processingRef.current;
    if (active) {
      const level = Math.min(100, Math.round(rms * 600));
      if (Math.abs(level - levelRef.current) >= 2) {
        levelRef.current = level;
        setActivityLevel(level);
      }
    } else if (levelRef.current !== 0) {
      levelRef.current = 0;
      setActivityLevel(0);
    }
    if (!active) return;

    const frame = new Int16Array(input.length);
    for (let i = 0; i < input.length; i += 1) {
      const sample = Math.max(-1, Math.min(1, input[i] ?? 0));
      frame[i] = sample < 0 ? sample * 0x8000 : sample * 0x7fff;
    }
    segmentRef.current.push(frame);
    segmentSamplesRef.current += frame.length;

    const frameMs = (input.length / SAMPLE_RATE) * 1000;
    if (rms >= SILENCE_RMS) {
      speechSamplesRef.current += input.length;
      silenceMsRef.current = 0;
    } else {
      silenceMsRef.current += frameMs;
    }

    const hasSpeech = speechSamplesRef.current / SAMPLE_RATE >= MIN_SPEECH_SECONDS;
    const finished =
      silenceMsRef.current >= optionsRef.current.silenceThresholdMs ||
      segmentSamplesRef.current / SAMPLE_RATE >= MAX_SEGMENT_SECONDS;
    if (hasSpeech && finished) void finalizeRef.current();
  }, []);

  const start = useCallback(async () => {
    if (sessionRef.current) return;
    setError(null);
    setTranscription('');
    setQuestion('');
    setAnswer(null);
    setHistory([]);
    conversationIdRef.current = null;
    setPlayback(null);
    segmentRef.current = [];
    segmentSamplesRef.current = 0;
    speechSamplesRef.current = 0;
    silenceMsRef.current = 0;

    try {
      const stream =
        optionsRef.current.source === 'system'
          ? await navigator.mediaDevices.getDisplayMedia({ audio: true, video: true })
          : await navigator.mediaDevices.getUserMedia({
              audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
            });
      if (!stream.getAudioTracks().length) {
        stream.getTracks().forEach((track) => {
          track.stop();
        });
        throw new Error(
          'No system audio was shared. Choose a tab or screen with audio and enable Share audio.',
        );
      }
      // Video is required by Chromium's display picker; only audio is processed.
      stream.getVideoTracks().forEach((track) => {
        track.stop();
      });
      streamRef.current = stream;
      const context = new AudioContext({ sampleRate: SAMPLE_RATE });
      contextRef.current = context;
      await context.resume();

      const source = context.createMediaStreamSource(stream);
      sourceRef.current = source;
      const processor = context.createScriptProcessor(4096, 1, 1);
      processorRef.current = processor;
      processor.onaudioprocess = handleAudio;

      // A muted sink keeps the processor running; nothing is played back to the speakers.
      const sink = context.createGain();
      sink.gain.value = 0;
      sinkRef.current = sink;
      source.connect(processor);
      processor.connect(sink);
      sink.connect(context.destination);

      sessionRef.current = true;
      listeningRef.current = true;
      setStatus('recording');
      stream.getAudioTracks()[0]?.addEventListener(
        'ended',
        () => {
          if (sessionRef.current) stopRef.current();
        },
        { once: true },
      );
    } catch (caught) {
      releaseMicrophone();
      setStatus('idle');
      const denied =
        caught instanceof DOMException &&
        (caught.name === 'NotAllowedError' || caught.name === 'SecurityError');
      const captureSource = optionsRef.current.source;
      setError(
        denied
          ? captureSource === 'system'
            ? 'System audio capture was denied or cancelled. Allow sisappInt in the Windows share picker, select the browser tab or screen playing the interview, and enable Share audio.'
            : 'Windows is blocking the microphone. Open Windows Settings → Privacy & security → Microphone and turn on "Let desktop apps access your microphone".'
          : caught instanceof Error
            ? caught.message
            : 'Could not open the microphone. Check Windows microphone permissions.',
      );
    }
  }, [handleAudio, releaseMicrophone]);

  const pause = useCallback(() => {
    if (!sessionRef.current || !listeningRef.current) return;
    listeningRef.current = false;
    segmentRef.current = [];
    segmentSamplesRef.current = 0;
    speechSamplesRef.current = 0;
    silenceMsRef.current = 0;
    setStatus('paused');
  }, []);

  const resume = useCallback(() => {
    if (!sessionRef.current) return;
    segmentRef.current = [];
    segmentSamplesRef.current = 0;
    speechSamplesRef.current = 0;
    silenceMsRef.current = 0;
    listeningRef.current = true;
    setStatus('recording');
  }, []);

  /** "Answer now": stop waiting for the silence and process what was said. */
  const finishSpeaking = useCallback(() => {
    void finalizeRef.current(true);
  }, []);

  const stop = useCallback(() => {
    runIdRef.current += 1;
    releaseMicrophone();
    processingRef.current = false;
    segmentRef.current = [];
    segmentSamplesRef.current = 0;
    speechSamplesRef.current = 0;
    silenceMsRef.current = 0;
    speechResolveRef.current?.();
    window.speechSynthesis.cancel();
    const audio = audioRef.current;
    audio?.pause();
    if (audio) audio.currentTime = 0;
    setPlayback(null);
    setStatus('idle');
  }, [releaseMicrophone]);

  useEffect(() => {
    stopRef.current = stop;
  }, [stop]);

  useEffect(() => {
    return () => {
      runIdRef.current += 1;
      speechResolveRef.current?.();
      releaseMicrophone();
      window.speechSynthesis.cancel();
    };
  }, [releaseMicrophone]);

  const play = useCallback(() => {
    const audio = audioRef.current;
    if (!audio) return;
    void audio.play().catch(() => undefined);
    setPlayback((prev) =>
      prev ? { ...prev, playing: true } : { playing: true, currentTime: 0, duration: 0 },
    );
  }, []);
  const pausePlayback = useCallback(() => {
    audioRef.current?.pause();
    setPlayback((prev) => (prev ? { ...prev, playing: false } : null));
  }, []);
  const stopPlayback = useCallback(() => {
    const audio = audioRef.current;
    audio?.pause();
    if (audio) audio.currentTime = 0;
    speechResolveRef.current?.();
    setPlayback(null);
  }, []);

  return {
    status,
    transcription,
    question,
    answer,
    history,
    playback,
    activityLevel,
    error,
    start,
    pause,
    resume,
    finishSpeaking,
    stop,
    togglePlayback: playback?.playing ? pausePlayback : play,
    stopPlayback,
  };
}

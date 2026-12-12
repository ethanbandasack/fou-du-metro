import { useEffect, useEffectEvent, useRef, useState, useSyncExternalStore } from 'react';
import { createVoiceSession, recognitionConstructor, type SpeechAPI, type VoiceSession } from '@/features/voice/voiceSession';

const noSubscription = () => () => {};

function browserRecognition() {
  const browser: Window & SpeechAPI = window;
  return recognitionConstructor(browser);
}

export type Voice = ReturnType<typeof useVoice>;

/** Both quiz modes stop dictation when they stop accepting input. */
export function useVoice(active: boolean, onTranscript: (transcript: string, isFinal: boolean) => void) {
  const Recognition = useSyncExternalStore(noSubscription, browserRecognition, () => undefined);
  const [listening, setListening] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [error, setError] = useState<string | null>(null);
  const session = useRef<VoiceSession | null>(null);

  // The session stays alive across guesses and reads the latest question and difficulty.
  const receive = useEffectEvent(onTranscript);
  useEffect(() => {
    if (!Recognition) return;
    const current = createVoiceSession(() => new Recognition(), {
      onTranscript: (text, isFinal) => {
        setTranscript(text);
        receive(text, isFinal);
      },
      onStart() {
        setListening(true);
        setError(null);
      },
      onStop() {
        setListening(false);
        setTranscript('');
      },
      onError(message) {
        setListening(false);
        setError(message);
      },
    });
    session.current = current;
    return () => {
      current.stop();
      session.current = null;
    };
  }, [Recognition]);

  useEffect(() => {
    if (!active) session.current?.stop();
  }, [active]);

  const toggle = () => listening ? session.current?.stop() : session.current?.start();
  return { supported: !!Recognition, enabled: active && !!Recognition, listening, transcript, error, toggle };
}

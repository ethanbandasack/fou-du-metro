import { describe, expect, it, vi } from "vitest";
import { createVoiceSession, recognitionConstructor, type RecognitionLike } from "@/features/voice/voiceSession";

class FakeRecognition implements RecognitionLike {
  lang = "";
  continuous = false;
  interimResults = false;
  onresult: RecognitionLike["onresult"] = null;
  onend: RecognitionLike["onend"] = null;
  onerror: RecognitionLike["onerror"] = null;
  starts = 0;
  start = () => { this.starts++; };
  stop = () => { this.onend?.(); };
  say(transcript: string, isFinal: boolean) {
    const result = Object.assign([{ transcript }], { isFinal });
    this.onresult?.({ resultIndex: 0, results: [result] });
  }
}

function setup() {
  const recognition = new FakeRecognition();
  const onTranscript = vi.fn();
  const onStart = vi.fn();
  const onStop = vi.fn();
  const onError = vi.fn();
  const session = createVoiceSession(() => recognition, { onTranscript, onStart, onStop, onError });
  return { recognition, session, onTranscript, onStart, onStop, onError };
}

describe("recognitionConstructor", () => {
  it("prefers the standard browser API, falling back to the prefixed version", () => {
    class Prefixed extends FakeRecognition {}
    expect(recognitionConstructor({ SpeechRecognition: FakeRecognition, webkitSpeechRecognition: Prefixed })).toBe(FakeRecognition);
    expect(recognitionConstructor({ webkitSpeechRecognition: Prefixed })).toBe(Prefixed);
    expect(recognitionConstructor({})).toBeUndefined();
  });
});

describe("createVoiceSession", () => {
  it("constructs the browser recognizer once and only after the user starts dictating", () => {
    const create = vi.fn(() => new FakeRecognition());
    const session = createVoiceSession(create, { onTranscript: vi.fn(), onStart: vi.fn(), onStop: vi.fn(), onError: vi.fn() });
    expect(create).not.toHaveBeenCalled();
    session.start();
    session.stop();
    session.start();
    expect(create).toHaveBeenCalledTimes(1);
  });

  it("listens continuously in French with interim results", () => {
    const { recognition, session, onStart } = setup();
    session.start();
    expect(recognition).toMatchObject({ lang: "fr-FR", continuous: true, interimResults: true, starts: 1 });
    expect(onStart).toHaveBeenCalledOnce();
  });

  it("ignores a second start while listening (the browser would throw)", () => {
    const { recognition, session } = setup();
    session.start();
    session.start();
    expect(recognition.starts).toBe(1);
  });

  it("survives a browser refusing to start while still stopping", () => {
    const { recognition, session, onStart } = setup();
    recognition.start = () => { throw new Error("InvalidStateError"); };
    expect(() => session.start()).not.toThrow();
    expect(onStart).toHaveBeenCalledOnce();
  });

  it("forwards interim and final transcripts", () => {
    const { recognition, session, onTranscript } = setup();
    session.start();
    recognition.say("nation", false);
    recognition.say("nation bastille", true);
    expect(onTranscript.mock.calls).toEqual([["nation", false], ["nation bastille", true]]);
  });

  it("restarts when the browser ends recognition on its own", () => {
    const { recognition, session, onStop } = setup();
    session.start();
    recognition.onend?.();
    expect(recognition.starts).toBe(2);
    expect(onStop).not.toHaveBeenCalled();
  });

  it("stays stopped after the player stops it", () => {
    const { recognition, session, onStop } = setup();
    session.start();
    session.stop();
    expect(recognition.starts).toBe(1);
    expect(onStop).toHaveBeenCalledOnce();
  });

  it("gives up and reports a refused microphone", () => {
    const { recognition, session, onError, onStop } = setup();
    session.start();
    recognition.onerror?.({ error: "not-allowed" });
    recognition.onend?.();
    expect(recognition.starts).toBe(1);
    expect(onError).toHaveBeenCalledWith(expect.stringMatching(/micro/i));
    expect(onStop).not.toHaveBeenCalled();
  });

  it("ignores silence timeouts", () => {
    const { recognition, session, onError } = setup();
    session.start();
    recognition.onerror?.({ error: "no-speech" });
    expect(onError).not.toHaveBeenCalled();
  });
});

"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Stethoscope,
  X,
  Send,
  Mic,
  Square,
  Volume2,
  Loader2,
  Sparkles,
  Leaf,
  Eye,
} from "lucide-react";
import { useDiagnosis } from "./diagnosis-context";
import type { DetectionResult } from "@/lib/types";
import { useToast } from "@/hooks/use-toast";

interface ChatMsg {
  id: string;
  role: "user" | "assistant";
  content: string;
  /** whether this assistant message was triggered by voice (auto-speak) */
  voiced?: boolean;
}

const EASE = [0.16, 1, 0.3, 1] as const;

const SUGGESTIONS_WITH_IMAGE: { label: string; q: string }[] = [
  {
    label: "What's this spot?",
    q: "Look at the photo carefully — what is the dark spot/lesion on this leaf, and is it dangerous?",
  },
  {
    label: "Which leaves to cut?",
    q: "Looking at the photo, which leaves should I prune off to stop this from spreading?",
  },
  {
    label: "Is it safe to eat?",
    q: "Looking at the photo, is the fruit from this plant still safe to eat?",
  },
  {
    label: "Organic cure?",
    q: "What is the best organic way to treat what you can see on this leaf?",
  },
];

const SUGGESTIONS_NO_IMAGE: { label: string; q: string }[] = [
  { label: "Is it safe to eat?", q: "Is the fruit from this plant still safe to eat?" },
  { label: "Organic cure?", q: "What is the best organic way to treat this?" },
  { label: "How does it spread?", q: "How does this disease spread to other plants?" },
  { label: "When to spray?", q: "When and how often should I apply the treatment?" },
];

/** Downscale a source image data URL to a max dimension JPEG for fast chat.
 * Returns null until the (async) image load + canvas draw completes. The
 * derived return avoids any synchronous setState inside the effect. */
function useDownscaledImage(src: string | null, maxDim = 1280): string | null {
  // Track which src the cached `out` corresponds to so we can derive the
  // correct value during render (null when src is null or hasn't loaded yet).
  const [state, setState] = useState<{
    src: string | null;
    out: string | null;
  }>({ src: null, out: null });

  useEffect(() => {
    if (!src) return;
    let cancelled = false;
    const img = new Image();
    img.onload = () => {
      if (cancelled) return;
      let { width, height } = img;
      const largest = Math.max(width, height);
      if (largest > maxDim) {
        const scale = maxDim / largest;
        width = Math.round(width * scale);
        height = Math.round(height * scale);
      }
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        setState({ src, out: src });
        return;
      }
      ctx.drawImage(img, 0, 0, width, height);
      try {
        const dataUrl = canvas.toDataURL("image/jpeg", 0.85);
        setState({ src, out: dataUrl });
      } catch {
        // tainted canvas or other failure — fall back to the raw source
        setState({ src, out: src });
      }
    };
    img.onerror = () => {
      if (!cancelled) setState({ src, out: src });
    };
    img.src = src;
    return () => {
      cancelled = true;
    };
  }, [src, maxDim]);

  // Derive: only return the cached output if it matches the current src.
  return src && state.src === src ? state.out : null;
}

export function PlantDoctorChat() {
  const { result, image, openChatNonce } = useDiagnosis();
  const { toast } = useToast();
  // Downscale the diagnosis photo once so chat stays fast even with big phone photos.
  const chatImage = useDownscaledImage(image);

  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMsg[]>([
    {
      id: "intro",
      role: "assistant",
      content:
        "Namaste! I'm your Plant Doctor. Scan or upload a leaf and I'll look at it with you — ask me anything about symptoms, treatment, or whether the crop is still safe to eat. You can type, or tap the mic and speak.",
    },
  ]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [recording, setRecording] = useState(false);
  const [transcribing, setTranscribing] = useState(false);
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const [autoSpeak, setAutoSpeak] = useState(true);
  /** id of the assistant message currently receiving streamed tokens */
  const [streamingId, setStreamingId] = useState<string | null>(null);

  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const audioElRef = useRef<HTMLAudioElement | null>(null);
  const playQueueRef = useRef<string | null>(null);

  // Auto-scroll to latest message
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, sending]);

  // Open the chat panel whenever the "Talk to Doctor" CTA (on the diagnosis
  // report) requests it. openChatNonce starts at 0, so the initial mount run
  // is a no-op; every subsequent increment opens the panel.
  useEffect(() => {
    if (openChatNonce > 0) {
      setOpen(true);
    }
  }, [openChatNonce]);

  const contextLabel = useMemo(() => {
    if (!result || !result.isPlant) return null;
    if (result.diseaseName === "Healthy")
      return `Healthy ${result.plantType}`;
    return `${result.diseaseName} · ${result.plantType}`;
  }, [result]);

  // Keep the intro message in sync with whether the doctor can currently see a photo.
  const introText = useMemo(() => {
    if (chatImage) {
      return "Namaste! I'm your Plant Doctor and I can see the leaf photo you scanned. Ask me anything — what a spot is, how to treat it, whether the fruit is safe to eat, or which leaves to remove. Type, or tap the mic and speak.";
    }
    return "Namaste! I'm your Plant Doctor. Scan or upload a leaf and I'll look at it with you — ask me anything about symptoms, treatment, or whether the crop is still safe to eat. You can type, or tap the mic and speak.";
  }, [chatImage]);

  const suggestions = chatImage ? SUGGESTIONS_WITH_IMAGE : SUGGESTIONS_NO_IMAGE;

  const send = useCallback(
    async (question: string, fromVoice = false) => {
      const q = question.trim();
      if (!q || sending) return;

      const userMsg: ChatMsg = {
        id: `u-${Date.now()}`,
        role: "user",
        content: q,
      };
      const history = messages
        .filter((m) => m.id !== "intro")
        .slice(-6)
        .map((m) => ({ role: m.role, content: m.content }));

      setMessages((prev) => [...prev, userMsg]);
      setInput("");
      setSending(true);

      // The assistant reply is created up-front with empty content; streamed
      // tokens are appended to it as they arrive.
      const replyId = `a-${Date.now()}`;
      setMessages((prev) => [
        ...prev,
        { id: replyId, role: "assistant", content: "", voiced: fromVoice },
      ]);
      setStreamingId(replyId);

      let fullText = "";
      let streamError: string | null = null;
      try {
        const res = await fetch("/api/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            question: q,
            diagnosis: result as DetectionResult | null,
            history,
            // Send the (downscaled) leaf photo so the doctor can SEE it and
            // answer questions about specific visible features.
            image: chatImage ?? undefined,
          }),
        });

        // --- Streaming path (SSE) ---
        const ct = res.headers.get("content-type") || "";
        if (!res.ok || !ct.includes("text/event-stream")) {
          // Non-streaming error response — surface as a toast.
          const data = await res.json().catch(() => ({}));
          throw new Error(
            (data && (data.error as string)) || "The doctor couldn't reply.",
          );
        }

        const reader = res.body?.getReader();
        if (!reader) throw new Error("No response stream available.");
        const decoder = new TextDecoder();
        let buffer = "";
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          // SSE events are separated by a blank line (\n\n).
          let sepIdx: number;
          while ((sepIdx = buffer.indexOf("\n\n")) !== -1) {
            const block = buffer.slice(0, sepIdx);
            buffer = buffer.slice(sepIdx + 2);
            const dataLine = block
              .split("\n")
              .find((l) => l.startsWith("data:"));
            if (!dataLine) continue;
            const payload = dataLine.slice(5).trim();
            if (payload.length === 0) continue;
            if (payload === "[DONE]") continue;
            try {
              const obj = JSON.parse(payload) as {
                content?: string;
                error?: string;
              };
              if (typeof obj.content === "string" && obj.content.length > 0) {
                fullText += obj.content;
                setMessages((prev) =>
                  prev.map((m) =>
                    m.id === replyId ? { ...m, content: fullText } : m,
                  ),
                );
              }
              if (typeof obj.error === "string" && obj.error.length > 0) {
                streamError = obj.error;
              }
            } catch {
              // Ignore unparseable event lines.
            }
          }
        }

        if (streamError) {
          throw new Error(streamError);
        }
        if (fullText.trim().length === 0) {
          throw new Error("The doctor returned an empty reply.");
        }

        // Voice flow: speak the fully-assembled reply once the stream ends.
        if (fromVoice && autoSpeak) {
          setTimeout(() => speak(fullText, replyId), 120);
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Something went wrong.";
        // Remove the empty/failed assistant bubble and toast the error.
        setMessages((prev) =>
          prev.filter((m) => m.id !== replyId || fullText.length > 0),
        );
        toast({ title: "No reply", description: msg, variant: "destructive" });
      } finally {
        setStreamingId(null);
        setSending(false);
      }
    },
    [messages, sending, result, chatImage, autoSpeak, toast],
  );

  /* --------------------------- Voice (ASR) --------------------------- */

  const stopRecording = useCallback(() => {
    const rec = mediaRecorderRef.current;
    if (rec && rec.state !== "inactive") {
      rec.stop();
    }
    setRecording(false);
  }, []);

  const startRecording = useCallback(async () => {
    if (!navigator.mediaDevices?.getUserMedia) {
      toast({
        title: "Mic not available",
        description: "Your browser doesn't support voice input.",
        variant: "destructive",
      });
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      // pick a supported mime type
      const candidates = [
        "audio/webm;codecs=opus",
        "audio/webm",
        "audio/mp4",
        "audio/ogg",
      ];
      const mimeType =
        candidates.find((c) => MediaRecorder.isTypeSupported(c)) || "";
      const rec = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
      chunksRef.current = [];

      rec.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };

      rec.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunksRef.current, {
          type: rec.mimeType || "audio/webm",
        });
        if (blob.size === 0) {
          toast({
            title: "No audio captured",
            description: "Try again and speak clearly.",
            variant: "destructive",
          });
          return;
        }
        setTranscribing(true);
        try {
          const reader = new FileReader();
          reader.onload = async () => {
            const dataUrl = reader.result as string;
            try {
              const res = await fetch("/api/asr", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ audio: dataUrl }),
              });
              const data = await res.json();
              if (!res.ok || !data.success) {
                throw new Error(data.error || "Transcription failed.");
              }
              const text: string = (data.text || "").trim();
              if (!text) {
                toast({
                  title: "Didn't catch that",
                  description: "Try speaking again, a bit clearer.",
                });
                return;
              }
              // auto-send the transcribed question by voice
              send(text, true);
            } catch (err) {
              const msg =
                err instanceof Error ? err.message : "Transcription failed.";
              toast({
                title: "Voice error",
                description: msg,
                variant: "destructive",
              });
            } finally {
              setTranscribing(false);
            }
          };
          reader.onerror = () => {
            setTranscribing(false);
            toast({
              title: "Voice error",
              description: "Could not read the recording.",
              variant: "destructive",
            });
          };
          reader.readAsDataURL(blob);
        } catch (err) {
          setTranscribing(false);
          const msg =
            err instanceof Error ? err.message : "Transcription failed.";
          toast({
            title: "Voice error",
            description: msg,
            variant: "destructive",
          });
        }
      };

      mediaRecorderRef.current = rec;
      rec.start();
      setRecording(true);
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "Microphone access denied.";
      toast({
        title: "Mic blocked",
        description: msg,
        variant: "destructive",
      });
    }
  }, [send, toast]);

  /* ----------------------------- TTS ----------------------------- */

  const speak = useCallback(
    async (text: string, id: string) => {
      if (!text || speakingId) return;
      setSpeakingId(id);
      try {
        const res = await fetch("/api/tts", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text }),
        });
        const ct = res.headers.get("content-type") || "";
        if (!res.ok || !ct.includes("audio/wav")) {
          const data = await res.json().catch(() => ({}));
          throw new Error(data.error || "Voice synthesis failed.");
        }
        const blob = await res.blob();
        const url = URL.createObjectURL(blob);
        if (audioElRef.current) {
          audioElRef.current.pause();
        }
        const audio = new Audio(url);
        audioElRef.current = audio;
        playQueueRef.current = id;
        audio.onended = () => {
          setSpeakingId(null);
          playQueueRef.current = null;
          URL.revokeObjectURL(url);
        };
        audio.onerror = () => {
          setSpeakingId(null);
          playQueueRef.current = null;
          URL.revokeObjectURL(url);
        };
        await audio.play().catch(() => {
          setSpeakingId(null);
          playQueueRef.current = null;
        });
      } catch (err) {
        setSpeakingId(null);
        const msg = err instanceof Error ? err.message : "Playback failed.";
        toast({ title: "Voice error", description: msg, variant: "destructive" });
      }
    },
    [speakingId, toast],
  );

  const stopSpeaking = useCallback(() => {
    if (audioElRef.current) {
      audioElRef.current.pause();
      audioElRef.current = null;
    }
    setSpeakingId(null);
    playQueueRef.current = null;
  }, []);

  const onKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      send(input);
    }
  };

  return (
    <>
      {/* Floating launcher */}
      <motion.button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label={open ? "Close Plant Doctor" : "Open Plant Doctor chat"}
        className="fixed bottom-5 right-5 z-[80] flex h-14 w-14 items-center justify-center rounded-full bg-forest text-cream shadow-[0_18px_40px_-8px_rgba(1,71,46,0.55)] transition-transform hover:scale-105 sm:h-16 sm:w-16"
        whileTap={{ scale: 0.92 }}
      >
        <AnimatePresence mode="wait" initial={false}>
          {open ? (
            <motion.span
              key="x"
              initial={{ rotate: -90, opacity: 0 }}
              animate={{ rotate: 0, opacity: 1 }}
              exit={{ rotate: 90, opacity: 0 }}
              transition={{ duration: 0.25, ease: EASE }}
            >
              <X className="h-6 w-6" strokeWidth={2.5} />
            </motion.span>
          ) : (
            <motion.span
              key="doc"
              initial={{ rotate: 90, opacity: 0 }}
              animate={{ rotate: 0, opacity: 1 }}
              exit={{ rotate: -90, opacity: 0 }}
              transition={{ duration: 0.25, ease: EASE }}
              className="relative"
            >
              <Stethoscope className="h-6 w-6" strokeWidth={2.2} />
              <span className="absolute -right-0.5 -top-0.5 flex h-2.5 w-2.5">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-sage opacity-75" />
                <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-sage" />
              </span>
            </motion.span>
          )}
        </AnimatePresence>
      </motion.button>

      {/* Chat panel */}
      <AnimatePresence>
        {open && (
          <motion.div
            key="panel"
            initial={{ opacity: 0, y: 30, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 30, scale: 0.96 }}
            transition={{ duration: 0.4, ease: EASE }}
            className="fixed inset-x-3 bottom-24 z-[79] flex max-h-[78vh] flex-col overflow-hidden rounded-[2rem] bg-cream shadow-[0_30px_70px_-15px_rgba(1,71,46,0.5)] sm:inset-x-auto sm:right-5 sm:bottom-24 sm:w-[26rem] sm:max-h-[34rem]"
          >
            {/* Header */}
            <div className="flex items-center justify-between gap-3 bg-forest px-5 py-4 text-cream">
              <div className="flex items-center gap-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-full bg-cream/15">
                  <Stethoscope className="h-5 w-5 text-sage" strokeWidth={2.4} />
                </div>
                <div>
                  <p className="text-sm font-bold uppercase tracking-[0.18em]">
                    Plant Doctor
                  </p>
                  <p className="text-[10px] uppercase tracking-[0.18em] text-sage/70">
                    AI · {chatImage ? "seeing your leaf" : "always on"}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setAutoSpeak((v) => !v)}
                  title={autoSpeak ? "Auto-speak is on" : "Auto-speak is off"}
                  className={`flex h-8 w-8 items-center justify-center rounded-full transition-colors ${
                    autoSpeak
                      ? "bg-sage text-forest"
                      : "bg-cream/10 text-cream/60 hover:bg-cream/20"
                  }`}
                >
                  <Volume2 className="h-4 w-4" strokeWidth={2.4} />
                </button>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label="Close"
                  className="flex h-8 w-8 items-center justify-center rounded-full bg-cream/10 text-cream transition-colors hover:bg-cream/20"
                >
                  <X className="h-4 w-4" strokeWidth={2.4} />
                </button>
              </div>
            </div>

            {/* Context chip — shows image-awareness */}
            {(chatImage || contextLabel) && (
              <div className="flex items-center gap-2 border-b border-forest/10 bg-olive/50 px-5 py-2">
                {chatImage ? (
                  <Eye className="h-3.5 w-3.5 shrink-0 text-forest" strokeWidth={2.5} />
                ) : (
                  <Leaf className="h-3.5 w-3.5 shrink-0 text-forest" strokeWidth={2.5} />
                )}
                <span className="shrink-0 text-[10px] font-bold uppercase tracking-[0.15em] text-forest/70">
                  {chatImage ? "Seeing your photo" : "Asking about"}
                </span>
                {contextLabel && (
                  <span className="truncate text-[11px] font-bold text-forest">
                    {contextLabel}
                  </span>
                )}
              </div>
            )}

            {/* Messages */}
            <div
              ref={scrollRef}
              className="pm-scroll flex-1 space-y-3 overflow-y-auto bg-cream px-4 py-4"
            >
              {messages.map((m) => {
                const displayContent =
                  m.id === "intro" ? introText : m.content;
                const isStreamingThis = streamingId === m.id;
                return (
                  <MessageBubble
                    key={m.id}
                    msg={{ ...m, content: displayContent }}
                    speaking={speakingId === m.id}
                    streaming={isStreamingThis}
                    onSpeak={() =>
                      speakingId === m.id
                        ? stopSpeaking()
                        : speak(displayContent, m.id)
                    }
                  />
                );
              })}

              {/* "Thinking" indicator — only while waiting for the FIRST token
                  of the streaming reply (once tokens flow, the bubble itself
                  with its typing cursor is the feedback). */}
              {sending &&
                (!streamingId ||
                  !messages.some(
                    (m) =>
                      m.id === streamingId && m.content.length > 0,
                  )) && (
                  <div className="flex items-center gap-2 px-1 text-forest/60">
                    <Loader2 className="h-3.5 w-3.5 animate-spin" strokeWidth={2.5} />
                    <span className="text-[11px] uppercase tracking-[0.18em]">
                      {chatImage ? "Looking at your leaf…" : "Plant doctor is thinking…"}
                    </span>
                  </div>
                )}

              {/* Suggestions (only before first user question) */}
              {messages.length <= 1 && !sending && (
                <div className="flex flex-wrap gap-2 pt-2">
                  {suggestions.map((s) => (
                    <button
                      key={s.label}
                      type="button"
                      onClick={() => send(s.q)}
                      className="inline-flex items-center gap-1.5 rounded-full border border-forest/20 bg-olive/40 px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.12em] text-forest transition-colors hover:bg-olive"
                    >
                      <Sparkles className="h-3 w-3 text-moss" strokeWidth={2.5} />
                      {s.label}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Input row */}
            <div className="border-t border-forest/10 bg-cream px-3 py-3">
              <div className="flex items-end gap-2">
                {/* Mic */}
                <button
                  type="button"
                  onClick={recording ? stopRecording : startRecording}
                  disabled={transcribing}
                  aria-label={
                    recording ? "Stop recording" : "Speak your question"
                  }
                  className={`relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full transition-colors disabled:opacity-50 ${
                    recording
                      ? "bg-[#9a3412] text-cream"
                      : "bg-olive text-forest hover:bg-sage"
                  }`}
                >
                  {transcribing ? (
                    <Loader2 className="h-4 w-4 animate-spin" strokeWidth={2.5} />
                  ) : recording ? (
                    <Square className="h-4 w-4" fill="currentColor" strokeWidth={0} />
                  ) : (
                    <Mic className="h-4 w-4" strokeWidth={2.4} />
                  )}
                  {recording && (
                    <span className="absolute -right-0.5 -top-0.5 flex h-3 w-3">
                      <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#e6b8b8] opacity-75" />
                      <span className="relative inline-flex h-3 w-3 rounded-full bg-[#9a3412]" />
                    </span>
                  )}
                </button>

                <textarea
                  ref={inputRef}
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={onKeyDown}
                  rows={1}
                  placeholder={
                    recording
                      ? "Listening…"
                      : transcribing
                        ? "Transcribing…"
                        : chatImage
                          ? "Ask about anything you see in the photo…"
                          : "Ask the plant doctor…"
                  }
                  className="max-h-28 min-h-[2.5rem] flex-1 resize-none rounded-[1.2rem] border border-forest/15 bg-cream px-4 py-2.5 text-sm text-forest placeholder:text-forest/40 focus:border-forest/40 focus:outline-none"
                />

                <button
                  type="button"
                  onClick={() => send(input)}
                  disabled={!input.trim() || sending}
                  aria-label="Send"
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-forest text-cream transition-transform hover:scale-105 disabled:opacity-40 disabled:hover:scale-100"
                >
                  <Send className="h-4 w-4" strokeWidth={2.4} />
                </button>
              </div>
              <p className="mt-2 px-1 text-[9px] uppercase tracking-[0.2em] text-forest/40">
                {recording
                  ? "Tap stop when done — your question will be sent & answered aloud"
                  : chatImage
                    ? "Doctor sees your photo · type or speak · Enter to send"
                    : "Type or speak · Enter to send"}
              </p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}

function MessageBubble({
  msg,
  speaking,
  streaming,
  onSpeak,
}: {
  msg: ChatMsg;
  speaking: boolean;
  streaming?: boolean;
  onSpeak: () => void;
}) {
  const isUser = msg.role === "user";
  // Show a pulsing typing cursor while this bubble is the one being streamed
  // into (and it already has some content). Before the first token, the global
  // "thinking…" indicator handles the feedback.
  const showCursor = !!streaming;
  return (
    <div className={`flex ${isUser ? "justify-end" : "justify-start"}`}>
      <div
        className={`group relative max-w-[85%] rounded-[1.4rem] px-4 py-2.5 text-sm ${
          isUser
            ? "rounded-br-md bg-forest text-cream"
            : "rounded-bl-md bg-olive text-forest"
        }`}
      >
        <p className="whitespace-pre-wrap text-pretty leading-relaxed">
          {msg.content}
          {showCursor && (
            <span
              aria-hidden="true"
              className="ml-0.5 inline-block h-[1.05em] w-[2px] translate-y-[0.15em] animate-pulse rounded-full bg-forest align-middle"
            />
          )}
        </p>
        {!isUser && !streaming && (
          <button
            type="button"
            onClick={onSpeak}
            aria-label={speaking ? "Stop voice" : "Play voice"}
            className={`mt-1.5 inline-flex items-center gap-1 rounded-full px-2 py-1 text-[9px] font-bold uppercase tracking-[0.15em] transition-colors ${
              speaking
                ? "bg-forest text-cream"
                : "bg-forest/10 text-forest/60 hover:bg-forest/20"
            }`}
          >
            <Volume2 className="h-3 w-3" strokeWidth={2.5} />
            {speaking ? "Speaking…" : "Listen"}
          </button>
        )}
      </div>
    </div>
  );
}

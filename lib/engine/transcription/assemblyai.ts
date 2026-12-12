// import https from "node:https";
import { AssemblyAI } from "assemblyai";
import { getConfig } from "@/lib/engine/config/engine-config";
import { createLogger } from "@/lib/logger";
import type { TranscriptResult, WordToken, SentimentSegment } from "@/lib/types/analysis";

const log = createLogger("assemblyai");


// ─── Known filler words ───────────────────────────────────────────────────────

const FILLER_WORDS = new Set([
  "um", "uh", "umm", "uhh", "hmm", "hm",
  "like", "you know", "i mean", "basically",
  "literally", "actually", "so", "right",
  "kind of", "sort of", "just", "anyway",
]);

function isFiller(word: string): boolean {
  return FILLER_WORDS.has(word.toLowerCase().replace(/[^a-z\s]/g, ""));
}

// ─── Submit audio to AssemblyAI ───────────────────────────────────────────────
// Returns the AssemblyAI transcript ID immediately (async transcription).
// The caller stores this ID and later polls pollTranscript().

export async function submitTranscription(audioBuffer: Buffer, mimeType: string): Promise<string> {
  const config = getConfig();
  const { apiKey, model } = config.transcription.assemblyai;
  const client = new AssemblyAI({ apiKey });

  log.info("submit", "Uploading audio buffer to AssemblyAI…", {
    sizeKb: Math.round(audioBuffer.length / 1024),
    mimeType,
    speechModels: [model],
  });

  const uploadUrl = await client.files.upload(audioBuffer);

  log.info("submit", "Audio uploaded", { uploadUrl });

  const transcript = await client.transcripts.submit({
    audio_url: uploadUrl,
    speech_models: [model],
    disfluencies: true,
    format_text: false,
    sentiment_analysis: true,
  });

  log.info("submit", "Transcription job submitted", { transcriptId: transcript.id });
  return transcript.id;
}

// ─── Poll AssemblyAI for transcript result ────────────────────────────────────
// Returns null if still processing, throws on failure.

export async function pollTranscript(transcriptId: string): Promise<TranscriptResult | null> {
  const config = getConfig();
  const client = new AssemblyAI({ apiKey: config.transcription.assemblyai.apiKey });

  log.info("poll", "Checking transcript status…", { transcriptId });
  const transcript = await client.transcripts.get(transcriptId);
  log.info("poll", "AssemblyAI status received", { transcriptId, status: transcript.status });

  if (transcript.status === "queued" || transcript.status === "processing") {
    return null;
  }

  if (transcript.status === "error") {
    log.error("poll", "AssemblyAI returned error status", { transcriptId, error: transcript.error });
    throw new Error(`AssemblyAI transcription failed: ${transcript.error ?? "unknown error"}`);
  }

  // status === "completed"
  const words: WordToken[] = (transcript.words ?? []).map((w) => ({
    word: w.text ?? "",
    start: w.start ?? 0,
    end: w.end ?? 0,
    confidence: w.confidence ?? 1,
    isFiller: isFiller(w.text ?? ""),
  }));

  const fillerCount = words.filter((w) => w.isFiller).length;

  const sentiment: SentimentSegment[] = (transcript.sentiment_analysis_results ?? []).map((s) => ({
    text: s.text,
    sentiment: s.sentiment as "POSITIVE" | "NEGATIVE" | "NEUTRAL",
    confidence: s.confidence,
    start: s.start,
    end: s.end,
  }));

  const durationMs =
    transcript.audio_duration != null
      ? Math.round(transcript.audio_duration * 1000)
      : (words.at(-1)?.end ?? 0);

  log.info("poll", "Transcript parsed", {
    transcriptId,
    wordCount: words.length,
    fillerCount,
    sentimentSegments: sentiment.length,
    durationMs,
  });

  return {
    raw: transcript.text ?? "",
    words,
    sentiment,
    durationMs,
    assemblyJobId: transcriptId,
  };
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function mimeTypeToExt(mimeType: string): string {
  const map: Record<string, string> = {
    "audio/mpeg": "mp3",
    "audio/mp4": "m4a",
    "audio/wav": "wav",
    "audio/webm": "webm",
    "video/webm": "webm",
    "audio/ogg": "ogg",
    "audio/flac": "flac",
  };
  return map[mimeType] ?? "audio";
}

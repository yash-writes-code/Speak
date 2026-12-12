// ─── Engine Configuration ─────────────────────────────────────────────────────
// All provider selection is driven by environment variables.
// Swap any provider without touching application code.

export type TranscriptionProvider = "assemblyai";
export type LLMProvider = "openrouter";

export interface EngineConfig {
  transcription: {
    provider: TranscriptionProvider;
    assemblyai: {
      apiKey: string;
      model: string; // e.g. "assemblyai-stt-3-7" (recommended) or "universal-2"
    };
  };
  llm: {
    provider: LLMProvider;
    openrouter: {
      apiKey: string;
      model: string; // any OpenRouter model string
      siteUrl?: string;
      siteName?: string;
    };
  };
  audio: {
    maxFileSizeBytes: number;
    allowedMimeTypes: string[];
  };
}

function requireEnv(key: string): string {
  const val = process.env[key];
  if (!val) throw new Error(`Missing required environment variable: ${key}`);
  return val;
}

function getEngineConfig(): EngineConfig {
  return {
    transcription: {
      provider: "assemblyai",
      assemblyai: {
        apiKey: requireEnv("ASSEMBLYAI_API_KEY"),
        // "assemblyai-stt-3-7" (recommended) or "universal-2"
        model: "universal-2",
      },
    },
    llm: {
      provider: "openrouter",
      openrouter: {
        apiKey: requireEnv("OPENROUTER_API_KEY"),
        // Default: cheap + fast. Override with any OpenRouter model string.
        // e.g. "openai/gpt-4o", "anthropic/claude-3.5-haiku", "google/gemini-flash-1.5"
        model: process.env.OPENROUTER_MODEL ?? "mistralai/mistral-nemo",
        siteUrl: process.env.NEXT_PUBLIC_SITE_URL,
        siteName: process.env.NEXT_PUBLIC_SITE_NAME ?? "Speak",
      },
    },
    audio: {
      // 10MB max upload
      maxFileSizeBytes: parseInt(process.env.MAX_AUDIO_SIZE_BYTES ?? "10485760"),
      allowedMimeTypes: [
        "audio/mpeg",       // mp3, mp2
        "audio/mp3",        // mp3 (some browsers)
        "audio/mp4",        // m4a, m4p
        "audio/x-m4a",      // m4a (some browsers)
        "audio/wav",        // wav
        "audio/x-wav",      // wav (some browsers)
        "audio/wave",       // wav
        "audio/webm",       // webm (browser recording)
        "audio/ogg",        // ogg, opus
        "audio/opus",       // opus
        "audio/flac",       // flac
        "audio/aac",        // aac
        "audio/aiff",       // aif
        "audio/x-aiff",     // aif
        "audio/ac3",        // ac3
        "video/webm",       // webm with video track
        "video/mp4",        // mp4, m4v
        "video/quicktime",  // mov
      ],
    },
  };
}

// Singleton — evaluated lazily so missing env vars only throw at runtime
let _config: EngineConfig | null = null;

export function getConfig(): EngineConfig {
  if (!_config) _config = getEngineConfig();
  return _config;
}

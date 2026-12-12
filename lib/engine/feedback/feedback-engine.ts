import OpenAI from "openai";
import { getConfig } from "@/lib/engine/config/engine-config";
import { buildFeedbackPrompt } from "./prompt-builder";
import { computeTextMetrics } from "@/lib/engine/metrics/text-metrics";
import { computeAudioMetrics } from "@/lib/engine/metrics/audio-metrics";
import { createLogger } from "@/lib/logger";
import type {
  TranscriptResult,
  FeedbackResult,
  AnalysisResult,
  UserGoal,
} from "@/lib/types/analysis";

const log = createLogger("feedback");

// ─── OpenRouter client (OpenAI-compatible) ────────────────────────────────────

function getOpenRouterClient() {
  const config = getConfig();
  return new OpenAI({
    baseURL: "https://openrouter.ai/api/v1",
    apiKey: config.llm.openrouter.apiKey,
    defaultHeaders: {
      "HTTP-Referer": config.llm.openrouter.siteUrl ?? "https://speakapp.ai",
      "X-Title": config.llm.openrouter.siteName ?? "Speak",
    },
  });
}

// ─── Call LLM for feedback ────────────────────────────────────────────────────

async function getLLMFeedback(params: {
  goal: UserGoal;
  transcript: TranscriptResult;
  textMetrics: ReturnType<typeof computeTextMetrics>;
  audioMetrics: ReturnType<typeof computeAudioMetrics>;
  rawTranscript: string;
}): Promise<FeedbackResult> {
  const config = getConfig();
  const client = getOpenRouterClient();

  log.info("llm", "Building prompt…", {
    model: config.llm.openrouter.model,
    goal: params.goal,
  });

  const { system, user } = buildFeedbackPrompt({
    goal: params.goal,
    textMetrics: params.textMetrics,
    audioMetrics: params.audioMetrics,
    rawTranscript: params.rawTranscript,
  });

  log.info("llm", "Sending request to OpenRouter…", { model: config.llm.openrouter.model });
  const llmStart = Date.now();

  const response = await client.chat.completions.create({
    model: config.llm.openrouter.model,
    messages: [
      { role: "system", content: system },
      { role: "user", content: user },
    ],
    temperature: 0.4,
    response_format: { type: "json_object" },
  });

  log.info("llm", "OpenRouter responded", {
    elapsedMs: Date.now() - llmStart,
    model: response.model,
    usage: response.usage,
  });

  const raw = response.choices[0]?.message?.content;
  if (!raw) throw new Error("LLM returned empty response");

  let parsed: Omit<FeedbackResult, "goal">;
  try {
    parsed = JSON.parse(raw);
    log.info("llm", "Feedback JSON parsed successfully", { overallScore: (parsed as FeedbackResult).overallScore });
  } catch {
    log.error("llm", "Failed to parse LLM JSON response", { raw: raw.slice(0, 300) });
    throw new Error(`LLM returned invalid JSON: ${raw.slice(0, 200)}`);
  }

  return { ...parsed, goal: params.goal };
}

// ─── Main orchestrator ────────────────────────────────────────────────────────

export async function runFeedbackEngine(params: {
  jobId: string;
  goal: UserGoal;
  transcript: TranscriptResult;
}): Promise<AnalysisResult> {
  const { jobId, goal, transcript } = params;
  const startTime = Date.now();

  log.info("run", "Computing text metrics…", { jobId });
  const textMetrics = computeTextMetrics(transcript);
  log.info("run", "Text metrics done", {
    jobId,
    wpm: textMetrics.wpm,
    fillerCount: textMetrics.fillerCount,
    wordCount: textMetrics.wordCount,
  });

  log.info("run", "Computing audio metrics…", { jobId });
  const audioMetrics = computeAudioMetrics(transcript);
  log.info("run", "Audio metrics done", {
    jobId,
    rhythmScore: audioMetrics.rhythmScore,
    toneVarietyScore: audioMetrics.toneVarietyScore,
    pauseCount: audioMetrics.pauseCount,
  });

  log.info("run", "Requesting LLM feedback…", { jobId, goal });
  const feedback = await getLLMFeedback({ goal, transcript, textMetrics, audioMetrics, rawTranscript: transcript.raw });

  const processingTimeMs = Date.now() - startTime;
  log.info("run", "Feedback engine complete", { jobId, processingTimeMs, overallScore: feedback.overallScore });

  return {
    jobId,
    goal,
    transcript,
    metrics: { text: textMetrics, audio: audioMetrics },
    feedback,
    processingTimeMs,
  };
}

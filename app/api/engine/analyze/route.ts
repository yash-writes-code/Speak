import { NextRequest, NextResponse } from "next/server";
import { submitTranscription } from "@/lib/engine/transcription/assemblyai";
import { createJob } from "@/lib/db/job-store";
import { getConfig } from "@/lib/engine/config/engine-config";
import { createLogger } from "@/lib/logger";
import type { SubmitResponse } from "@/lib/types/analysis";

const log = createLogger("analyze");

export async function POST(request: NextRequest) {
  const start = Date.now();
  log.info("POST", "Request received");

  try {
    const config = getConfig();

    // ── Parse multipart form ────────────────────────────────────────────────
    log.info("POST", "Parsing form data…");
    const formData = await request.formData();
    const audioFile = formData.get("audio") as File | null;
    const goal = (formData.get("goal") as string | null) ?? "consultant";

    if (!audioFile) {
      log.warn("POST", "Rejected — missing audio file");
      return NextResponse.json({ error: "Missing audio file" }, { status: 400 });
    }

    log.info("POST", "Audio file received", {
      name: audioFile.name,
      type: audioFile.type,
      sizeKb: Math.round(audioFile.size / 1024),
      goal,
    });

    // ── Validate goal ───────────────────────────────────────────────────────
    const validGoals = ["consultant", "performer", "content_creator"];
    if (!validGoals.includes(goal)) {
      log.warn("POST", "Rejected — invalid goal", { goal });
      return NextResponse.json(
        { error: `Invalid goal. Must be one of: ${validGoals.join(", ")}` },
        { status: 400 }
      );
    }

    // ── Validate file size ──────────────────────────────────────────────────
    if (audioFile.size > config.audio.maxFileSizeBytes) {
      log.warn("POST", "Rejected — file too large", { sizeKb: Math.round(audioFile.size / 1024) });
      return NextResponse.json(
        { error: `File too large. Max size: ${config.audio.maxFileSizeBytes / 1024 / 1024}MB` },
        { status: 413 }
      );
    }

    // ── Validate MIME type (strip codec params like ";codecs=opus") ──────────
    const baseMimeType = audioFile.type.split(";")[0].trim().toLowerCase();
    if (!config.audio.allowedMimeTypes.includes(baseMimeType)) {
      log.warn("POST", "Rejected — unsupported mime type", { type: audioFile.type });
      return NextResponse.json(
        { error: `Unsupported audio format: ${audioFile.type}. Allowed: ${config.audio.allowedMimeTypes.join(", ")}` },
        { status: 415 }
      );
    }

    // ── Submit to AssemblyAI ────────────────────────────────────────────────
    log.info("POST", "Buffering audio and submitting to AssemblyAI…");
    const audioBuffer = Buffer.from(await audioFile.arrayBuffer());
    const assemblyTranscriptId = await submitTranscription(audioBuffer, baseMimeType);
    log.info("POST", "AssemblyAI job created", { assemblyTranscriptId });

    // ── Persist job to DB ───────────────────────────────────────────────────
    log.info("POST", "Persisting job to DB…");
    const job = await createJob({
      goal: goal as "consultant" | "performer" | "content_creator",
      assemblyTranscriptId,
    });
    log.info("POST", "Job created", { jobId: job.id, elapsedMs: Date.now() - start });

    const response: SubmitResponse = {
      jobId: job.id,
      status: "processing",
      message: "Audio submitted. Poll /api/engine/status/:jobId for results.",
    };

    return NextResponse.json(response, { status: 202 });
  } catch (error) {
    log.error("POST", "Unhandled error", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Internal server error" },
      { status: 500 }
    );
  }
}

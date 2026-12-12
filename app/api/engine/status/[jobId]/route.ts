import { NextRequest, NextResponse } from "next/server";
import { getJob, completeJob, failJob } from "@/lib/db/job-store";
import { pollTranscript } from "@/lib/engine/transcription/assemblyai";
import { runFeedbackEngine } from "@/lib/engine/feedback/feedback-engine";
import { createLogger } from "@/lib/logger";
import type { StatusResponse } from "@/lib/types/analysis";

const log = createLogger("status");

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ jobId: string }> }
) {
  const { jobId } = await params;
  const start = Date.now();
  log.info("GET", `Poll received`, { jobId });

  try {
    // ── Fetch job from DB ───────────────────────────────────────────────────
    log.info("GET", "Fetching job from DB…", { jobId });
    const job = await getJob(jobId);

    if (!job) {
      log.warn("GET", "Job not found", { jobId });
      return NextResponse.json({ error: "Job not found" }, { status: 404 });
    }

    log.info("GET", "Job fetched", { jobId, status: job.status, goal: job.goal });

    // ── Already done ────────────────────────────────────────────────────────
    if (job.status === "completed") {
      log.info("GET", "Job already completed — returning cached result", { jobId });
      const response: StatusResponse = { jobId, status: "completed", result: job.result };
      return NextResponse.json(response);
    }

    if (job.status === "failed") {
      log.warn("GET", "Job previously failed — returning error", { jobId, error: job.error });
      const response: StatusResponse = { jobId, status: "failed", error: job.error };
      return NextResponse.json(response);
    }

    // ── Still processing — check AssemblyAI ─────────────────────────────────
    log.info("GET", "Polling AssemblyAI…", { assemblyTranscriptId: job.assemblyTranscriptId });
    let transcript;
    try {
      transcript = await pollTranscript(job.assemblyTranscriptId);
    } catch (err) {
      const message = err instanceof Error ? err.message : "Transcription failed";
      log.error("GET", "AssemblyAI poll threw an error — marking job failed", { jobId, error: message });
      await failJob(jobId, message);
      const response: StatusResponse = { jobId, status: "failed", error: message };
      return NextResponse.json(response);
    }

    if (!transcript) {
      log.info("GET", "AssemblyAI still processing — returning processing status", { jobId });
      const response: StatusResponse = { jobId, status: "processing" };
      return NextResponse.json(response);
    }

    log.info("GET", "AssemblyAI transcription complete", {
      jobId,
      wordCount: transcript.words.length,
      durationMs: transcript.durationMs,
      sentimentSegments: transcript.sentiment.length,
    });

    // ── Transcription done — run metrics + LLM feedback ─────────────────────
    log.info("GET", "Running feedback engine (metrics + LLM)…", { jobId });
    try {
      const result = await runFeedbackEngine({ jobId, goal: job.goal, transcript });

      log.info("GET", "Feedback engine complete — saving to DB", {
        jobId,
        overallScore: result.feedback.overallScore,
        wpm: result.metrics.text.wpm,
        fillerCount: result.metrics.text.fillerCount,
        processingTimeMs: result.processingTimeMs,
        totalElapsedMs: Date.now() - start,
      });

      await completeJob(jobId, result);
      const response: StatusResponse = { jobId, status: "completed", result };
      return NextResponse.json(response);
    } catch (err) {
      const message = err instanceof Error ? err.message : "Feedback generation failed";
      log.error("GET", "Feedback engine failed — marking job failed", { jobId, error: message });
      await failJob(jobId, message);
      const response: StatusResponse = { jobId, status: "failed", error: message };
      return NextResponse.json(response);
    }
  } catch (error) {
    log.error("GET", "Unhandled error in poll handler", { jobId, error });
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Internal server error" },
      { status: 500 }
    );
  }
}

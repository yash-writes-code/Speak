import { eq } from "drizzle-orm";
import { getDb } from "./index";
import { analysisJobs } from "./schema";
import { createLogger } from "@/lib/logger";
import type { AnalysisResult, UserGoal, AnalysisJob } from "@/lib/types/analysis";

const log = createLogger("job-store");

// ─── Map DB row → AnalysisJob ─────────────────────────────────────────────────

function rowToJob(row: typeof analysisJobs.$inferSelect): AnalysisJob {
  return {
    id: row.id,
    status: row.status,
    goal: row.goal,
    assemblyTranscriptId: row.assemblyTranscriptId,
    createdAt: row.createdAt.getTime(),
    updatedAt: row.updatedAt.getTime(),
    result: row.result ?? undefined,
    error: row.error ?? undefined,
  };
}

// ─── Create ───────────────────────────────────────────────────────────────────

export async function createJob(params: {
  goal: UserGoal;
  assemblyTranscriptId: string;
}): Promise<AnalysisJob> {
  log.info("createJob", "Inserting job into DB…", params);
  const db = getDb();
  const [row] = await db
    .insert(analysisJobs)
    .values({
      goal: params.goal,
      assemblyTranscriptId: params.assemblyTranscriptId,
      status: "processing",
    })
    .returning();
  log.info("createJob", "Job inserted", { jobId: row.id });
  return rowToJob(row);
}

// ─── Read ─────────────────────────────────────────────────────────────────────

export async function getJob(id: string): Promise<AnalysisJob | null> {
  log.info("getJob", "Querying DB…", { id });
  const db = getDb();
  const [row] = await db
    .select()
    .from(analysisJobs)
    .where(eq(analysisJobs.id, id))
    .limit(1);
  if (!row) {
    log.warn("getJob", "Job not found in DB", { id });
    return null;
  }
  log.info("getJob", "Job found", { id, status: row.status });
  return rowToJob(row);
}

// ─── Update ───────────────────────────────────────────────────────────────────

export async function completeJob(id: string, result: AnalysisResult): Promise<void> {
  log.info("completeJob", "Marking job completed in DB…", { id });
  const db = getDb();
  await db
    .update(analysisJobs)
    .set({ status: "completed", result, updatedAt: new Date() })
    .where(eq(analysisJobs.id, id));
  log.info("completeJob", "Job marked completed", { id });
}

export async function failJob(id: string, error: string): Promise<void> {
  log.error("failJob", "Marking job failed in DB…", { id, error });
  const db = getDb();
  await db
    .update(analysisJobs)
    .set({ status: "failed", error, updatedAt: new Date() })
    .where(eq(analysisJobs.id, id));
  log.error("failJob", "Job marked failed", { id });
}

import { pgTable, text, jsonb, timestamp, uuid } from "drizzle-orm/pg-core";
import type { AnalysisResult, UserGoal, JobStatus } from "@/lib/types/analysis";

export const analysisJobs = pgTable("analysis_jobs", {
  id: uuid("id").primaryKey().defaultRandom(),
  status: text("status").$type<JobStatus>().notNull().default("processing"),
  goal: text("goal").$type<UserGoal>().notNull(),
  assemblyTranscriptId: text("assembly_transcript_id").notNull(),
  result: jsonb("result").$type<AnalysisResult>(),
  error: text("error"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export type AnalysisJobRow = typeof analysisJobs.$inferSelect;
export type NewAnalysisJobRow = typeof analysisJobs.$inferInsert;

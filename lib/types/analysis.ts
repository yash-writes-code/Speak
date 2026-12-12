// ─── Goal Types ───────────────────────────────────────────────────────────────
export type UserGoal = "consultant" | "performer" | "content_creator";

// ─── Transcript Types ─────────────────────────────────────────────────────────

export interface WordToken {
  word: string;
  start: number; // ms
  end: number;   // ms
  confidence: number;
  isFiller: boolean;
}

export interface SentimentSegment {
  text: string;
  sentiment: "POSITIVE" | "NEGATIVE" | "NEUTRAL";
  confidence: number;
  start: number; // ms
  end: number;   // ms
}

export interface TranscriptResult {
  raw: string;
  words: WordToken[];
  sentiment: SentimentSegment[];
  durationMs: number;
  assemblyJobId: string;
}

// ─── Metrics Types ────────────────────────────────────────────────────────────

export interface FillerBreakdown {
  [filler: string]: number; // e.g. { um: 5, uh: 3, like: 4 }
}

export interface TextMetrics {
  wordCount: number;
  durationSeconds: number;
  wpm: number;
  fillerCount: number;
  fillerRate: number;         // fillers per word (0–1)
  fillers: FillerBreakdown;
  sentenceCount: number;
  avgWordsPerSentence: number;
  vocabularyDiversityScore: number; // unique words / total words
  longestStretchWithoutFiller: number; // in words
}

export interface PaceSegment {
  startMs: number;
  endMs: number;
  wpm: number;
  label: "fast" | "normal" | "slow";
}

export interface PauseSegment {
  startMs: number;
  endMs: number;
  durationMs: number;
}

export interface SentimentPoint {
  timeMs: number;
  value: number; // -1 to 1 derived from sentiment confidence
  label: "POSITIVE" | "NEGATIVE" | "NEUTRAL";
}

export interface AudioMetrics {
  avgPaceWpm: number;
  paceTimeline: PaceSegment[];
  pauseCount: number;
  avgPauseDurationMs: number;
  longestPauseDurationMs: number;
  pauseSegments: PauseSegment[];
  sentimentArc: SentimentPoint[];
  rhythmScore: number;         // 0–100, derived from pace consistency
  toneVarietyScore: number;    // 0–100, derived from sentiment arc variance
}

// ─── Feedback Types ───────────────────────────────────────────────────────────

export type Severity = "low" | "medium" | "high";

export interface ImprovementItem {
  area: string;
  severity: Severity;
  observation: string;
  actionable: string;
}

export interface DimensionScores {
  clarity: number;      // 0–100
  confidence: number;
  pacing: number;
  toneVariety: number;
  fillerControl: number;
}

export interface FeedbackResult {
  goal: UserGoal;
  overallScore: number;         // 0–100
  summary: string;
  strengths: string[];
  improvements: ImprovementItem[];
  tonalityFeedback: {
    paceObservation: string;
    rhythmObservation: string;
    sentimentObservation: string;
    actionable: string;
  };
  goalSpecificFeedback: string;
  scores: DimensionScores;
}

// ─── Full Analysis Result ─────────────────────────────────────────────────────

export interface AnalysisResult {
  jobId: string;
  goal: UserGoal;
  transcript: TranscriptResult;
  metrics: {
    text: TextMetrics;
    audio: AudioMetrics;
  };
  feedback: FeedbackResult;
  processingTimeMs: number;
}

// ─── Job Store Types ──────────────────────────────────────────────────────────

export type JobStatus = "processing" | "completed" | "failed";

export interface AnalysisJob {
  id: string;
  status: JobStatus;
  goal: UserGoal;
  assemblyTranscriptId: string;
  createdAt: number;
  updatedAt: number;
  result?: AnalysisResult;
  error?: string;
}

// ─── API Response Types ───────────────────────────────────────────────────────

export interface SubmitResponse {
  jobId: string;
  status: "processing";
  message: string;
}

export interface StatusResponse {
  jobId: string;
  status: JobStatus;
  result?: AnalysisResult;
  error?: string;
}

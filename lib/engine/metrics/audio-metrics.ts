import type {
  TranscriptResult,
  AudioMetrics,
  PaceSegment,
  PauseSegment,
  SentimentPoint,
} from "@/lib/types/analysis";

// ─── Constants ────────────────────────────────────────────────────────────────

const PAUSE_THRESHOLD_MS = 300;      // silence > 300ms counts as a pause
const SEGMENT_WINDOW_MS = 10_000;    // compute pace per 10-second window

// ─── Pace per segment ─────────────────────────────────────────────────────────

function computePaceTimeline(
  transcript: TranscriptResult,
  windowMs = SEGMENT_WINDOW_MS
): PaceSegment[] {
  const words = transcript.words;
  const totalMs = transcript.durationMs;
  if (words.length === 0 || totalMs === 0) return [];

  const segments: PaceSegment[] = [];
  let windowStart = 0;

  while (windowStart < totalMs) {
    const windowEnd = Math.min(windowStart + windowMs, totalMs);
    const windowWords = words.filter(
      (w) => w.start >= windowStart && w.end <= windowEnd && !w.isFiller
    );
    const windowDurationSec = (windowEnd - windowStart) / 1000;
    const wpm =
      windowDurationSec > 0
        ? Math.round((windowWords.length / windowDurationSec) * 60)
        : 0;

    segments.push({
      startMs: windowStart,
      endMs: windowEnd,
      wpm,
      label: wpm > 180 ? "fast" : wpm < 110 ? "slow" : "normal",
    });

    windowStart += windowMs;
  }

  return segments;
}

// ─── Pause detection ──────────────────────────────────────────────────────────

function detectPauses(transcript: TranscriptResult): PauseSegment[] {
  const words = transcript.words;
  const pauses: PauseSegment[] = [];

  for (let i = 1; i < words.length; i++) {
    const gap = words[i].start - words[i - 1].end;
    if (gap >= PAUSE_THRESHOLD_MS) {
      pauses.push({
        startMs: words[i - 1].end,
        endMs: words[i].start,
        durationMs: gap,
      });
    }
  }

  return pauses;
}

// ─── Sentiment arc ────────────────────────────────────────────────────────────

function buildSentimentArc(transcript: TranscriptResult): SentimentPoint[] {
  return transcript.sentiment.map((s) => {
    const value =
      s.sentiment === "POSITIVE"
        ? s.confidence
        : s.sentiment === "NEGATIVE"
        ? -s.confidence
        : 0;
    return {
      timeMs: Math.round((s.start + s.end) / 2),
      value: Math.round(value * 100) / 100,
      label: s.sentiment,
    };
  });
}

// ─── Rhythm score (0–100) ─────────────────────────────────────────────────────
// High rhythm = consistent pace across windows (low std dev of WPM)

function computeRhythmScore(paceSegments: PaceSegment[]): number {
  if (paceSegments.length === 0) return 50;
  const wpms = paceSegments.map((s) => s.wpm);
  const mean = wpms.reduce((a, b) => a + b, 0) / wpms.length;
  const variance = wpms.reduce((a, b) => a + Math.pow(b - mean, 2), 0) / wpms.length;
  const stdDev = Math.sqrt(variance);
  // Map stdDev → score: stdDev of 0 = 100, stdDev of 80+ = 20
  return Math.max(20, Math.round(100 - (stdDev / 80) * 80));
}

// ─── Tone variety score (0–100) ───────────────────────────────────────────────
// High = varied emotional arc; flat neutral throughout = low

function computeToneVarietyScore(arc: SentimentPoint[]): number {
  if (arc.length === 0) return 50;
  const values = arc.map((p) => p.value);
  const mean = values.reduce((a, b) => a + b, 0) / values.length;
  const variance = values.reduce((a, b) => a + Math.pow(b - mean, 2), 0) / values.length;
  const stdDev = Math.sqrt(variance);
  // Map stdDev → score: more variation = higher score
  return Math.min(100, Math.round(20 + stdDev * 160));
}

// ─── Main export ──────────────────────────────────────────────────────────────

export function computeAudioMetrics(transcript: TranscriptResult): AudioMetrics {
  const paceTimeline = computePaceTimeline(transcript);
  const pauseSegments = detectPauses(transcript);
  const sentimentArc = buildSentimentArc(transcript);
  const rhythmScore = computeRhythmScore(paceTimeline);
  const toneVarietyScore = computeToneVarietyScore(sentimentArc);

  const avgPaceWpm =
    paceTimeline.length > 0
      ? Math.round(
          paceTimeline.reduce((a, s) => a + s.wpm, 0) / paceTimeline.length
        )
      : 0;

  const avgPauseDurationMs =
    pauseSegments.length > 0
      ? Math.round(
          pauseSegments.reduce((a, p) => a + p.durationMs, 0) / pauseSegments.length
        )
      : 0;

  const longestPauseDurationMs =
    pauseSegments.length > 0
      ? Math.max(...pauseSegments.map((p) => p.durationMs))
      : 0;

  return {
    avgPaceWpm,
    paceTimeline,
    pauseCount: pauseSegments.length,
    avgPauseDurationMs,
    longestPauseDurationMs,
    pauseSegments,
    sentimentArc,
    rhythmScore,
    toneVarietyScore,
  };
}

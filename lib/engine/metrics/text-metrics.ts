import type { TranscriptResult, TextMetrics, FillerBreakdown } from "@/lib/types/analysis";

// Rough sentence boundary detection from raw transcript
function countSentences(text: string): number {
  const matches = text.match(/[^.!?]+[.!?]+/g);
  return matches ? matches.length : 1;
}

// Unique words / total words — measures vocabulary breadth
function vocabularyDiversity(words: string[]): number {
  if (words.length === 0) return 0;
  const unique = new Set(words.map((w) => w.toLowerCase().replace(/[^a-z]/g, "")));
  return Math.round((unique.size / words.length) * 100) / 100;
}

export function computeTextMetrics(transcript: TranscriptResult): TextMetrics {
  const words = transcript.words;
  const durationSeconds = transcript.durationMs / 1000;

  // Filler breakdown
  const fillers: FillerBreakdown = {};
  let fillerCount = 0;

  for (const token of words) {
    if (token.isFiller) {
      const key = token.word.toLowerCase().trim();
      fillers[key] = (fillers[key] ?? 0) + 1;
      fillerCount++;
    }
  }

  // Longest clean stretch (words without a filler in between)
  let longestStretch = 0;
  let currentStretch = 0;
  for (const token of words) {
    if (token.isFiller) {
      longestStretch = Math.max(longestStretch, currentStretch);
      currentStretch = 0;
    } else {
      currentStretch++;
    }
  }
  longestStretch = Math.max(longestStretch, currentStretch);

  const wordCount = words.length;
  const wpm = durationSeconds > 0 ? Math.round((wordCount / durationSeconds) * 60) : 0;
  const sentenceCount = countSentences(transcript.raw);
  const rawWordStrings = words.map((w) => w.word);

  return {
    wordCount,
    durationSeconds: Math.round(durationSeconds),
    wpm,
    fillerCount,
    fillerRate: wordCount > 0 ? Math.round((fillerCount / wordCount) * 1000) / 1000 : 0,
    fillers,
    sentenceCount,
    avgWordsPerSentence: sentenceCount > 0 ? Math.round((wordCount / sentenceCount) * 10) / 10 : 0,
    vocabularyDiversityScore: vocabularyDiversity(rawWordStrings),
    longestStretchWithoutFiller: longestStretch,
  };
}

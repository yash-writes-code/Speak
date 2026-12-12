import type { UserGoal, TextMetrics, AudioMetrics } from "@/lib/types/analysis";

const GOAL_CONTEXT: Record<UserGoal, string> = {
  consultant: `The speaker is a business consultant. They need to project authority, 
clarity and credibility. Key expectations: precise language, confident pacing (130–160 WPM), 
minimal fillers, structured arguments with clear transitions, and a tone that is measured 
and assured — not monotone, but controlled.`,

  performer: `The speaker is a performer (actor, public speaker, storyteller). 
They need dynamic energy, emotional range, rhythm, and audience engagement. 
Key expectations: varied pace, strong tonal variation, deliberate dramatic pauses, 
expressive sentiment arc, and minimal dead zones.`,

  content_creator: `The speaker is a content creator (podcaster, YouTuber, educator). 
They need to be relatable, conversational, and engaging throughout. 
Key expectations: natural pacing (140–170 WPM), controlled casual language 
(some fillers are OK if not excessive), clear structure, 
and emotional warmth without over-performance.`,
};

export function buildFeedbackPrompt(params: {
  goal: UserGoal;
  textMetrics: TextMetrics;
  audioMetrics: AudioMetrics;
  rawTranscript: string;
}): { system: string; user: string } {
  const { goal, textMetrics, audioMetrics, rawTranscript } = params;

  const system = `You are an expert speech coach embedded in the Speak app. 
Your job is to analyze a speaker's performance and return structured, actionable feedback.

GOAL CONTEXT:
${GOAL_CONTEXT[goal]}

RULES:
- Be specific — reference actual numbers from the metrics.
- Be direct but encouraging.
- Actionables must be concrete and immediately applicable (1 sentence max each).
- Do NOT be generic. Every observation must be grounded in the data provided.
- Return ONLY valid JSON matching the schema provided. No markdown, no prose outside the JSON.`;

  const user = `Analyze this speech and return feedback as JSON.

--- TRANSCRIPT (raw, with fillers preserved) ---
${rawTranscript}

--- TEXT METRICS ---
Duration: ${textMetrics.durationSeconds}s
Word count: ${textMetrics.wordCount}
WPM: ${textMetrics.wpm}
Filler count: ${textMetrics.fillerCount} (${(textMetrics.fillerRate * 100).toFixed(1)}% of words)
Filler breakdown: ${JSON.stringify(textMetrics.fillers)}
Sentences: ${textMetrics.sentenceCount}
Avg words/sentence: ${textMetrics.avgWordsPerSentence}
Vocabulary diversity: ${textMetrics.vocabularyDiversityScore} (0–1 scale)
Longest filler-free stretch: ${textMetrics.longestStretchWithoutFiller} words

--- AUDIO / TONE METRICS ---
Avg pace: ${audioMetrics.avgPaceWpm} WPM
Rhythm score: ${audioMetrics.rhythmScore}/100 (consistency of pace across segments)
Tone variety score: ${audioMetrics.toneVarietyScore}/100 (sentiment arc variation)
Pause count: ${audioMetrics.pauseCount}
Avg pause duration: ${audioMetrics.avgPauseDurationMs}ms
Longest pause: ${audioMetrics.longestPauseDurationMs}ms
Pace segments: ${JSON.stringify(audioMetrics.paceTimeline.map((s) => ({ wpm: s.wpm, label: s.label })))}
Sentiment arc: ${JSON.stringify(audioMetrics.sentimentArc.map((p) => ({ value: p.value, label: p.label })))}

--- REQUIRED JSON SCHEMA ---
{
  "overallScore": <number 0–100>,
  "summary": <2–3 sentence summary of performance>,
  "strengths": [<string>, ...],  // 2–3 specific strengths
  "improvements": [
    {
      "area": <string>,           // e.g. "Filler Words", "Pacing", "Sentence Structure"
      "severity": <"low"|"medium"|"high">,
      "observation": <1 specific observation with numbers>,
      "actionable": <1 concrete action they can take>
    },
    ...  // 2–4 items
  ],
  "tonalityFeedback": {
    "paceObservation": <string>,
    "rhythmObservation": <string>,
    "sentimentObservation": <string>,
    "actionable": <string>
  },
  "goalSpecificFeedback": <2–3 sentences specifically for a ${goal}>,
  "scores": {
    "clarity": <number 0–100>,
    "confidence": <number 0–100>,
    "pacing": <number 0–100>,
    "toneVariety": <number 0–100>,
    "fillerControl": <number 0–100>
  }
}`;

  return { system, user };
}

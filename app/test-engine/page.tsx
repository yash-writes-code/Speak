"use client";

import { useState, useRef, useCallback, useEffect } from "react";
import { encodeWavFile } from "@/lib/audio/wav-encoder";
import type { StatusResponse, UserGoal, AnalysisResult } from "@/lib/types/analysis";

type PageState = "idle" | "uploading" | "polling" | "done" | "error";

const GOAL_LABELS: Record<UserGoal, string> = {
  consultant: "🤝 Consultant",
  performer: "🎭 Performer",
  content_creator: "🎙️ Content Creator",
};

function formatDuration(seconds: number): string {
  const m = Math.floor(seconds / 60).toString().padStart(2, "0");
  const s = (seconds % 60).toString().padStart(2, "0");
  return `${m}:${s}`;
}

export default function TestEnginePage() {
  const [state, setState] = useState<PageState>("idle");
  const [goal, setGoal] = useState<UserGoal>("consultant");
  const [statusMsg, setStatusMsg] = useState("");
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pollCount, setPollCount] = useState(0);

  // Audio source: either recorded WAV or uploaded file
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [isRecording, setIsRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);

  const fileRef = useRef<HTMLInputElement>(null);
  const pollTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const recordTimer = useRef<ReturnType<typeof setInterval> | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const pcmChunksRef = useRef<Float32Array[]>([]);

  const cleanupRecorder = useCallback(() => {
    if (recordTimer.current) {
      clearInterval(recordTimer.current);
      recordTimer.current = null;
    }
    processorRef.current?.disconnect();
    processorRef.current = null;
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    if (audioCtxRef.current && audioCtxRef.current.state !== "closed") {
      audioCtxRef.current.close().catch(() => {});
    }
    audioCtxRef.current = null;
  }, []);

  useEffect(() => {
    return () => {
      cleanupRecorder();
      if (pollTimer.current) clearTimeout(pollTimer.current);
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [cleanupRecorder, previewUrl]);

  const setAudioFile = (file: File | null) => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setSelectedFile(file);
    setPreviewUrl(file ? URL.createObjectURL(file) : null);
  };

  const startRecording = async () => {
    try {
      setError(null);
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const audioCtx = new AudioContext();
      const source = audioCtx.createMediaStreamSource(stream);
      const processor = audioCtx.createScriptProcessor(4096, 1, 1);

      pcmChunksRef.current = [];
      processor.onaudioprocess = (e) => {
        const input = e.inputBuffer.getChannelData(0);
        pcmChunksRef.current.push(new Float32Array(input));
      };

      source.connect(processor);
      processor.connect(audioCtx.destination);

      streamRef.current = stream;
      audioCtxRef.current = audioCtx;
      processorRef.current = processor;

      setRecordSeconds(0);
      setIsRecording(true);
      if (fileRef.current) fileRef.current.value = "";
      setAudioFile(null);

      recordTimer.current = setInterval(() => {
        setRecordSeconds((s) => s + 1);
      }, 1000);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Microphone access denied");
    }
  };

  const stopRecording = () => {
    const sampleRate = audioCtxRef.current?.sampleRate ?? 44100;
    const chunks = pcmChunksRef.current;
    cleanupRecorder();
    setIsRecording(false);

    if (chunks.length > 0) {
      const wavFile = encodeWavFile(chunks, sampleRate, `recording-${Date.now()}.wav`);
      setAudioFile(wavFile);
    }
  };

  const poll = useCallback(async (jobId: string, attempt: number) => {
    try {
      const res = await fetch(`/api/engine/status/${jobId}`);
      const data: StatusResponse = await res.json();
      setPollCount(attempt);

      if (data.status === "completed" && data.result) {
        setState("done");
        setResult(data.result);
        setStatusMsg("");
        return;
      }

      if (data.status === "failed") {
        setState("error");
        setError(data.error ?? "Analysis failed");
        return;
      }

      // Still processing — poll again in 3s
      setStatusMsg(`Analysing… (${attempt * 3}s elapsed)`);
      pollTimer.current = setTimeout(() => poll(jobId, attempt + 1), 3000);
    } catch {
      setState("error");
      setError("Network error while polling");
    }
  }, []);

  const handleSubmit = async () => {
    const file = selectedFile ?? fileRef.current?.files?.[0];
    if (!file) return;

    setState("uploading");
    setStatusMsg("Uploading audio…");
    setResult(null);
    setError(null);
    setPollCount(0);

    try {
      const formData = new FormData();
      formData.append("audio", file);
      formData.append("goal", goal);

      const res = await fetch("/api/engine/analyze", { method: "POST", body: formData });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error ?? "Upload failed");
      }

      const { jobId } = await res.json();
      setState("polling");
      setStatusMsg("Transcribing…");
      poll(jobId, 1);
    } catch (err) {
      setState("error");
      setError(err instanceof Error ? err.message : "Unknown error");
    }
  };

  const reset = () => {
    if (pollTimer.current) clearTimeout(pollTimer.current);
    cleanupRecorder();
    setIsRecording(false);
    setRecordSeconds(0);
    setState("idle");
    setResult(null);
    setError(null);
    setStatusMsg("");
    setAudioFile(null);
    if (fileRef.current) fileRef.current.value = "";
  };

  return (
    <main className="min-h-screen bg-gray-950 text-gray-100 p-6 font-mono">
      <div className="max-w-3xl mx-auto space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-white">🎤 Speak Engine — Test UI</h1>
          <p className="text-gray-400 text-sm mt-1">Record directly in WAV or upload a 1–2 min audio clip.</p>
        </div>

        {/* Controls */}
        <div className="bg-gray-900 border border-gray-800 rounded-xl p-5 space-y-4">
          <div>
            <label className="block text-xs text-gray-400 mb-1">Goal</label>
            <div className="flex gap-2 flex-wrap">
              {(Object.keys(GOAL_LABELS) as UserGoal[]).map((g) => (
                <button
                  key={g}
                  onClick={() => setGoal(g)}
                  className={`px-3 py-1.5 rounded-lg text-sm transition-colors ${
                    goal === g
                      ? "bg-indigo-600 text-white"
                      : "bg-gray-800 text-gray-300 hover:bg-gray-700"
                  }`}
                >
                  {GOAL_LABELS[g]}
                </button>
              ))}
            </div>
          </div>

          {/* Direct WAV Recorder */}
          <div>
            <label className="block text-xs text-gray-400 mb-1">Record Microphone (WAV)</label>
            <div className="flex items-center gap-3 flex-wrap">
              {!isRecording ? (
                <button
                  onClick={startRecording}
                  disabled={state === "uploading" || state === "polling"}
                  className="px-3.5 py-2 bg-rose-600 hover:bg-rose-500 disabled:opacity-40 rounded-lg text-sm font-semibold transition-colors"
                >
                  ● Start Recording
                </button>
              ) : (
                <button
                  onClick={stopRecording}
                  className="px-3.5 py-2 bg-amber-600 hover:bg-amber-500 rounded-lg text-sm font-semibold transition-colors animate-pulse"
                >
                  ■ Stop ({formatDuration(recordSeconds)})
                </button>
              )}
              {selectedFile && !isRecording && (
                <span className="text-xs text-green-400">
                  Ready: {selectedFile.name} ({Math.round(selectedFile.size / 1024)} KB)
                </span>
              )}
            </div>
            {previewUrl && !isRecording && (
              <audio src={previewUrl} controls className="mt-3 w-full h-9" />
            )}
          </div>

          {/* Or Upload File */}
          <div>
            <label className="block text-xs text-gray-400 mb-1">Or Upload Audio File</label>
            <input
              ref={fileRef}
              type="file"
              accept="audio/*,video/webm,video/mp4"
              onChange={(e) => {
                const file = e.target.files?.[0] ?? null;
                setAudioFile(file);
              }}
              className="text-sm text-gray-300 file:mr-3 file:px-3 file:py-1 file:rounded-lg file:border-0 file:bg-indigo-700 file:text-white file:cursor-pointer"
            />
          </div>

          <div className="flex gap-3">
            <button
              onClick={handleSubmit}
              disabled={!selectedFile || isRecording || state === "uploading" || state === "polling"}
              className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 disabled:cursor-not-allowed rounded-lg text-sm font-semibold transition-colors"
            >
              {state === "uploading" ? "Uploading…" : state === "polling" ? "Analysing…" : "▶ Run Analysis"}
            </button>
            {(state !== "idle" || selectedFile) && (
              <button onClick={reset} className="px-4 py-2 bg-gray-800 hover:bg-gray-700 rounded-lg text-sm transition-colors">
                Reset
              </button>
            )}
          </div>

          {statusMsg && (
            <p className="text-indigo-400 text-sm animate-pulse">{statusMsg} (polls: {pollCount})</p>
          )}
          {error && <p className="text-red-400 text-sm">❌ {error}</p>}
        </div>

        {/* Results */}
        {result && (
          <div className="space-y-4">
            {/* Scores */}
            <Section title="Overall Score">
              <ScoreBadge label="Overall" value={result.feedback.overallScore} large />
              <div className="flex flex-wrap gap-3 mt-3">
                {Object.entries(result.feedback.scores).map(([k, v]) => (
                  <ScoreBadge key={k} label={k} value={v as number} />
                ))}
              </div>
            </Section>

            {/* Summary */}
            <Section title="Summary">
              <p className="text-gray-200 text-sm">{result.feedback.summary}</p>
              <div className="mt-3 space-y-1">
                {result.feedback.strengths.map((s, i) => (
                  <p key={i} className="text-green-400 text-sm">✓ {s}</p>
                ))}
              </div>
            </Section>

            {/* Text Metrics */}
            <Section title="Text Metrics">
              <MetricGrid metrics={{
                "WPM": result.metrics.text.wpm,
                "Duration": `${result.metrics.text.durationSeconds}s`,
                "Words": result.metrics.text.wordCount,
                "Sentences": result.metrics.text.sentenceCount,
                "Fillers": result.metrics.text.fillerCount,
                "Filler Rate": `${(result.metrics.text.fillerRate * 100).toFixed(1)}%`,
                "Vocab Diversity": result.metrics.text.vocabularyDiversityScore,
                "Avg Words/Sentence": result.metrics.text.avgWordsPerSentence,
              }} />
              {Object.keys(result.metrics.text.fillers).length > 0 && (
                <div className="mt-3">
                  <p className="text-xs text-gray-400 mb-1">Filler breakdown</p>
                  <div className="flex flex-wrap gap-2">
                    {Object.entries(result.metrics.text.fillers).map(([w, c]) => (
                      <span key={w} className="bg-orange-900/40 text-orange-300 text-xs px-2 py-0.5 rounded">
                        "{w}" ×{c}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </Section>

            {/* Audio Metrics */}
            <Section title="Audio / Tone Metrics">
              <MetricGrid metrics={{
                "Avg Pace": `${result.metrics.audio.avgPaceWpm} WPM`,
                "Rhythm Score": `${result.metrics.audio.rhythmScore}/100`,
                "Tone Variety": `${result.metrics.audio.toneVarietyScore}/100`,
                "Pauses": result.metrics.audio.pauseCount,
                "Avg Pause": `${result.metrics.audio.avgPauseDurationMs}ms`,
                "Longest Pause": `${result.metrics.audio.longestPauseDurationMs}ms`,
              }} />
            </Section>

            {/* Improvements */}
            <Section title="Improvements">
              <div className="space-y-3">
                {result.feedback.improvements.map((imp, i) => (
                  <div key={i} className="bg-gray-900 rounded-lg p-3 border border-gray-800">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="text-xs font-semibold text-white">{imp.area}</span>
                      <SeverityBadge severity={imp.severity} />
                    </div>
                    <p className="text-gray-300 text-sm">{imp.observation}</p>
                    <p className="text-indigo-400 text-sm mt-1">→ {imp.actionable}</p>
                  </div>
                ))}
              </div>
            </Section>

            {/* Tonality */}
            <Section title="Tonality Feedback">
              <div className="space-y-2 text-sm">
                <p><span className="text-gray-400">Pace: </span><span className="text-gray-200">{result.feedback.tonalityFeedback.paceObservation}</span></p>
                <p><span className="text-gray-400">Rhythm: </span><span className="text-gray-200">{result.feedback.tonalityFeedback.rhythmObservation}</span></p>
                <p><span className="text-gray-400">Sentiment: </span><span className="text-gray-200">{result.feedback.tonalityFeedback.sentimentObservation}</span></p>
                <p className="text-indigo-400">→ {result.feedback.tonalityFeedback.actionable}</p>
              </div>
            </Section>

            {/* Goal feedback */}
            <Section title={`Goal Feedback (${GOAL_LABELS[result.feedback.goal]})`}>
              <p className="text-gray-200 text-sm">{result.feedback.goalSpecificFeedback}</p>
            </Section>

            {/* Raw JSON toggle */}
            <details className="bg-gray-900 border border-gray-800 rounded-xl">
              <summary className="cursor-pointer p-4 text-sm text-gray-400 hover:text-gray-200">
                Raw JSON response ({result.processingTimeMs}ms)
              </summary>
              <pre className="p-4 text-xs text-green-400 overflow-auto max-h-96">
                {JSON.stringify(result, null, 2)}
              </pre>
            </details>
          </div>
        )}
      </div>
    </main>
  );
}

// ─── Sub-components ───────────────────────────────────────────────────────────

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="bg-gray-900 border border-gray-800 rounded-xl p-5">
      <h2 className="text-xs font-semibold text-gray-400 uppercase tracking-widest mb-3">{title}</h2>
      {children}
    </div>
  );
}

function ScoreBadge({ label, value, large }: { label: string; value: number; large?: boolean }) {
  const color = value >= 75 ? "text-green-400" : value >= 50 ? "text-yellow-400" : "text-red-400";
  return (
    <div className={`flex flex-col items-center bg-gray-800 rounded-lg p-2 ${large ? "px-5 py-3" : ""}`}>
      <span className={`${large ? "text-3xl" : "text-lg"} font-bold ${color}`}>{value}</span>
      <span className="text-xs text-gray-400 capitalize">{label.replace(/([A-Z])/g, " $1").trim()}</span>
    </div>
  );
}

function MetricGrid({ metrics }: { metrics: Record<string, string | number> }) {
  return (
    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
      {Object.entries(metrics).map(([k, v]) => (
        <div key={k} className="bg-gray-800 rounded-lg p-2 text-center">
          <div className="text-sm font-semibold text-white">{v}</div>
          <div className="text-xs text-gray-400">{k}</div>
        </div>
      ))}
    </div>
  );
}

function SeverityBadge({ severity }: { severity: string }) {
  const styles: Record<string, string> = {
    high: "bg-red-900/50 text-red-400",
    medium: "bg-yellow-900/50 text-yellow-400",
    low: "bg-gray-700 text-gray-400",
  };
  return (
    <span className={`text-xs px-2 py-0.5 rounded ${styles[severity] ?? styles.low}`}>
      {severity}
    </span>
  );
}

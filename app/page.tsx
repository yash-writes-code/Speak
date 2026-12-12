export default function Home() {
  return (
    <div className="relative flex h-dvh w-full flex-col justify-between overflow-hidden bg-white px-6 py-8 font-sans text-slate-900 sm:px-12 sm:py-10">
      {/* Subtle ambient teal glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-32 left-1/2 h-[420px] w-[680px] -translate-x-1/2 rounded-full bg-teal-100/60 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-32 right-1/4 h-[300px] w-[480px] rounded-full bg-teal-50/80 blur-3xl"
      />

      {/* Top Brand Bar */}
      <header className="relative z-10 mx-auto flex w-full max-w-5xl items-center justify-between">
        <div className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-600 text-white shadow-sm shadow-teal-600/20">
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z" />
              <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
              <line x1="12" x2="12" y1="19" y2="22" />
            </svg>
          </span>
          <span className="text-sm font-semibold tracking-tight text-slate-900">
            Speak Up
          </span>
        </div>


      </header>

      {/* Center Hero */}
      <main className="relative z-10 mx-auto flex max-w-3xl flex-col items-center text-center">
        {/* Decorative soundwave */}
        <div
          aria-hidden="true"
          className="mb-6 flex h-10 items-center gap-1.5"
        >
          {[18, 32, 24, 40, 28, 36, 20, 30, 16].map((height, i) => (
            <span
              key={i}
              style={{ height: `${height}px` }}
              className="w-1.5 rounded-full bg-teal-500/80"
            />
          ))}
        </div>

        <h1 className="text-5xl font-bold tracking-tight text-slate-900 sm:text-7xl">
          Speak <span className="text-teal-600">Up</span>
        </h1>

        <p className="mt-5 max-w-xl text-base leading-relaxed text-slate-600 sm:text-xl">
          AI can do the technical stuff, communication skills are becoming more
          important now.
        </p>

        <div className="mt-8 flex flex-wrap items-center justify-center gap-2.5">
          {["Pacing & Rhythm", "Filler Control", "Tonality & Clarity"].map(
            (item) => (
              <span
                key={item}
                className="rounded-full border border-teal-100 bg-white/90 px-3.5 py-1.5 text-xs font-medium text-teal-800 shadow-xs sm:text-sm"
              >
                {item}
              </span>
            )
          )}
        </div>
      </main>

      {/* Bottom Coming Soon (Tertiary Amber Accent) */}
      <footer className="relative z-10 mx-auto flex w-full max-w-5xl flex-col items-center justify-center gap-2">
        <div className="inline-flex items-center gap-2.5 rounded-full border border-amber-200 bg-amber-50 px-5 py-2 shadow-xs">
          {/* <span className="relative flex h-2.5 w-2.5">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-amber-400 opacity-75" />
            <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-amber-500" />
          </span> */}
          <span className="text-xs font-semibold uppercase tracking-widest text-amber-800 sm:text-sm">
            Coming Soon
          </span>
        </div>
      </footer>
    </div>
  );
}

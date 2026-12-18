/**
 * Soft floating healthcare objects used to give the hero a gentle 3D depth.
 * Purely decorative — hidden from assistive tech and reduced to a static
 * composition on small screens so nothing overlaps content.
 */
export function FloatingMedicalObjects() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
      {/* Atmospheric pastel orbs */}
      <div className="absolute -left-24 -top-24 h-72 w-72 rounded-full bg-white/50 blur-3xl" />
      <div className="absolute right-0 top-10 h-80 w-80 rounded-full bg-meda-blush/60 blur-3xl" />
      <div className="absolute bottom-0 left-1/3 h-72 w-72 rounded-full bg-meda-powder/60 blur-3xl" />

      {/* Medical cross card */}
      <div className="absolute left-[4%] top-[18%] hidden animate-float-slow sm:block">
        <div className="flex h-16 w-16 items-center justify-center rounded-3xl border border-white/70 bg-white/80 shadow-float backdrop-blur">
          <svg viewBox="0 0 24 24" className="h-7 w-7 text-meda-green-deep" fill="none">
            <path d="M12 4v16M4 12h16" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
          </svg>
        </div>
      </div>

      {/* Healthcare shield */}
      <div className="absolute right-[6%] top-[12%] animate-float">
        <div className="flex h-14 w-14 items-center justify-center rounded-3xl border border-white/70 bg-meda-lavender/80 shadow-float backdrop-blur">
          <svg viewBox="0 0 24 24" className="h-6 w-6 text-[#5b57a6]" fill="none">
            <path
              d="M12 3l7 3v6c0 4.2-2.9 7.6-7 9-4.1-1.4-7-4.8-7-9V6l7-3Z"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinejoin="round"
            />
            <path d="M9 12l2 2 4-4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </div>
      </div>

      {/* Location indicator */}
      <div className="absolute bottom-[16%] left-[7%] hidden animate-drift lg:block">
        <div className="flex items-center gap-2 rounded-full border border-white/70 bg-white/85 px-4 py-2 shadow-float backdrop-blur">
          <span className="relative flex h-2.5 w-2.5">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-meda-primary opacity-60" />
            <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-meda-primary" />
          </span>
          <span className="text-xs font-semibold text-meda-ink">Location shared</span>
        </div>
      </div>

      {/* Floating medical record card */}
      <div className="absolute bottom-[12%] right-[5%] hidden animate-float-slow lg:block">
        <div className="w-44 rounded-3xl border border-white/70 bg-white/85 p-4 shadow-float backdrop-blur">
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-2xl bg-meda-green-soft text-meda-green-deep">
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none">
                <path d="M7 3h10a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z" stroke="currentColor" strokeWidth="1.8" />
                <path d="M9 8h6M9 12h6M9 16h3" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
              </svg>
            </span>
            <span className="text-[11px] font-semibold uppercase tracking-wide text-meda-ink-muted">
              Health record
            </span>
          </div>
          <div className="mt-3 space-y-1.5">
            <span className="block h-1.5 w-full rounded-full bg-meda-ink/10" />
            <span className="block h-1.5 w-4/5 rounded-full bg-meda-ink/10" />
            <span className="block h-1.5 w-2/3 rounded-full bg-meda-ink/10" />
          </div>
        </div>
      </div>
    </div>
  );
}

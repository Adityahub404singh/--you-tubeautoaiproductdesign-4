"use client"

const SLIDES_TOP = [
  { src: "/assets/landing/slides/cinematic.webp", alt: "Cinematic video preview" },
  { src: "/assets/landing/slides/movie-recap.webp", alt: "Movie recap video preview" },
  { src: "/assets/landing/slides/motivation.webp", alt: "Motivation reel preview" },
  { src: "/assets/landing/slides/gaming.webp", alt: "Gaming shorts preview" },
]

const SLIDES_BOTTOM = [
  { src: "/assets/landing/slides/finance.webp", alt: "Finance and business video preview" },
  { src: "/assets/landing/slides/3d-animated.webp", alt: "3D animated video preview" },
  { src: "/assets/landing/slides/history.webp", alt: "History and documentary video preview" },
  { src: "/assets/landing/slides/cinematic.webp", alt: "Auto-scheduled video preview" },
]

export function AutoSlideShowcase() {
  return (
    <section aria-label="Auto-sliding video categories showcase" className="relative z-10 w-full overflow-hidden py-10">
      <div className="la-slide-mask flex w-full overflow-hidden">
        <div className="la-slide-track-left flex w-max gap-4 px-2">
          {[...SLIDES_TOP, ...SLIDES_TOP].map((item, i) => (
            <div
              key={`top-${i}`}
              className="group w-[290px] shrink-0 overflow-hidden rounded-2xl border border-white/10 bg-black/50 shadow-xl transition-transform duration-300 hover:scale-[1.04] sm:w-[340px]"
            >
              <img src={item.src} alt={item.alt} className="aspect-video block w-full object-cover" />
            </div>
          ))}
        </div>
      </div>

      <div className="la-slide-mask mt-4 flex w-full overflow-hidden">
        <div className="la-slide-track-right flex w-max gap-4 px-2">
          {[...SLIDES_BOTTOM, ...SLIDES_BOTTOM].map((item, i) => (
            <div
              key={`bot-${i}`}
              className="group w-[290px] shrink-0 overflow-hidden rounded-2xl border border-white/10 bg-black/50 shadow-xl transition-transform duration-300 hover:scale-[1.04] sm:w-[340px]"
            >
              <img src={item.src} alt={item.alt} className="aspect-video block w-full object-cover" />
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}

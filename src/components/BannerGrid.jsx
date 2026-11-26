import React from 'react'
import { motion } from 'framer-motion'

// 4 Top Promotional Banners matching the exact reference screenshot
const PROMO_BANNERS = [
  {
    id: 'banner-01',
    title: 'Commercial Fleet SLCV',
    imageUrl: 'https://images.unsplash.com/photo-1601584115197-04ecc0da31d7?auto=format&fit=crop&w=800&q=80',
    alt: 'Tata Motors Commercial Truck - Fleet Showcase 1',
  },
  {
    id: 'banner-02',
    title: 'Long-Haul Highway Logistics',
    imageUrl: 'https://images.unsplash.com/photo-1601584115197-04ecc0da31d7?auto=format&fit=crop&w=800&q=80',
    alt: 'Tata Motors Commercial Truck - Fleet Showcase 2',
  },
  {
    id: 'banner-03',
    title: 'Heavy Commercial MHCV',
    imageUrl: 'https://images.unsplash.com/photo-1601584115197-04ecc0da31d7?auto=format&fit=crop&w=800&q=80',
    alt: 'Tata Motors Commercial Truck - Fleet Showcase 3',
  },
  {
    id: 'banner-04',
    title: 'Tata Motors DEF Business 4KL Station',
    // High-resolution commercial DEF station banner styling matching reference Card 4
    imageUrl: 'https://images.unsplash.com/photo-1542282088-72c9c27ed0cd?auto=format&fit=crop&w=800&q=80',
    isDefBanner: true,
    alt: 'Tata Motors DEF Business Need to Shift in Pull Basis',
  },
]

export function BannerGrid({ onSelectBanner }) {
  return (
    <section className="w-full overflow-hidden">
      {/* Mobile-First: Swipeable horizontal track on mobile, 4-col grid on desktop */}
      <div className="w-full flex overflow-x-auto scrollbar-none snap-x snap-mandatory gap-2.5 sm:grid sm:grid-cols-2 lg:grid-cols-4 sm:gap-3.5 pb-1 sm:pb-0">
        {PROMO_BANNERS.map((banner, index) => (
          <motion.div
            key={banner.id}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.2, delay: index * 0.04 }}
            onClick={() => onSelectBanner && onSelectBanner(banner)}
            className="group relative w-[75vw] max-w-[280px] sm:w-full sm:max-w-none shrink-0 snap-center bg-slate-900 border border-slate-200/90 rounded-xl sm:rounded-2xl overflow-hidden shadow-2xs hover:shadow-md transition-all duration-200 cursor-pointer aspect-[16/9]"
          >
            {banner.isDefBanner ? (
              // Distinct DEF Station Promotional Card (matching reference screenshot Card 4)
              <div className="relative w-full h-full bg-gradient-to-r from-blue-700 via-sky-600 to-amber-500 overflow-hidden flex flex-col justify-between p-3.5 text-white">
                <img
                  src="https://images.unsplash.com/photo-1542282088-72c9c27ed0cd?auto=format&fit=crop&w=800&q=80"
                  alt="DEF Station"
                  className="absolute inset-0 w-full h-full object-cover mix-blend-overlay opacity-50 group-hover:scale-105 transition-transform duration-500"
                />

                {/* Tata Motors Small Header */}
                <div className="relative z-10 flex items-center justify-between">
                  <span className="text-[10px] font-bold tracking-wider uppercase text-blue-100">
                    TATA MOTORS
                  </span>
                  <span className="text-[10px] font-extrabold bg-blue-900/80 px-1.5 py-0.5 rounded text-white border border-blue-400/30">
                    4KL DEF
                  </span>
                </div>

                {/* Promotional Slogan */}
                <div className="relative z-10 mt-auto">
                  <div className="bg-amber-400 text-slate-950 font-black text-xs sm:text-[13px] px-2 py-1 rounded-md tracking-tight leading-tight inline-block shadow-xs">
                    DEF BUSINESS NEED TO SHIFT IN PULL BASIS
                  </div>
                  <p className="text-[10px] text-white/95 font-semibold mt-1 drop-shadow-sm">
                    WHICH IS POSSIBLE BY 4KL HIGHWAY DEF STATIONS
                  </p>
                </div>
              </div>
            ) : (
              // Commercial Vehicle Truck Showcase Card
              <img
                src={banner.imageUrl}
                alt={banner.alt}
                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                onError={(e) => {
                  e.target.onerror = null
                  e.target.src =
                    'https://images.unsplash.com/photo-1601584115197-04ecc0da31d7?auto=format&fit=crop&w=800&q=80'
                }}
              />
            )}
          </motion.div>
        ))}
      </div>
    </section>
  )
}

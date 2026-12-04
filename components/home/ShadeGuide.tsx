"use client";

import { motion } from "framer-motion";

/**
 * A dentist's shade guide: tabs running from stained to bright. When it
 * scrolls into view the tabs lighten one after another and a marker travels
 * along them. Purely illustrative; it doesn't promise a number of shades.
 */

const SHADES = [
  "var(--dv-shade-1)",
  "var(--dv-shade-2)",
  "var(--dv-shade-3)",
  "var(--dv-shade-4)",
  "var(--dv-shade-5)",
  "var(--dv-shade-6)",
  "var(--dv-shade-7)",
  "var(--dv-shade-8)",
];

const EASE = [0.22, 1, 0.36, 1] as const;

export default function ShadeGuide() {
  return (
    <motion.figure
      initial="hidden"
      whileInView="show"
      viewport={{ once: true, margin: "-120px" }}
      className="relative"
    >
      <div className="relative">
        <div className="grid grid-cols-8 gap-1.5 sm:gap-3">
          {SHADES.map((shade, i) => (
            <motion.div
              key={shade}
              variants={{
                hidden: { opacity: 0, y: 40 },
                show: { opacity: 1, y: 0, transition: { delay: i * 0.08, duration: 0.9, ease: EASE } },
              }}
              className="relative"
            >
              {/* Tab handle */}
              <div className="mx-auto h-3 w-[38%] rounded-t-md bg-white/15 sm:h-4" />
              {/* Tooth-shaped tab */}
              <div
                className="h-24 rounded-b-[45%] rounded-t-md shadow-[inset_0_-10px_18px_rgba(0,0,0,0.08),inset_0_6px_10px_rgba(255,255,255,0.6)] sm:h-36"
                style={{ background: shade }}
              />
            </motion.div>
          ))}
        </div>

        {/* Marker sliding from the first tab to the last */}
        <motion.div
          aria-hidden
          className="absolute -bottom-7 left-0 h-2 w-[12.5%] sm:-bottom-8"
          variants={{
            hidden: { x: "0%" },
            show: { x: "700%", transition: { delay: 0.6, duration: 2.2, ease: EASE } },
          }}
        >
          <div className="mx-auto h-2 w-2 rounded-full bg-dv-plum-100 shadow-[0_0_0_6px_rgba(246,233,245,0.15)]" />
        </motion.div>
        <div className="absolute -bottom-[1.55rem] left-[6.25%] right-[6.25%] h-px bg-white/20 sm:-bottom-[1.8rem]" />
      </div>

      <figcaption className="mt-14 flex justify-between text-xs text-white/60 sm:text-sm">
        <span>Stained by coffee, tea and wine</span>
        <span>Brighter, over the course</span>
      </figcaption>
    </motion.figure>
  );
}

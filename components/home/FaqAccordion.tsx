"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Plus } from "lucide-react";
import type { Faq } from "@/types";

export default function FaqAccordion({ faqs }: { faqs: Faq[] }) {
  const [openId, setOpenId] = useState<string | null>(faqs[0]?._id ?? null);

  return (
    <div className="border-t border-dv-line-strong">
      {faqs.map((faq) => {
        const isOpen = openId === faq._id;
        return (
          <div key={faq._id} className="border-b border-dv-line-strong">
            <h3>
              <button
                onClick={() => setOpenId(isOpen ? null : faq._id)}
                aria-expanded={isOpen}
                aria-controls={`faq-panel-${faq._id}`}
                className="group flex w-full items-center justify-between gap-6 py-6 text-left"
              >
                <span
                  className={`font-display text-xl leading-snug transition-colors sm:text-2xl ${
                    isOpen ? "text-dv-plum-500" : "text-dv-teal-900 group-hover:text-dv-plum-500"
                  }`}
                >
                  {faq.question}
                </span>
                <span
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full border transition-all duration-500 ease-[cubic-bezier(.22,1,.36,1)] ${
                    isOpen
                      ? "rotate-45 border-dv-plum-500 bg-dv-plum-500 text-white"
                      : "border-dv-line-strong text-dv-teal-900 group-hover:border-dv-teal-900"
                  }`}
                >
                  <Plus className="h-4 w-4" />
                </span>
              </button>
            </h3>
            <AnimatePresence initial={false}>
              {isOpen && (
                <motion.div
                  id={`faq-panel-${faq._id}`}
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: "auto", opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
                  className="overflow-hidden"
                >
                  <p className="max-w-2xl whitespace-pre-line pb-7 text-[15px] leading-relaxed text-dv-ink-soft">
                    {faq.answer}
                  </p>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        );
      })}
    </div>
  );
}

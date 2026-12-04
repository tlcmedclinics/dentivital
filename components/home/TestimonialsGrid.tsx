import Image from "next/image";
import { Quote } from "lucide-react";
import Rating from "@/components/shop/Rating";
import { Stagger, StaggerItem } from "@/components/AnimatedSection";
import { initials } from "@/lib/format";
import type { Testimonial } from "@/types";

export default function TestimonialsGrid({ testimonials }: { testimonials: Testimonial[] }) {
  return (
    <Stagger className="columns-1 gap-6 sm:columns-2 lg:columns-3" gap={0.08}>
      {testimonials.map((t, i) => (
        <StaggerItem key={t._id} className="mb-6 break-inside-avoid">
          <figure
            className={`relative rounded-[1.75rem] p-7 ${
              i % 3 === 1
                ? "bg-dv-plum-100/70"
                : "bg-white ring-1 ring-dv-line"
            }`}
          >
            <Quote aria-hidden className="h-7 w-7 fill-dv-plum-500 text-dv-plum-500" strokeWidth={0} />
            <blockquote className="mt-3 text-[15px] leading-relaxed text-dv-ink">
              {t.quote}
            </blockquote>
            <figcaption className="mt-6 flex items-center gap-3">
              {t.avatar ? (
                <span className="relative h-11 w-11 shrink-0 overflow-hidden rounded-full ring-2 ring-white">
                  <Image src={t.avatar} alt="" fill sizes="44px" className="object-cover" />
                </span>
              ) : (
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-dv-mint-100 text-xs font-semibold text-dv-teal-900">
                  {initials(t.name)}
                </span>
              )}
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold text-dv-teal-900">{t.name}</span>
                <span className="block text-xs text-dv-ink-soft">
                  {t.location || "Verified customer"}
                </span>
              </span>
              <Rating value={t.rating} />
            </figcaption>
          </figure>
        </StaggerItem>
      ))}
    </Stagger>
  );
}

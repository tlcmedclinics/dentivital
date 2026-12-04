import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Check, PackageSearch } from "lucide-react";
import HeroSlider from "@/components/home/HeroSlider";
import TrustMarquee from "@/components/home/TrustMarquee";
import TestimonialsGrid from "@/components/home/TestimonialsGrid";
import FaqAccordion from "@/components/home/FaqAccordion";
import NewsletterForm from "@/components/forms/NewsletterForm";
import ProductCard from "@/components/shop/ProductCard";
import EmptyState from "@/components/ui/EmptyState";
import {
  ClipReveal,
  CountUp,
  FadeIn,
  Parallax,
  RevealLines,
  Stagger,
  StaggerItem,
} from "@/components/AnimatedSection";
import { getFaqs, getFeaturedProducts, getTestimonials } from "@/lib/data";
import {
  BENEFIT_ICONS,
  FOUNDER,
  INGREDIENT_IMAGES,
  LEAD_MAGNET,
  PRODUCT_IMAGES,
  SOCIAL_PROOF,
  TEXTURES,
} from "@/lib/assets";

const INGREDIENTS = [
  {
    name: "Echinacea",
    role: "Calms the gums",
    points: ["Reduces gum inflammation", "Supports the immune system", "Helps prevent mouth infections"],
    img: INGREDIENT_IMAGES.echinacea,
  },
  {
    name: "Myrrh",
    role: "Firms gum tissue",
    points: ["Relieves gum pain", "Helps heal swollen gums", "Helps prevent periodontitis"],
    img: INGREDIENT_IMAGES.myrrh,
  },
  {
    name: "Coconut oil",
    role: "Brightens and protects",
    points: ["Lifts surface stains", "Fights harmful bacteria", "Helps prevent cavities"],
    img: INGREDIENT_IMAGES.coconutOil,
  },
  {
    name: "Hydroxyapatite",
    role: "Rebuilds enamel",
    points: ["Remineralises enamel", "Helps reverse early decay", "Leaves teeth smooth"],
    img: INGREDIENT_IMAGES.hydroxyapatite,
  },
];

const SOLUTION_POINTS = [
  "Enamel restoration",
  "Zero sensitivity whitening",
  "Healthier gums",
  "Natural ingredients",
];

export default async function Home() {
  const [featured, testimonials, faqs] = await Promise.all([
    getFeaturedProducts(4),
    getTestimonials(6),
    getFaqs(),
  ]);

  return (
    <>
      <HeroSlider />
      <TrustMarquee />

      {/* ------------------------------------------------ featured products */}
      <section className="dv-container py-20 md:py-28">
        <div className="mb-12 flex flex-wrap items-end justify-between gap-6">
          <div className="max-w-xl">
            <FadeIn>
              <p className="eyebrow text-dv-plum-500">Best sellers</p>
            </FadeIn>
            <RevealLines
              lines={["Pick your", "whitening course"]}
              className="dv-display-2 mt-3 text-dv-teal-900"
            />
          </div>
          <FadeIn delay={0.2}>
            <Link
              href="/products"
              className="dv-link-draw inline-flex items-center gap-2 text-sm font-semibold text-dv-teal-900"
            >
              See all products
              <ArrowRight className="h-4 w-4" />
            </Link>
          </FadeIn>
        </div>

        {featured.length > 0 ? (
          <Stagger className="grid grid-cols-2 gap-x-3 gap-y-10 sm:gap-x-6 sm:gap-y-12 lg:grid-cols-4">
            {featured.map((product) => (
              <StaggerItem key={product._id} className="h-full">
                <ProductCard product={product} />
              </StaggerItem>
            ))}
          </Stagger>
        ) : (
          <EmptyState
            icon={<PackageSearch className="h-5 w-5" />}
            title="No products yet"
            description="Add products from the admin panel, or run npm run seed to load the Dentivital catalogue."
          />
        )}
      </section>

      {/* ---------------------------------------- why Dentivital + shade guide */}
      <section className="relative isolate overflow-hidden bg-dv-teal-900 py-24 text-dv-mint-50 md:py-32">
        <Image
          src={TEXTURES.teal}
          alt=""
          fill
          sizes="100vw"
          aria-hidden
          className="-z-10 object-cover opacity-20 mix-blend-luminosity"
        />
        <div className="dv-container">
          <div className="grid gap-12 lg:grid-cols-[1.1fr_1fr] lg:gap-20">
            <div>
              <FadeIn>
                <p className="eyebrow text-dv-plum-100">Why we made it</p>
              </FadeIn>
              <RevealLines
                lines={["Whitening was", "never the whole", "story."]}
                className="dv-display-2 mt-4 text-white"
              />
            </div>

            <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-1 lg:pt-10">
              <FadeIn>
                <h3 className="font-display text-xl text-white">The problem</h3>
                <p className="mt-3 text-[15px] leading-relaxed text-white/70">
                  Most whitening products only change the colour. They leave weak enamel and tired
                  gums as they were, and your mouth is where the rest of your health starts.
                </p>
              </FadeIn>
              <FadeIn delay={0.12}>
                <h3 className="font-display text-xl text-white">Our answer</h3>
                <p className="mt-3 text-[15px] leading-relaxed text-white/70">
                  A strip already sits on your teeth for 30 minutes. We use that time to restore
                  enamel and care for your gums as well, with natural ingredients and clinical
                  research behind them.
                </p>
                <ul className="mt-6 grid gap-2.5 text-sm sm:grid-cols-2">
                  {SOLUTION_POINTS.map((point) => (
                    <li key={point} className="flex items-center gap-2.5">
                      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-dv-plum-500">
                        <Check className="h-3 w-3 text-white" strokeWidth={3} />
                      </span>
                      {point}
                    </li>
                  ))}
                </ul>
              </FadeIn>
            </div>
          </div>

          {/* Cinematic product band */}
          <ClipReveal className="relative mt-16 aspect-[4/3] overflow-hidden rounded-[2rem] sm:aspect-[21/9] md:mt-24">
            <Parallax className="absolute -inset-y-10 inset-x-0" distance={40}>
              <Image
                src={PRODUCT_IMAGES.lifestyle}
                alt="Dentivital whitening strips on a wooden table with coconut, in a green forest"
                fill
                sizes="(max-width: 1280px) 100vw, 1200px"
                className="object-cover"
              />
            </Parallax>
            <div className="absolute inset-0 bg-gradient-to-t from-dv-teal-900/80 via-dv-teal-900/10 to-transparent" />
            <div className="absolute inset-x-0 bottom-0 flex flex-col gap-4 p-6 sm:flex-row sm:items-end sm:justify-between sm:p-10">
              <p className="max-w-md font-display text-xl leading-snug text-white sm:text-2xl">
                Made with echinacea, myrrh, coconut oil and hydroxyapatite.
              </p>
              <Link href="/products" className="dv-btn dv-btn-primary self-start sm:self-auto">
                Explore the range
                <ArrowRight className="dv-btn-icon h-4 w-4" />
              </Link>
            </div>
          </ClipReveal>
        </div>
      </section>

      {/* ------------------------------------------------------- ingredients */}
      <section className="dv-container py-20 md:py-28">
        <div className="grid gap-6 md:grid-cols-[1fr_1fr] md:items-end">
          <div>
            <FadeIn>
              <p className="eyebrow text-dv-plum-500">What&apos;s inside</p>
            </FadeIn>
            <RevealLines
              lines={["Four natural actives,", "each with a job to do"]}
              className="dv-display-2 mt-3 text-dv-teal-900"
            />
          </div>
          <FadeIn delay={0.15}>
            <p className="dv-lede text-dv-ink-soft md:ml-auto">
              Every ingredient earned its place for something it does beyond changing the shade of
              your teeth.
            </p>
          </FadeIn>
        </div>

        <Stagger className="mt-12 grid grid-cols-2 gap-x-4 gap-y-10 sm:mt-16 sm:gap-x-0 sm:gap-y-14 lg:grid-cols-4" gap={0.12}>
          {INGREDIENTS.map((ingredient, i) => (
            <StaggerItem
              key={ingredient.name}
              className={`group px-0 sm:px-6 ${i > 0 ? "lg:border-l lg:border-dv-line" : ""} ${
                i % 2 === 1 ? "sm:border-l sm:border-dv-line lg:border-l" : ""
              }`}
            >
              <div className="relative h-20 w-20 overflow-hidden rounded-full sm:h-28 sm:w-28 bg-white shadow-soft ring-1 ring-dv-line transition-transform duration-700 ease-[cubic-bezier(.22,1,.36,1)] group-hover:-rotate-6 group-hover:scale-105">
                <Image
                  src={ingredient.img}
                  alt={ingredient.name}
                  fill
                  sizes="112px"
                  className="object-cover"
                />
              </div>
              <p className="mt-5 text-xs font-semibold text-dv-plum-500 sm:mt-7 sm:text-sm">{ingredient.role}</p>
              <h3 className="mt-1 font-display text-xl text-dv-teal-900 sm:text-2xl">{ingredient.name}</h3>
              <ul className="mt-3 space-y-1 text-[13px] leading-snug text-dv-ink-soft sm:mt-4 sm:space-y-1.5 sm:text-sm">
                {ingredient.points.map((point) => (
                  <li key={point}>{point}</li>
                ))}
              </ul>
            </StaggerItem>
          ))}
        </Stagger>
      </section>

      {/* ----------------------------------------------------------- founder */}
      <section className="relative isolate overflow-hidden py-20 md:py-28">
        <Image
          src={TEXTURES.marble}
          alt=""
          fill
          sizes="100vw"
          aria-hidden
          className="-z-10 object-cover"
        />
        <div className="dv-container grid items-center gap-14 md:grid-cols-[1.15fr_1fr]">
          <div>
            <FadeIn>
              <p className="eyebrow text-dv-plum-500">From our founder</p>
            </FadeIn>
            <FadeIn delay={0.1}>
              <blockquote className="mt-5 font-display text-[1.35rem] leading-[1.4] text-dv-teal-900 sm:text-[1.65rem]">
                &ldquo;Current whitening products focus on whitening only. Based on my 30 years of
                clinical practice, I believe there&apos;s a better approach: whitening with zero
                sensitivity that also restores enamel and improves gum health.&rdquo;
              </blockquote>
            </FadeIn>
            <FadeIn delay={0.2}>
              <p className="mt-6 text-sm font-semibold text-dv-teal-900">
                Dr. Naseem Chaudhry
                <span className="block font-normal text-dv-ink-soft">Founder and CEO, Dentivital</span>
              </p>
            </FadeIn>

            <Stagger className="mt-10 grid grid-cols-3 gap-x-4 gap-y-6 sm:grid-cols-6" gap={0.06}>
              {BENEFIT_ICONS.map((benefit) => (
                <StaggerItem key={benefit.label} className="flex flex-col items-center gap-2 text-center">
                  <span className="relative h-11 w-11">
                    <Image
                      src={benefit.src}
                      alt=""
                      fill
                      sizes="44px"
                      aria-hidden
                      className="object-contain"
                    />
                  </span>
                  <span className="text-xs leading-tight text-dv-ink-soft">{benefit.label}</span>
                </StaggerItem>
              ))}
            </Stagger>

            <FadeIn delay={0.1} className="mt-10 flex flex-wrap items-center gap-5">
              <Link href="/products" className="dv-btn dv-btn-primary">
                Shop now
                <ArrowRight className="dv-btn-icon h-4 w-4" />
              </Link>
              <p className="max-w-xs text-sm text-dv-ink-soft">
                30 years of research went into it. You only need{" "}
                <strong className="font-semibold text-dv-teal-900">30 minutes</strong> a day.
              </p>
            </FadeIn>
          </div>

          <ClipReveal className="relative mx-auto aspect-[4/5] w-full max-w-md">
            <Image
              src={FOUNDER.portrait}
              alt="Dr. Naseem Chaudhry, founder of Dentivital"
              fill
              sizes="(max-width: 768px) 100vw, 45vw"
              className="object-contain object-bottom"
            />
          </ClipReveal>
        </div>
      </section>

      {/* ------------------------------------------------------ social proof */}
      <section className="dv-container py-20 md:py-28">
        <div className="grid items-center gap-14 md:grid-cols-2">
          <div>
            <FadeIn>
              <p className="eyebrow text-dv-plum-500">Real customers</p>
            </FadeIn>
            <h2 className="mt-4 font-display text-dv-teal-900">
              <CountUp
                to={100000}
                suffix="+"
                className="dv-brand-gradient block text-[clamp(3rem,2rem+3.6vw,5rem)] leading-none tracking-[-0.03em]"
              />
              <span className="dv-display-3 mt-3 block">sensitive smiles, and counting</span>
            </h2>
            <FadeIn delay={0.15}>
              <p className="dv-lede mt-6 text-dv-ink-soft">
                Don&apos;t take our word for it. People with sensitive teeth share how gently the
                strips brightened their smile, and how their gums felt better too.
              </p>
            </FadeIn>

            <Parallax className="relative mt-10 hidden aspect-[4/3] w-full max-w-sm md:block" distance={30}>
              <Image
                src={SOCIAL_PROOF.packshot}
                alt="Dentivital whitening strips pack with coconut"
                fill
                sizes="(max-width: 768px) 90vw, 380px"
                className="rounded-3xl object-contain"
              />
            </Parallax>
          </div>

          <ClipReveal className="relative aspect-square overflow-hidden rounded-[2.5rem] shadow-float">
            <Image
              src={SOCIAL_PROOF.collage}
              alt="Dentivital customers holding the whitening strips"
              fill
              sizes="(max-width: 768px) 100vw, 45vw"
              className="object-cover"
            />
          </ClipReveal>
        </div>
      </section>

      {/* ------------------------------------------------------ testimonials */}
      {testimonials.length > 0 && (
        <section className="dv-container pb-20 md:pb-28">
          <TestimonialsGrid testimonials={testimonials} />
        </section>
      )}

      {/* ------------------------------------------------------- lead magnet */}
      <section className="dv-container pb-20 md:pb-28">
        <div className="relative isolate grid items-center gap-10 overflow-hidden rounded-[2.5rem] bg-dv-teal-900 px-7 py-12 text-dv-mint-50 sm:px-12 md:grid-cols-2 md:px-16 md:py-16">
          <div
            aria-hidden
            className="absolute -right-24 -top-24 -z-10 h-80 w-80 rounded-full bg-dv-plum-500/30 blur-3xl"
          />
          <div>
            <FadeIn>
              <p className="eyebrow text-dv-plum-100">Free guide</p>
            </FadeIn>
            <RevealLines
              lines={["The oral care", "handbook"]}
              className="dv-display-2 mt-3 text-white"
            />
            <FadeIn delay={0.15}>
              <p className="mt-5 max-w-md text-[15px] leading-relaxed text-white/70">
                Practical, dentist-approved tips for healthy teeth and gums. Enter your email and
                we&apos;ll send it straight over.
              </p>
              <div className="mt-7">
                <NewsletterForm />
              </div>
              <p className="mt-3 text-xs text-white/50">
                No spam, and you can unsubscribe any time.
              </p>
            </FadeIn>
          </div>

          <Parallax className="relative aspect-[4/3] w-full" distance={40}>
            <Image
              src={LEAD_MAGNET.tablet}
              alt="The Complete Oral Healthcare Guide shown on a tablet"
              fill
              sizes="(max-width: 768px) 100vw, 45vw"
              className="object-contain drop-shadow-[0_40px_40px_rgba(0,0,0,0.35)]"
            />
          </Parallax>
        </div>
      </section>

      {/* --------------------------------------------------------------- FAQ */}
      {faqs.length > 0 && (
        <section className="dv-container grid gap-12 pb-28 md:grid-cols-[0.8fr_1.2fr] md:gap-20 md:pb-36">
          <div className="md:sticky md:top-32 md:self-start">
            <FadeIn>
              <p className="eyebrow text-dv-plum-500">Questions</p>
            </FadeIn>
            <RevealLines
              lines={["Good to know", "before you start"]}
              className="dv-display-2 mt-3 text-dv-teal-900"
            />
            <FadeIn delay={0.15}>
              <p className="mt-5 text-[15px] text-dv-ink-soft">
                Can&apos;t find your answer?{" "}
                <Link href="/contact" className="dv-link-underline font-semibold text-dv-teal-900">
                  Message our team
                </Link>
                .
              </p>
            </FadeIn>
          </div>
          <FadeIn delay={0.1}>
            <FaqAccordion faqs={faqs} />
          </FadeIn>
        </section>
      )}
    </>
  );
}

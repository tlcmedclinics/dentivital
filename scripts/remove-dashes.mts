/**
 * Removes em dashes (—) from the store content that already lives in MongoDB:
 * products, blogs, FAQs, testimonials and AI assistant knowledge documents.
 *
 *   npm run fix:dashes            # preview: shows what would change
 *   npm run fix:dashes -- --apply # writes the changes
 *
 * " — " becomes ", " and a bare "—" becomes ", ". Review the preview first; a
 * sentence or two may read better if you rewrite it by hand in the admin panel.
 */
import { config } from "dotenv";
import mongoose from "mongoose";

config({ path: ".env.local" });
config({ path: ".env" });

import ProductModule from "../models/Product";
import BlogModule from "../models/Blog";
import FaqModule from "../models/Faq";
import TestimonialModule from "../models/Testimonial";
import KnowledgeDocModule from "../models/KnowledgeDoc";

// tsx can hand a CommonJS-compiled model over wrapped as { default: Model }.
function unwrap<T>(m: T): T {
  return ((m as unknown as { default?: T }).default ?? m) as T;
}
const Product = unwrap(ProductModule);
const Blog = unwrap(BlogModule);
const Faq = unwrap(FaqModule);
const Testimonial = unwrap(TestimonialModule);
const KnowledgeDoc = unwrap(KnowledgeDocModule);

const APPLY = process.argv.includes("--apply");

function clean(value: string): string {
  return value
    .replace(/\s+—\s+/g, ", ")
    .replace(/—/g, ", ")
    .replace(/,\s*,/g, ",");
}

type Target = {
  label: string;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  model: mongoose.Model<any>;
  fields: string[];
};

const TARGETS: Target[] = [
  { label: "products", model: Product, fields: ["name", "shortDescription", "description", "benefits", "ingredients"] },
  { label: "blogs", model: Blog, fields: ["title", "excerpt", "content"] },
  { label: "faqs", model: Faq, fields: ["question", "answer"] },
  { label: "testimonials", model: Testimonial, fields: ["quote"] },
  { label: "knowledge docs", model: KnowledgeDoc, fields: ["title", "content"] },
];

async function run() {
  if (!process.env.MONGODB_URI) {
    console.error("Set MONGODB_URI in .env.local first.");
    process.exit(1);
  }
  await mongoose.connect(process.env.MONGODB_URI);
  let total = 0;

  for (const { label, model, fields } of TARGETS) {
    const docs = await model.find().lean();
    for (const doc of docs as Record<string, unknown>[]) {
      const update: Record<string, unknown> = {};
      for (const field of fields) {
        const value = doc[field];
        if (typeof value === "string" && value.includes("—")) {
          update[field] = clean(value);
        } else if (Array.isArray(value) && value.some((v) => typeof v === "string" && v.includes("—"))) {
          update[field] = value.map((v) => (typeof v === "string" ? clean(v) : v));
        }
      }
      if (Object.keys(update).length) {
        total++;
        console.log(`\n[${label}] ${String(doc._id)}`);
        for (const [k, v] of Object.entries(update)) {
          console.log(`  ${k}: ${String(Array.isArray(v) ? v.join(" | ") : v).slice(0, 160)}`);
        }
        if (APPLY) await model.updateOne({ _id: doc._id }, { $set: update });
      }
    }
  }

  console.log(
    total === 0
      ? "\nNo em dashes found."
      : APPLY
        ? `\nUpdated ${total} document(s).`
        : `\n${total} document(s) would change. Run again with --apply to save.`
  );
  await mongoose.disconnect();
}

run().catch(async (err) => {
  console.error(err);
  await mongoose.disconnect().catch(() => {});
  process.exit(1);
});

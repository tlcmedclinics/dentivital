import { z } from "zod";

export const knowledgeSchema = z.object({
  title: z.string().trim().min(3, "Give the document a title.").max(140),
  category: z.string().trim().toLowerCase().max(40).optional().default("general"),
  content: z.string().trim().min(10, "Write the policy or answer.").max(20000),
  active: z.boolean().optional().default(true),
});

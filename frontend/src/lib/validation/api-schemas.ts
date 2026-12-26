import { z } from 'zod';

const safeHttpUrl = z
  .string()
  .trim()
  .max(500)
  .refine(
    (val) => {
      if (!val) return true;
      try {
        const u = new URL(val);
        return u.protocol === 'https:' || u.protocol === 'http:';
      } catch {
        return false;
      }
    },
    { message: 'URL must start with https:// or http://' }
  );

export const uuidSchema = z.string().uuid('Invalid identifier format.');

export const portfolioCreateSchema = z
  .object({
    title: z.string().trim().min(1, 'Project title is required.').max(140),
    category: z.string().trim().max(80).optional().default(''),
    description: z.string().trim().max(2500).optional().default(''),
    overview: z.string().trim().max(4000).optional(),
    contribution: z.string().trim().max(1500).optional().default(''),
    technologies: z.array(z.string().trim().min(1).max(60)).max(25).optional().default([]),
    coverImageUrl: safeHttpUrl.nullable().optional(),
    liveUrl: safeHttpUrl.nullable().optional(),
    githubUrl: safeHttpUrl.nullable().optional(),
  })
  .strict();

export const portfolioUpdateSchema = portfolioCreateSchema.extend({
  id: uuidSchema,
});

export const conversationCreateSchema = z
  .object({
    recipientId: uuidSchema,
    projectId: uuidSchema.nullable().optional(),
  })
  .strict();

export const messageCreateSchema = z
  .object({
    text: z.string().trim().max(4000).optional().default(''),
    clientMessageId: z.string().trim().min(1).max(80).optional(),
    attachmentId: uuidSchema.nullable().optional(),
    attachmentName: z.string().trim().max(255).nullable().optional(),
    attachmentMime: z.string().trim().max(120).nullable().optional(),
    attachmentSize: z.number().int().min(0).max(20 * 1024 * 1024).nullable().optional(),
  })
  .strict()
  .refine((v) => Boolean(v.text || v.attachmentName), {
    message: 'Message text or attachment is required.',
  });

export const messageReceiptSchema = z
  .object({
    action: z.enum(['delivered', 'read']).optional().default('read'),
    messageIds: z.array(uuidSchema).max(200).optional(),
  })
  .strict();

export const projectCreateSchema = z
  .object({
    name: z.string().trim().min(1, 'Project name is required.').max(160),
    description: z.string().trim().max(5000).optional().default(''),
    category: z.string().trim().max(80).optional().default('Web Application'),
    budget: z.string().trim().max(80).nullable().optional(),
    targetDate: z.string().trim().max(40).nullable().optional(),
    initialMessage: z.string().trim().max(10000).optional().default(''),
  })
  .strict();

export const aiAnalyzeBriefSchema = z
  .object({
    projectId: uuidSchema.optional(),
    description: z.string().trim().max(6000).optional().default(''),
    rawText: z.string().trim().max(14000).optional().default(''),
  })
  .strict()
  .refine((v) => Boolean(v.description || v.rawText), {
    message: 'Provide a project description or raw client message to analyze.',
  });

export const geminiBriefOutputSchema = z.object({
  overview: z.string().max(4000).default(''),
  objectives: z.array(z.string().max(500)).max(20).default([]),
  confirmed_requirements: z
    .array(
      z.object({
        statement: z.string().max(600),
        evidence: z.string().max(600).default(''),
      })
    )
    .max(40)
    .default([]),
  inferred_requirements: z
    .array(
      z.object({
        statement: z.string().max(600),
        rationale: z.string().max(600).default(''),
      })
    )
    .max(30)
    .default([]),
  unknown_items: z.array(z.string().max(500)).max(30).default([]),
  functional_requirements: z.array(z.string().max(600)).max(40).default([]),
  non_functional_requirements: z.array(z.string().max(600)).max(30).default([]),
  deliverables: z.array(z.string().max(400)).max(30).default([]),
  assumptions: z.array(z.string().max(500)).max(25).default([]),
  clarifying_questions: z
    .array(
      z.object({
        category: z.enum(['missing', 'ambiguous', 'conflicting']).default('missing'),
        priority: z.enum(['high', 'medium', 'low']).default('medium'),
        question: z.string().max(500),
        why_needed: z.string().max(500).default(''),
      })
    )
    .max(25)
    .default([]),
});

export function formatZodErrors(error: z.ZodError): Record<string, string[]> {
  return error.flatten().fieldErrors as Record<string, string[]>;
}

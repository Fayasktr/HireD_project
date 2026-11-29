import { z } from 'zod';

export const workTypeTemplateIdParamSchema = z.object({
  id: z.string().uuid('Invalid work type template id'),
});

export const checklistItemSchema = z.object({
  id: z.string().trim().min(1).max(100),
  label: z.string().trim().min(1, 'Checklist item label is required').max(150),
  required: z.boolean().default(true),
});

export const createWorkTypeTemplateSchema = z.object({
  name: z.string().trim().min(2, 'Work type name is required').max(100),
  description: z.string().trim().max(500).optional().nullable(),
  checklistItems: z.array(checklistItemSchema).max(50).default([]),
  otpRequired: z.boolean().default(false),
  yardRuleRequired: z.boolean().default(false),
});

export const updateWorkTypeTemplateSchema = z.object({
  name: z.string().trim().min(2, 'Work type name is required').max(100).optional(),
  description: z.string().trim().max(500).optional().nullable(),
  checklistItems: z.array(checklistItemSchema).max(50).optional(),
  otpRequired: z.boolean().optional(),
  yardRuleRequired: z.boolean().optional(),
});

export const updateWorkTypeTemplateStatusSchema = z.object({
  isActive: z.boolean(),
});

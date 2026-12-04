import { z } from 'zod'

const e164 = /^\+[1-9]\d{7,14}$/
export const emailSchema = z.string().trim().toLowerCase().email('Enter a valid email address')
export const phoneSchema = z.string().trim().transform(v => v.replace(/[\s()-]/g, '')).pipe(z.string().regex(e164, 'Use international format, e.g. +971501234567'))
export const passwordSchema = z.string().min(10, 'At least 10 characters').max(128)
  .refine(v => /[a-z]/.test(v) && /[A-Z]/.test(v) && /\d/.test(v), 'Include upper-case, lower-case and a number')

/** Accepts an email or an international phone number; returns normalised channel. */
export function parseIdentifier(raw: string): { kind: 'email' | 'phone'; value: string } | { error: string } {
  const v = raw.trim()
  if (v.includes('@')) {
    const r = emailSchema.safeParse(v); return r.success ? { kind: 'email', value: r.data } : { error: r.error.issues[0].message }
  }
  const r = phoneSchema.safeParse(v); return r.success ? { kind: 'phone', value: r.data } : { error: r.error.issues[0].message }
}

export const contactSchema = z.object({
  name: z.string().trim().min(2, 'Enter your name').max(120),
  email: emailSchema.max(254),
  phone: z.string().trim().max(32).optional().or(z.literal('')),
  topic: z.enum(['general', 'business', 'demo', 'partnership', 'support', 'press']),
  message: z.string().trim().min(10, 'Please write at least 10 characters').max(4000),
  consent: z.literal(true, { message: 'Consent is required to process your inquiry' }),
})
export type ContactInput = z.infer<typeof contactSchema>

export const quotationSchema = z.object({
  intendedUse: z.string().trim().min(10, 'Describe the intended use (min 10 characters)').max(2000),
  requirements: z.string().trim().max(4000).optional().or(z.literal('')),
  quantity: z.coerce.number().int().min(1).max(10000),
  country: z.string().trim().min(2).max(80),
})
export type QuotationInput = z.infer<typeof quotationSchema>

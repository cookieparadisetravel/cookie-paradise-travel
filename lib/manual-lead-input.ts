import { z } from "zod";
import { leadPhonePattern, leadTimings } from "./trip-guide.ts";

const line = (max: number) => z.string().trim().max(max).refine(value => !/[\u0000-\u001f\u007f]/.test(value));
export const manualLeadSchema = z.object({
  id: z.string().uuid(),
  name: line(121).pipe(z.string().min(1, "Enter a name.")),
  email: z.union([z.literal(""), z.string().trim().toLowerCase().email().max(180)]).default(""),
  phone: z.union([z.literal(""), z.string().trim().regex(new RegExp(`^(?:${leadPhonePattern})$`), "Enter a phone number with 10–15 digits.").max(40)]).default(""),
  source: z.enum(["manual_facebook", "manual"]),
  leadSource: line(120).pipe(z.string().min(1,"Enter a lead source, or use Unknown.")).optional(),
  timing: z.enum(leadTimings).default("not_sure"),
  note: z.string().trim().max(5000).default(""),
  nextAction: line(500).default("Call lead"),
  followUpDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(value => {
    const date = new Date(`${value}T12:00:00Z`);
    return Number.isFinite(date.getTime()) && date.toISOString().slice(0,10) === value;
  }).nullable().default(null),
}).strict().refine(value => Boolean(value.email || value.phone), {message:"Enter an email address or phone number."});
export type ManualLeadInput = z.infer<typeof manualLeadSchema>;
export const normalizedLeadPhone = (value: string) => {
  const digits = value.replace(/\D/g, "");
  return digits.length === 11 && digits.startsWith("1") ? digits.slice(1) : digits;
};

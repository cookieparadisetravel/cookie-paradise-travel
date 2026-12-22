import { vietnamTourFaqSchema } from "@/lib/vietnam-tour-faq";

export function GET() {
  return new Response(JSON.stringify(vietnamTourFaqSchema), {
    headers: { "Content-Type": "application/ld+json; charset=utf-8" },
  });
}

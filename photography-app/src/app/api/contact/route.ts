import { NextResponse } from "next/server";
import { Resend } from "resend";
import { z } from "zod";

const contactSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().email().max(254),
  service: z.enum([
    "Portraits",
    "Fashion & editorial",
    "Wedding",
    "Events",
    "Commercial & product",
    "Lifestyle & travel",
    "Something else",
  ]),
  date: z.string().max(30).optional().default(""),
  message: z.string().trim().min(10).max(3000),
  website: z.string().max(0).optional().default(""),
});

export async function POST(request: Request) {
  const body: unknown = await request.json().catch(() => null);
  const input = contactSchema.safeParse(body);
  if (!input.success) {
    return NextResponse.json({ error: "Please check the details and try again." }, { status: 400 });
  }

  if (input.data.website) {
    return NextResponse.json({ message: "Thank you — your note is on its way." });
  }

  const apiKey = process.env.RESEND_API_KEY;
  const contactEmail = process.env.CONTACT_EMAIL;
  const fromEmail = process.env.RESEND_FROM_EMAIL;
  if (!apiKey || !contactEmail || !fromEmail) {
    return NextResponse.json(
      { error: "The enquiry form is not configured yet. Please email the studio directly." },
      { status: 503 },
    );
  }

  const resend = new Resend(apiKey);
  const { error } = await resend.emails.send({
    from: fromEmail,
    to: contactEmail,
    replyTo: input.data.email,
    subject: `New ${input.data.service.toLowerCase()} enquiry from ${input.data.name}`,
    text: [
      `Name: ${input.data.name}`,
      `Email: ${input.data.email}`,
      `Service: ${input.data.service}`,
      `Date: ${input.data.date || "Not specified"}`,
      "",
      input.data.message,
    ].join("\n"),
  });
  if (error) {
    console.error("Could not send contact enquiry.", error);
    return NextResponse.json(
      { error: "Your message could not be sent just now. Please email the studio directly." },
      { status: 502 },
    );
  }
  return NextResponse.json({ message: "Thank you — your note is on its way." }, { status: 202 });
}

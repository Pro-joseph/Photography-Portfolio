import { NextResponse } from "next/server";
import { Resend } from "resend";
import { z } from "zod";
import { getSiteContent } from "@/lib/site-content-data";

export async function POST(request: Request) {
  const content = await getSiteContent();
  const formContent = content.pages.contact.form;
  const contactSchema = z.object({
    name: z.string().trim().min(2).max(100),
    email: z.string().trim().email().max(254),
    service: z.string().refine((value) =>
      formContent.serviceOptions.some((option) => option.value === value),
    ),
    date: z.string().max(30).optional().default(""),
    message: z.string().trim().min(10).max(3000),
    website: z.string().max(0).optional().default(""),
  });
  const body: unknown = await request.json().catch(() => null);
  const input = contactSchema.safeParse(body);
  if (!input.success) {
    return NextResponse.json({ error: formContent.validationError }, { status: 400 });
  }

  if (input.data.website) {
    return NextResponse.json({ message: formContent.successMessage });
  }

  const apiKey = process.env.RESEND_API_KEY;
  const contactEmail = process.env.CONTACT_EMAIL;
  const fromEmail = process.env.RESEND_FROM_EMAIL;
  if (!apiKey || !contactEmail || !fromEmail) {
    return NextResponse.json(
      { error: formContent.setupError },
      { status: 503 },
    );
  }

  const resend = new Resend(apiKey);
  const selectedService = formContent.serviceOptions.find(
    (option) => option.value === input.data.service,
  );
  const subjectPart = (value: string) => value.replace(/[\r\n]+/g, " ").trim();
  const { error } = await resend.emails.send({
    from: fromEmail,
    to: contactEmail,
    replyTo: input.data.email,
    subject: `New ${subjectPart(selectedService?.label ?? input.data.service).toLowerCase()} enquiry from ${subjectPart(input.data.name)}`,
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
      { error: formContent.deliveryError },
      { status: 502 },
    );
  }
  return NextResponse.json({ message: formContent.successMessage }, { status: 202 });
}

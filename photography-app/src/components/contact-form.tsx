"use client";

import { ArrowUpRight } from "lucide-react";
import { useState, type FormEvent } from "react";
import type { SiteContent } from "@/lib/site-content";

type FormStatus = { kind: "success" | "error"; message: string } | null;

export function ContactForm({
  content,
}: {
  content: SiteContent["pages"]["contact"]["form"];
}) {
  const [status, setStatus] = useState<FormStatus>(null);
  const [pending, setPending] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setStatus(null);
    const form = event.currentTarget;
    const data = Object.fromEntries(new FormData(form).entries());
    try {
      const response = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      const result: { error?: string; message?: string } = await response.json();
      if (!response.ok) throw new Error(result.error ?? content.deliveryError);
      form.reset();
      setStatus({ kind: "success", message: result.message ?? content.successMessage });
    } catch (error) {
      setStatus({
        kind: "error",
        message: error instanceof Error ? error.message : content.deliveryError,
      });
    } finally {
      setPending(false);
    }
  }

  return (
    <form className="contact-form" onSubmit={submit}>
      <div className="form-field">
        <label htmlFor="contact-name">{content.nameLabel}</label>
        <input id="contact-name" name="name" autoComplete="name" maxLength={100} required />
      </div>
      <div className="form-field">
        <label htmlFor="contact-email">{content.emailLabel}</label>
        <input
          id="contact-email"
          name="email"
          type="email"
          autoComplete="email"
          maxLength={254}
          required
        />
      </div>
      <div className="form-field">
        <label htmlFor="contact-service">{content.serviceLabel}</label>
        <select id="contact-service" name="service" defaultValue="" required>
          <option value="" disabled>{content.servicePlaceholder}</option>
          {content.serviceOptions.map((option, index) => (
            <option key={`${option.value}-${index}`} value={option.value}>{option.label}</option>
          ))}
        </select>
      </div>
      <div className="form-field">
        <label htmlFor="contact-date">{content.dateLabel}</label>
        <input id="contact-date" name="date" type="date" />
      </div>
      <div className="form-field full">
        <label htmlFor="contact-message">{content.messageLabel}</label>
        <textarea
          id="contact-message"
          name="message"
          maxLength={3000}
          placeholder={content.messagePlaceholder}
          required
        />
      </div>
      <div className="honeypot" aria-hidden="true">
        <label htmlFor="contact-website">{content.honeypotLabel}</label>
        <input id="contact-website" name="website" tabIndex={-1} autoComplete="off" />
      </div>
      <button className="contact-submit" disabled={pending} type="submit">
        {pending ? content.pendingLabel : content.submitLabel}
        {!pending ? <ArrowUpRight aria-hidden="true" size={15} /> : null}
      </button>
      {status ? (
        <p
          aria-live="polite"
          className={`form-message${status.kind === "error" ? " is-error" : ""}`}
          role={status.kind === "error" ? "alert" : "status"}
        >
          {status.message}
        </p>
      ) : null}
    </form>
  );
}

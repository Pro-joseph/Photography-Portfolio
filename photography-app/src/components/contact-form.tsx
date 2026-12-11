"use client";

import { ArrowUpRight } from "lucide-react";
import { useState, type FormEvent } from "react";

type FormStatus = { kind: "success" | "error"; message: string } | null;

export function ContactForm() {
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
      if (!response.ok) throw new Error(result.error ?? "Your message could not be sent.");
      form.reset();
      setStatus({ kind: "success", message: result.message ?? "Thank you — your note is on its way." });
    } catch (error) {
      setStatus({
        kind: "error",
        message: error instanceof Error ? error.message : "Your message could not be sent.",
      });
    } finally {
      setPending(false);
    }
  }

  return (
    <form className="contact-form" onSubmit={submit}>
      <div className="form-field">
        <label htmlFor="contact-name">Your name *</label>
        <input id="contact-name" name="name" autoComplete="name" maxLength={100} required />
      </div>
      <div className="form-field">
        <label htmlFor="contact-email">Email address *</label>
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
        <label htmlFor="contact-service">What are you dreaming up? *</label>
        <select id="contact-service" name="service" defaultValue="" required>
          <option value="" disabled>Choose a session</option>
          <option>Portraits</option>
          <option>Fashion & editorial</option>
          <option>Wedding</option>
          <option>Events</option>
          <option>Commercial & product</option>
          <option>Lifestyle & travel</option>
          <option>Something else</option>
        </select>
      </div>
      <div className="form-field">
        <label htmlFor="contact-date">When are you thinking?</label>
        <input id="contact-date" name="date" type="date" />
      </div>
      <div className="form-field full">
        <label htmlFor="contact-message">A little about it *</label>
        <textarea
          id="contact-message"
          name="message"
          maxLength={3000}
          placeholder="The people, the place, the feeling…"
          required
        />
      </div>
      <div className="honeypot" aria-hidden="true">
        <label htmlFor="contact-website">Leave this field empty</label>
        <input id="contact-website" name="website" tabIndex={-1} autoComplete="off" />
      </div>
      <button className="contact-submit" disabled={pending} type="submit">
        {pending ? "Sending your note…" : "Send your note"}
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

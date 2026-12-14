"use client";

import Link from "next/link";
import { useActionState } from "react";
import { signIn, type LoginState } from "@/app/admin/actions";
import { SiteBrandImage } from "@/components/site-brand-image";
import { SITE_BRAND_MARK } from "@/lib/site-brand";

export function LoginForm({
  configured,
  logoSrc,
  siteName,
}: {
  configured: boolean;
  logoSrc?: string;
  siteName: string;
}) {
  const [state, action, pending] = useActionState<LoginState, FormData>(signIn, { error: null });
  return (
    <main className="admin-login">
      <section className="admin-login-card">
        <Link className="wordmark" href="/" aria-label={`${siteName} home`}>
          {logoSrc
            ? <SiteBrandImage className="wordmark-logo-image" src={logoSrc} />
            : <span className="wordmark-name">{SITE_BRAND_MARK}</span>}
          <span className="wordmark-note">STUDIO · PHOTOGRAPHY</span>
        </Link>
        <p className="eyebrow" style={{ marginTop: 40 }}>A little room behind the scenes</p>
        <h1>Studio login</h1>
        <p>Sign in to create galleries and add photographs to the portfolio.</p>
        <form action={action}>
          <div className="form-field">
            <label htmlFor="admin-email">Studio email</label>
            <input id="admin-email" name="email" type="email" autoComplete="username" required />
          </div>
          <div className="form-field">
            <label htmlFor="admin-password">Password</label>
            <input
              id="admin-password"
              name="password"
              type="password"
              autoComplete="current-password"
              required
            />
          </div>
          <button className="admin-button" disabled={!configured || pending} type="submit">
            {pending ? "Checking…" : "Enter the studio"}
          </button>
          {state.error ? <p className="admin-message is-error" role="alert">{state.error}</p> : null}
        </form>
        {!configured ? (
          <p className="admin-login-note">
            Supabase is not configured. Copy <code>.env.example</code> to <code>.env.local</code>,
            add your project keys, and apply the database migration to enable studio sign-in.
          </p>
        ) : null}
        <Link className="text-link" href="/">Back to the portfolio</Link>
      </section>
    </main>
  );
}

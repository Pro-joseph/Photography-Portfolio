import Link from "next/link";
import { redirect } from "next/navigation";
import { AdminDashboard } from "@/components/admin-dashboard";
import { getAdminGalleries } from "@/lib/projects";
import { isSupabaseConfigured } from "@/lib/supabase/public";
import { getAdminSession } from "@/lib/supabase/admin";
import { signOut } from "@/app/admin/actions";

export const metadata = { title: "Studio" };
export const dynamic = "force-dynamic";

export default async function AdminPage() {
  if (!isSupabaseConfigured()) {
    return (
      <main className="admin-page">
        <section className="admin-setup">
          <p className="eyebrow">Aurelle · Studio</p>
          <h1>Your studio is almost ready.</h1>
          <p>
            Connect a Supabase project to create galleries and upload photographs. Add
            <code> NEXT_PUBLIC_SUPABASE_URL</code> and <code>NEXT_PUBLIC_SUPABASE_ANON_KEY</code>
            to <code>.env.local</code>, then apply <code>supabase/migrations/001_portfolio.sql</code>.
          </p>
          <p>Setup details are in the project README.</p>
          <Link className="text-link" href="/">Back to the public portfolio ↗</Link>
        </section>
      </main>
    );
  }

  const { user } = await getAdminSession();
  if (!user) redirect("/admin/login");
  const galleries = await getAdminGalleries();

  return (
    <main className="admin-page">
      <header className="admin-topbar">
        <Link className="wordmark" href="/" aria-label="Aurelle Studio home">
          <span className="wordmark-name">Aurelle</span>
          <span className="wordmark-note">STUDIO · PHOTOGRAPHY</span>
        </Link>
        <div className="admin-top-actions">
          <a href="/" target="_blank" rel="noreferrer">View portfolio ↗</a>
          <form action={signOut}>
            <button type="submit">Sign out</button>
          </form>
        </div>
      </header>
      <div className="admin-heading">
        <p className="eyebrow">Good to see you, {user.email}</p>
        <h1>The studio, behind the scenes.</h1>
        <p>Create a story, add its photographs, and publish it when it feels ready.</p>
      </div>
      <AdminDashboard initialGalleries={galleries} />
    </main>
  );
}

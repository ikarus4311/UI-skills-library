import { Database } from "lucide-react";

import { Logo } from "@/components/logo";
import { SiteBackground } from "@/components/site-background";

export function SetupPanel({ message }: { message: string }) {
  return (
    <div className="app-frame">
      <SiteBackground />

      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <header className="site-header">
        <div className="shell site-header__inner">
          <Logo />
        </div>
      </header>

      <main id="main" className="shell setup-shell">
        <section className="setup-card" aria-labelledby="setup-title">
          <span className="setup-sticker">One setup step left</span>
          <h1 id="setup-title">Connect your Neon database.</h1>
          <p className="setup-lead">
            {message} The shelf needs a Neon Postgres database to keep your
            finds. You only need to connect it once.
          </p>

          <ol className="setup-steps">
            <li>
              In Vercel, open <strong>Storage</strong> (or the Marketplace) and
              add <strong>Neon</strong>. Connect the database to this project.
              Vercel adds <code>DATABASE_URL</code> for you.
            </li>
            <li>
              Redeploy the project, then reload this page. The{" "}
              <code>finds</code> table creates itself on the first visit.
            </li>
          </ol>

          <div className="setup-env" aria-label="Required environment variable">
            <div className="setup-env__row">
              <code>
                <Database size={14} aria-hidden="true" />
                DATABASE_URL
              </code>
              <span>The pooled Neon connection string.</span>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}

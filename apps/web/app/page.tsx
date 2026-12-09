import Link from "next/link";
import { MODULES } from "@/lib/modules";

export default function Home() {
  return (
    <>
      <section className="hero">
        <p className="eyebrow">Software testing fundamentals × multi-agent AI</p>
        <h1>
          The whole testing lifecycle,
          <br />
          <span className="accent">run by a crew of agents.</span>
        </h1>
        <p className="lead">
          From a raw requirement to user stories, static review, test architecture, a risk-based plan, test cases,
          Playwright code, peer review and bug reports. Every artifact is checked by code and approved by you.
        </p>
        <div className="cta">
          <Link className="button" href="/studio">
            Open the Studio
          </Link>
          <Link className="button ghost" href="/modules/requirements">
            Try one module
          </Link>
        </div>
      </section>

      <section>
        <h2>The crew</h2>
        <ol className="lifecycle" aria-label="Testing lifecycle">
          {MODULES.map((m) => (
            <li key={m.slug}>
              <Link href={`/modules/${m.slug}`} className="module-card" data-testid={`module-${m.slug}`}>
                <span className="icon" aria-hidden>
                  {m.icon}
                </span>
                <span className="eyebrow">{m.lifecycle}</span>
                <h3>{m.title}</h3>
                <p>{m.tagline}</p>
              </Link>
            </li>
          ))}
        </ol>
      </section>

      <section className="principles">
        <div>
          <h3>Model proposes</h3>
          <p>Each agent drafts one artifact of the testing lifecycle as structured JSON.</p>
        </div>
        <div>
          <h3>Code checks</h3>
          <p>Traceability, the test pyramid, quality gates and evidence are verified by code, not by the model.</p>
        </div>
        <div>
          <h3>Human decides</h3>
          <p>You review, edit and approve. The test lead is still the one who signs the release.</p>
        </div>
      </section>
    </>
  );
}

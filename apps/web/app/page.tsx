import Link from "next/link";
import { ArrowRight, CheckSquareOffset, Sparkle, UserCheck } from "@phosphor-icons/react/dist/ssr";
import { MODULES } from "@/lib/modules";
import { AgentIcon } from "@/components/AgentIcon";

export default function Home() {
  return (
    <>
      <section className="hero">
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
            Open the Studio <ArrowRight size={18} weight="bold" aria-hidden="true" />
          </Link>
          <Link className="button ghost" href="/modules/requirements">
            Try one module
          </Link>
        </div>
        <p className="muted small hero-note">Runs with the built-in mock model: no API key needed to try it.</p>
      </section>

      <section aria-labelledby="crew-title">
        <h2 id="crew-title">The crew</h2>
        <p className="muted section-intro">
          Eight agents, in the order of the testing lifecycle. After each one, the crew stops until you approve its work.
        </p>
        <ol className="lifecycle" aria-label="Testing lifecycle">
          {MODULES.map((m, i) => (
            <li key={m.slug}>
              <Link href={`/modules/${m.slug}`} className="module-card" data-testid={`module-${m.slug}`}>
                <span className="step-no" aria-hidden="true">
                  {String(i + 1).padStart(2, "0")}
                </span>
                <span className="icon-tile">
                  <AgentIcon agentId={m.agentId} size={22} />
                </span>
                <span className="card-body">
                  <h3>{m.title}</h3>
                  <span className="lifecycle-label">{m.lifecycle}</span>
                  <p>{m.tagline}</p>
                </span>
                <span className="chapter">
                  Chapter {m.chapter}
                  <ArrowRight size={14} weight="bold" aria-hidden="true" />
                </span>
              </Link>
            </li>
          ))}
        </ol>
      </section>

      <section className="principles" aria-label="How every run works">
        <div>
          <Sparkle size={24} weight="duotone" aria-hidden="true" className="principle-icon" />
          <h3>AI drafts</h3>
          <p>Each agent drafts one artifact of the testing lifecycle as structured JSON.</p>
        </div>
        <div>
          <CheckSquareOffset size={24} weight="duotone" aria-hidden="true" className="principle-icon" />
          <h3>Code verifies</h3>
          <p>Traceability, the test pyramid, quality gates and evidence are verified by code, not by the model.</p>
        </div>
        <div>
          <UserCheck size={24} weight="duotone" aria-hidden="true" className="principle-icon" />
          <h3>You sign off</h3>
          <p>You review, edit and approve. The test lead is still the one who signs the release.</p>
        </div>
      </section>
    </>
  );
}

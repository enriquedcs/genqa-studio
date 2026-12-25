import Link from "next/link";
import { ArrowRight, CheckSquareOffset, Sparkle, UserCheck } from "@phosphor-icons/react/dist/ssr";
import { MODULES } from "@/lib/modules";
import { AgentIcon } from "@/components/AgentIcon";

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
            Open the Studio <ArrowRight size={18} weight="bold" aria-hidden="true" />
          </Link>
          <Link className="button ghost" href="/modules/requirements">
            Try one module
          </Link>
        </div>
        <ul className="facts" aria-label="At a glance">
          <li>
            <b>8</b> agents
          </li>
          <li>
            <b>1</b> human gate after each
          </li>
          <li>
            <b>0</b> API keys to start
          </li>
        </ul>
      </section>

      <section>
        <h2>The crew</h2>
        <ol className="lifecycle" aria-label="Testing lifecycle">
          {MODULES.map((m, i) => (
            <li key={m.slug}>
              <Link href={`/modules/${m.slug}`} className="module-card" data-testid={`module-${m.slug}`}>
                <span className="card-top">
                  <span className="icon-tile">
                    <AgentIcon agentId={m.agentId} size={22} />
                  </span>
                  <span className="step-no" aria-hidden="true">
                    {String(i + 1).padStart(2, "0")}
                  </span>
                </span>
                <span className="eyebrow">{m.lifecycle}</span>
                <h3>{m.title}</h3>
                <p>{m.tagline}</p>
                <span className="chapter">Book · Chapter {m.chapter}</span>
              </Link>
            </li>
          ))}
        </ol>
      </section>

      <section className="principles" aria-label="How every run works">
        <div>
          <span className="principle-icon">
            <Sparkle size={22} weight="duotone" aria-hidden="true" />
          </span>
          <h3>
            <span className="step-no">1</span> AI drafts
          </h3>
          <p>Each agent drafts one artifact of the testing lifecycle as structured JSON.</p>
        </div>
        <div>
          <span className="principle-icon">
            <CheckSquareOffset size={22} weight="duotone" aria-hidden="true" />
          </span>
          <h3>
            <span className="step-no">2</span> Code verifies
          </h3>
          <p>Traceability, the test pyramid, quality gates and evidence are verified by code, not by the model.</p>
        </div>
        <div>
          <span className="principle-icon">
            <UserCheck size={22} weight="duotone" aria-hidden="true" />
          </span>
          <h3>
            <span className="step-no">3</span> You sign off
          </h3>
          <p>You review, edit and approve. The test lead is still the one who signs the release.</p>
        </div>
      </section>
    </>
  );
}

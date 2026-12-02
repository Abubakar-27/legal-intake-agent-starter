import IntakeForm from "./IntakeForm";

export default function Home() {
  return (
    <main>
      <header style={{ marginBottom: 28 }}>
        <span className="pill">Vertical AI Agent Starter · DotXeven</span>
        <h1 style={{ fontSize: "clamp(32px, 5vw, 52px)", margin: "18px 0 10px" }}>
          Legal Intake Agent Starter
        </h1>
        <p className="muted" style={{ maxWidth: 720, fontSize: 18, lineHeight: 1.6 }}>
          Submit an incident description and jurisdiction. The single-agent pipeline extracts structured facts,
          scores viability from 1-100, flags missing evidence, and renders a JSON + Markdown case brief.
        </p>
      </header>

      <IntakeForm />

      <p className="muted" style={{ marginTop: 24, fontSize: 13 }}>
        Not legal advice. This starter is an intake pre-screen and requires attorney review.
      </p>
    </main>
  );
}

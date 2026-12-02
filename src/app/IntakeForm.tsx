"use client";

import { useState } from "react";
import type { CaseBrief } from "@/lib/schemas";

export default function IntakeForm() {
  const [description, setDescription] = useState(
    "I was rear-ended at a red light in Detroit on 2026-05-12. I have back pain and went to urgent care. I have a police report and medical bills, but no witness statement yet.",
  );
  const [jurisdiction, setJurisdiction] = useState("Michigan, USA");
  const [brief, setBrief] = useState<CaseBrief | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError("");
    setBrief(null);

    try {
      const response = await fetch("/api/intake", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ description, jurisdiction }),
      });
      const payload = (await response.json()) as { brief?: CaseBrief; error?: string };
      if (!response.ok || !payload.brief) {
        throw new Error(payload.error || "Intake request failed");
      }
      setBrief(payload.brief);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unexpected error");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="grid">
      <section className="card">
        <h2>Client intake</h2>
        <form onSubmit={handleSubmit}>
          <div className="field">
            <label htmlFor="description">Incident description</label>
            <textarea
              id="description"
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              required
            />
          </div>
          <div className="field">
            <label htmlFor="jurisdiction">Jurisdiction</label>
            <input
              id="jurisdiction"
              value={jurisdiction}
              onChange={(event) => setJurisdiction(event.target.value)}
              required
            />
          </div>
          <button type="submit" disabled={loading}>
            {loading ? "Running agent..." : "Run intake agent"}
          </button>
        </form>
        {error ? <p className="error">{error}</p> : null}
      </section>

      <section className="card">
        <h2>Case brief</h2>
        {brief ? (
          <>
            <p>
              <span className="pill">
                {brief.viability.score}/100 · {brief.viability.rating}
              </span>{" "}
              <span className="muted">mode: {brief.mode}</span>
            </p>
            <h3>Missing evidence flags</h3>
            <ul>
              {brief.facts.missingEvidence.length ? (
                brief.facts.missingEvidence.map((item) => <li key={item}>{item}</li>)
              ) : (
                <li>None</li>
              )}
            </ul>
            <h3>Markdown brief</h3>
            <pre>{brief.markdown}</pre>
          </>
        ) : (
          <p className="muted">Run the agent to see structured JSON and the Markdown brief.</p>
        )}
      </section>
    </div>
  );
}

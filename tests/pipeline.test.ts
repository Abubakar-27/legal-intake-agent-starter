import assert from "node:assert/strict";
import test from "node:test";
import { runIntakeAgent } from "../src/lib/agent";

const sample = {
  description:
    "I slipped on a wet floor at a grocery store on 2026-04-02 and hurt my back. I went to the emergency room. I have photos but no incident report.",
  jurisdiction: "Ohio, USA",
};

test("mock pipeline returns structured JSON and a Markdown brief", async () => {
  const brief = await runIntakeAgent(sample, { mode: "mock" });

  assert.equal(brief.mode, "mock");
  assert.ok(brief.viability.score >= 1 && brief.viability.score <= 100);
  assert.ok(["LOW", "MEDIUM", "HIGH"].includes(brief.viability.rating));
  assert.match(brief.markdown, /^# Legal Intake Case Brief/);
  assert.match(brief.markdown, /Viability Score/);
  assert.equal(brief.facts.jurisdiction, sample.jurisdiction);
});

test("pipeline flags missing evidence", async () => {
  const brief = await runIntakeAgent(sample, { mode: "mock" });

  assert.ok(brief.facts.missingEvidence.length > 0);
  assert.ok(brief.facts.evidencePresent.includes("Photos or video"));
  assert.match(brief.markdown, /Evidence Still Needed/);
});

test("pipeline falls back cleanly when a live client fails", async () => {
  const brief = await runIntakeAgent(sample, {
    mode: "live",
    client: {
      async complete() {
        throw new Error("offline test client");
      },
    },
  });

  assert.equal(brief.mode, "fallback");
  assert.ok(brief.viability.score >= 1 && brief.viability.score <= 100);
});

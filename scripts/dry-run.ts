import { runIntakeAgent } from "../src/lib/agent";

async function main() {
  const brief = await runIntakeAgent(
    {
      description:
        "I was rear-ended at a red light in Detroit on 2026-05-12. I have back pain and went to urgent care. I have a police report and medical bills, but no witness statement yet.",
      jurisdiction: "Michigan, USA",
    },
    { mode: "mock" },
  );

  console.log(
    JSON.stringify(
      {
        score: brief.viability.score,
        rating: brief.viability.rating,
        mode: brief.mode,
        missingEvidence: brief.facts.missingEvidence,
        markdown: brief.markdown,
      },
      null,
      2,
    ),
  );
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});

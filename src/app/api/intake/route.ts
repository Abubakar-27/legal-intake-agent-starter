import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { runIntakeAgent } from "@/lib/agent";
import { IntakeRequestSchema } from "@/lib/schemas";

export const runtime = "nodejs";

export async function GET() {
  return NextResponse.json({
    ok: true,
    service: "legal-intake-agent-starter",
    pipeline: ["Legal Intake", "Fact Extraction", "Viability Scoring", "Case Brief"],
  });
}

export async function POST(request: Request) {
  try {
    const body: unknown = await request.json();
    const input = IntakeRequestSchema.parse(body);
    const brief = await runIntakeAgent(input);
    return NextResponse.json({ ok: true, brief });
  } catch (error) {
    if (error instanceof ZodError) {
      return NextResponse.json(
        {
          ok: false,
          error: "Invalid intake request",
          issues: error.issues.map((issue) => ({
            path: issue.path,
            message: issue.message,
          })),
        },
        { status: 400 },
      );
    }
    return NextResponse.json(
      { ok: false, error: error instanceof Error ? error.message : "Server error" },
      { status: 500 },
    );
  }
}

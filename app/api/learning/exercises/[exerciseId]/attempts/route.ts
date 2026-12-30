import { NextRequest, NextResponse } from "next/server";
import { authenticateLearningRequest } from "@/lib/learning-auth";
import { submitExerciseAttempt } from "@/lib/learning-data";
import { prisma } from "@/lib/prisma";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ exerciseId: string }> }
) {
  const auth = await authenticateLearningRequest(request);
  if (!auth.user) {
    return NextResponse.json({ error: auth.message }, { status: auth.status });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Données invalides." }, { status: 400 });
  }

  const answer =
    body && typeof body === "object"
      ? (body as Record<string, unknown>).answer
      : undefined;
  if (typeof answer !== "string" || !answer.trim() || answer.length > 5000) {
    return NextResponse.json(
      { error: "Ta réponse doit contenir entre 1 et 5 000 caractères." },
      { status: 400 }
    );
  }

  try {
    const { exerciseId } = await params;
    const result = await submitExerciseAttempt(
      prisma,
      auth.user.email,
      exerciseId,
      answer
    );
    if (!result) {
      return NextResponse.json(
        { error: "Exercice introuvable dans ton parcours." },
        { status: 404 }
      );
    }

    return NextResponse.json(result, {
      headers: { "Cache-Control": "no-store" }
    });
  } catch {
    console.error("[Learning API] Unable to save exercise answer");
    return NextResponse.json(
      { error: "Impossible d’enregistrer ta réponse pour le moment." },
      { status: 500, headers: { "Cache-Control": "no-store" } }
    );
  }
}

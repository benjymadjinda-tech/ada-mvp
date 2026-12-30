import { NextRequest, NextResponse } from "next/server";
import { authenticateLearningRequest } from "@/lib/learning-auth";
import { saveOnboarding } from "@/lib/learning-data";
import { prisma } from "@/lib/prisma";
import { EDUCATION_LEVELS, GOALS, SUBJECTS } from "@/lib/utils";

const educationLevels = new Set<string>(EDUCATION_LEVELS.map((level) => level.id));
const goals = new Set<string>(GOALS.map((goal) => goal.id));
const subjectsBySlug = new Map<string, (typeof SUBJECTS)[number]>(
  SUBJECTS.map((subject) => [subject.slug, subject])
);

export async function POST(request: NextRequest) {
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

  if (!body || typeof body !== "object") {
    return NextResponse.json({ error: "Données invalides." }, { status: 400 });
  }

  const input = body as Record<string, unknown>;
  const selectedSlugs: unknown[] = Array.isArray(input.subjects)
    ? input.subjects
    : [];
  const validSubjectSlug = (slug: unknown): slug is string =>
    typeof slug === "string" && subjectsBySlug.has(slug);
  const educationLevel =
    typeof input.educationLevel === "string" &&
    educationLevels.has(input.educationLevel)
      ? input.educationLevel
      : null;
  const goal =
    typeof input.goal === "string" && goals.has(input.goal)
      ? input.goal
      : null;

  if (
    selectedSlugs.length === 0 ||
    selectedSlugs.length > subjectsBySlug.size ||
    !selectedSlugs.every(validSubjectSlug) ||
    new Set(selectedSlugs).size !== selectedSlugs.length ||
    !educationLevel ||
    !goal
  ) {
    return NextResponse.json(
      { error: "Choisis au moins une matière, un niveau et un objectif valides." },
      { status: 400 }
    );
  }

  const selectedSubjects = (selectedSlugs as string[]).map(
    (slug) => subjectsBySlug.get(slug)!
  );

  try {
    await saveOnboarding(prisma, auth.user, {
      subjects: selectedSubjects,
      educationLevel: educationLevel as
        | "PRIMAIRE"
        | "COLLEGE"
        | "LYCEE"
        | "SUPERIEUR"
        | "PRO_ADULTE",
      goal: goal as "exam" | "skill" | "hobby" | "project"
    });

    return NextResponse.json({ saved: true });
  } catch {
    console.error("[Learning API] Unable to save onboarding");
    return NextResponse.json(
      { error: "Impossible d’enregistrer ton parcours pour le moment." },
      { status: 500 }
    );
  }
}

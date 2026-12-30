import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import { PrismaClient } from "@prisma/client";
import {
  calculateCourseProgress,
  calculateExerciseProgress,
  normalizeExerciseAnswer
} from "../lib/learning-domain.ts";
import {
  getLearningDashboard,
  saveOnboarding,
  submitExerciseAttempt
} from "../lib/learning-data.ts";

 test("normalise accents, casse et ponctuation dans les réponses", () => {
  assert.equal(normalizeExerciseAnswer("  RÉPONSE ! "), "reponse");
  assert.equal(normalizeExerciseAnswer("3/4"), "3 4");
});

test("calcule la progression d’une leçon à partir des exercices réussis distincts", () => {
  const progress = calculateExerciseProgress(["a", "b", "c"], ["a", "a", "c"]);
  assert.deepEqual(progress, {
    total: 3,
    completed: 2,
    isCompleted: false,
    score: 67
  });
  assert.equal(calculateExerciseProgress([], []).isCompleted, false);
});

test("calcule un pourcentage de parcours nul ou réel", () => {
  assert.equal(calculateCourseProgress(0, 0), 0);
  assert.equal(calculateCourseProgress(4, 1), 25);
});

const canUseDatabase = Boolean(process.env.DATABASE_URL);
test(
  "parcours complet : onboarding sauvegardé, réponse enregistrée, correction et progression relues",
  { skip: !canUseDatabase },
  async () => {
    const prisma = new PrismaClient();
    const identity = {
      id: randomUUID(),
      email: `learning-test-${randomUUID()}@example.test`,
      name: "Test Ada"
    };
    const subjectSlug = `learning-test-${randomUUID()}`;
    let lessonId: string | undefined;

    try {
      await saveOnboarding(prisma, identity, {
        subjects: [{ slug: subjectSlug, name: "Matière de test" }],
        educationLevel: "COLLEGE",
        goal: "skill"
      });

      const subject = await prisma.subject.findUnique({
        where: { slug: subjectSlug }
      });
      assert.ok(subject);

      const lesson = await prisma.lesson.create({
        data: {
          subjectId: subject.id,
          title: "Leçon de test",
          content: "Contenu de test.",
          exercises: {
            create: {
              title: "Exercice de test",
              prompt: "Combien font 2 + 2 ?",
              correctAnswer: "4",
              correction: "2 + 2 = 4."
            }
          }
        },
        include: { exercises: true }
      });
      lessonId = lesson.id;
      const exercise = lesson.exercises[0];

      const initialDashboard = await getLearningDashboard(prisma, identity.email);
      assert.equal(initialDashboard.profile?.educationLevel, "COLLEGE");
      assert.equal(initialDashboard.progress.percent, 0);
      assert.equal(initialDashboard.lessons[0]?.status, "NOT_STARTED");

      const incorrectAttempt = await submitExerciseAttempt(
        prisma,
        identity.email,
        exercise.id,
        "3"
      );
      assert.ok(incorrectAttempt);
      assert.equal(incorrectAttempt.isCorrect, false);
      assert.equal(incorrectAttempt.feedback, "2 + 2 = 4.");
      assert.equal(incorrectAttempt.progressPercent, 0);

      const correctAttempt = await submitExerciseAttempt(
        prisma,
        identity.email,
        exercise.id,
        " 4. "
      );
      assert.ok(correctAttempt);
      assert.equal(correctAttempt.isCorrect, true);
      assert.equal(correctAttempt.lessonProgress.isCompleted, true);
      assert.equal(correctAttempt.progressPercent, 100);

      const finalDashboard = await getLearningDashboard(prisma, identity.email);
      assert.equal(finalDashboard.progress.completedLessons, 1);
      assert.equal(finalDashboard.progress.totalLessons, 1);
      assert.equal(finalDashboard.progress.percent, 100);
      assert.equal(finalDashboard.lessons[0]?.completedExercises, 1);
      assert.equal(
        await prisma.exerciseAttempt.count({ where: { userId: identity.id } }),
        2
      );
    } finally {
      await prisma.user.deleteMany({ where: { email: identity.email } });
      if (lessonId) await prisma.lesson.deleteMany({ where: { id: lessonId } });
      await prisma.subject.deleteMany({ where: { slug: subjectSlug } });
      await prisma.$disconnect();
    }
  }
);

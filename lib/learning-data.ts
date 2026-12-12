import type { PrismaClient } from "@prisma/client";
import {
  calculateCourseProgress,
  calculateExerciseProgress,
  normalizeExerciseAnswer
} from "./learning-domain.ts";

export type LearningIdentity = {
  id: string;
  email: string;
  name?: string;
};

export type OnboardingInput = {
  subjects: { slug: string; name: string; icon?: string }[];
  educationLevel: "PRIMAIRE" | "COLLEGE" | "LYCEE" | "SUPERIEUR" | "PRO_ADULTE";
  goal: "exam" | "skill" | "hobby" | "project";
};

export async function saveOnboarding(
  prisma: PrismaClient,
  identity: LearningIdentity,
  input: OnboardingInput
) {
  return prisma.$transaction(async (transaction) => {
    const existingUser = await transaction.user.findUnique({
      where: { email: identity.email }
    });

    const user = existingUser
      ? await transaction.user.update({
          where: { id: existingUser.id },
          data: {
            educationLevel: input.educationLevel,
            ...(identity.name ? { name: identity.name } : {})
          }
        })
      : await transaction.user.create({
          data: {
            id: identity.id,
            email: identity.email,
            name: identity.name,
            educationLevel: input.educationLevel
          }
        });

    const subjects = [];
    for (const subjectInput of input.subjects) {
      const subject = await transaction.subject.upsert({
        where: { slug: subjectInput.slug },
        create: subjectInput,
        update: {
          name: subjectInput.name,
          icon: subjectInput.icon
        }
      });
      subjects.push(subject);
    }

    await transaction.userSubject.deleteMany({ where: { userId: user.id } });
    await transaction.userSubject.createMany({
      data: subjects.map((subject) => ({
        userId: user.id,
        subjectId: subject.id,
        goal: input.goal
      }))
    });

    return user;
  });
}

export async function getLearningDashboard(prisma: PrismaClient, email: string) {
  const user = await prisma.user.findUnique({
    where: { email },
    include: { subjects: { include: { subject: true } } }
  });

  if (!user) {
    return {
      profile: null,
      lessons: [],
      progress: { completedLessons: 0, totalLessons: 0, percent: 0 }
    };
  }

  const subjectIds = user.subjects.map((item) => item.subjectId);
  const lessons = subjectIds.length
    ? await prisma.lesson.findMany({
        where: { subjectId: { in: subjectIds } },
        orderBy: [{ subjectId: "asc" }, { order: "asc" }],
        include: {
          subject: { select: { slug: true, name: true, icon: true } },
          progress: {
            where: { userId: user.id },
            select: { status: true, score: true }
          },
          exercises: {
            orderBy: { order: "asc" },
            select: {
              id: true,
              title: true,
              prompt: true,
              order: true,
              attempts: {
                where: { userId: user.id, isCorrect: true },
                take: 1,
                select: { isCorrect: true }
              }
            }
          }
        }
      })
    : [];

  const completedLessons = lessons.filter(
    (lesson) => lesson.progress[0]?.status === "COMPLETED"
  ).length;

  return {
    profile: {
      educationLevel: user.educationLevel,
      subjects: user.subjects.map((item) => ({
        slug: item.subject.slug,
        name: item.subject.name,
        icon: item.subject.icon,
        goal: item.goal
      }))
    },
    lessons: lessons.map((lesson) => ({
      id: lesson.id,
      title: lesson.title,
      content: lesson.content,
      durationMin: lesson.durationMin,
      order: lesson.order,
      subject: lesson.subject,
      status: lesson.progress[0]?.status ?? "NOT_STARTED",
      score: lesson.progress[0]?.score ?? 0,
      exerciseCount: lesson.exercises.length,
      completedExercises: lesson.exercises.filter((exercise) =>
        exercise.attempts.some((attempt) => attempt.isCorrect)
      ).length,
      exercises: lesson.exercises.map((exercise) => ({
        id: exercise.id,
        title: exercise.title,
        prompt: exercise.prompt,
        order: exercise.order,
        completed: exercise.attempts.some((attempt) => attempt.isCorrect)
      }))
    })),
    progress: {
      completedLessons,
      totalLessons: lessons.length,
      percent: calculateCourseProgress(lessons.length, completedLessons)
    }
  };
}

export async function submitExerciseAttempt(
  prisma: PrismaClient,
  email: string,
  exerciseId: string,
  answer: string
) {
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user) return null;

  const exercise = await prisma.exercise.findFirst({
    where: {
      id: exerciseId,
      lesson: { subject: { users: { some: { userId: user.id } } } }
    },
    include: { lesson: { include: { exercises: { select: { id: true } } } } }
  });

  if (!exercise) return null;

  const isCorrect =
    normalizeExerciseAnswer(answer) ===
    normalizeExerciseAnswer(exercise.correctAnswer);

  return prisma.$transaction(async (transaction) => {
    const attempt = await transaction.exerciseAttempt.create({
      data: {
        userId: user.id,
        exerciseId: exercise.id,
        answer: answer.trim(),
        isCorrect,
        feedback: exercise.correction
      }
    });

    const exerciseIds = exercise.lesson.exercises.map((item) => item.id);
    const successfulAttempts = await transaction.exerciseAttempt.findMany({
      where: {
        userId: user.id,
        exerciseId: { in: exerciseIds },
        isCorrect: true
      },
      select: { exerciseId: true }
    });
    const lessonProgress = calculateExerciseProgress(
      exerciseIds,
      successfulAttempts.map((item) => item.exerciseId)
    );
    const previousProgress = await transaction.progress.findUnique({
      where: { userId_lessonId: { userId: user.id, lessonId: exercise.lessonId } }
    });
    const status = lessonProgress.isCompleted ? "COMPLETED" : "IN_PROGRESS";

    await transaction.progress.upsert({
      where: { userId_lessonId: { userId: user.id, lessonId: exercise.lessonId } },
      create: {
        userId: user.id,
        lessonId: exercise.lessonId,
        status,
        score: lessonProgress.score,
        completedAt: lessonProgress.isCompleted ? new Date() : null
      },
      update: {
        status,
        score: lessonProgress.score,
        completedAt: lessonProgress.isCompleted
          ? previousProgress?.completedAt ?? new Date()
          : null
      }
    });

    const courseLessons = await transaction.lesson.findMany({
      where: { subject: { users: { some: { userId: user.id } } } },
      select: {
        progress: {
          where: { userId: user.id },
          select: { status: true }
        }
      }
    });
    const completedLessons = courseLessons.filter(
      (lesson) => lesson.progress[0]?.status === "COMPLETED"
    ).length;

    return {
      isCorrect,
      correctAnswer: exercise.correctAnswer,
      feedback: attempt.feedback,
      lessonProgress,
      progressPercent: calculateCourseProgress(courseLessons.length, completedLessons)
    };
  });
}

export type ExerciseProgress = {
  total: number;
  completed: number;
  isCompleted: boolean;
  score: number;
};

export function normalizeExerciseAnswer(answer: string): string {
  return answer
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("fr-FR")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

export function calculateExerciseProgress(
  exerciseIds: string[],
  successfullyAnsweredExerciseIds: Iterable<string>
): ExerciseProgress {
  const successfulIds = new Set(successfullyAnsweredExerciseIds);
  const completed = exerciseIds.filter((id) => successfulIds.has(id)).length;
  const total = exerciseIds.length;

  return {
    total,
    completed,
    isCompleted: total > 0 && completed === total,
    score: total === 0 ? 0 : Math.round((completed / total) * 100)
  };
}

export function calculateCourseProgress(
  totalLessons: number,
  completedLessons: number
): number {
  if (totalLessons <= 0) return 0;
  return Math.round((completedLessons / totalLessons) * 100);
}

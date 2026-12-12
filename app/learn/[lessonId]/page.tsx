"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { learningFetch } from "@/lib/learning-client";

type Exercise = {
  id: string;
  title: string;
  prompt: string;
  order: number;
  completed: boolean;
};

type Lesson = {
  id: string;
  title: string;
  content: string | null;
  durationMin: number | null;
  subject: { name: string; icon: string | null };
  status: "NOT_STARTED" | "IN_PROGRESS" | "COMPLETED";
  exerciseCount: number;
  completedExercises: number;
  exercises: Exercise[];
};

type LearningData = { lessons: Lesson[] };
type Feedback = {
  isCorrect: boolean;
  correctAnswer: string;
  feedback: string;
  lessonProgress: { total: number; completed: number; isCompleted: boolean; score: number };
};

export default function LessonPage() {
  const params = useParams<{ lessonId: string }>();
  const lessonId = params.lessonId;
  const [lesson, setLesson] = useState<Lesson | null>(null);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [feedback, setFeedback] = useState<Record<string, Feedback>>({});
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState<string | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    learningFetch("/api/learning")
      .then(async (response) => {
        const result = await response.json();
        if (!response.ok) {
          throw new Error(result.error || "Impossible de charger cette leçon.");
        }
        const currentLesson = (result as LearningData).lessons.find(
          (item) => item.id === lessonId
        );
        if (!currentLesson) throw new Error("Cette leçon n’est pas dans ton parcours.");
        if (active) setLesson(currentLesson);
      })
      .catch((err: unknown) => {
        if (active) {
          setError(
            err instanceof Error
              ? err.message
              : "Impossible de charger cette leçon pour le moment."
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [lessonId]);

  const submitAnswer = async (exerciseId: string) => {
    const answer = answers[exerciseId]?.trim();
    if (!answer || submitting) return;
    setSubmitting(exerciseId);
    setError("");

    try {
      const response = await learningFetch(
        `/api/learning/exercises/${encodeURIComponent(exerciseId)}/attempts`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ answer })
        }
      );
      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.error || "Impossible d’enregistrer ta réponse.");
      }

      const resultFeedback = result as Feedback;
      setFeedback((current) => ({ ...current, [exerciseId]: resultFeedback }));
      setLesson((current) =>
        current
          ? {
              ...current,
              status: resultFeedback.lessonProgress.isCompleted ? "COMPLETED" : "IN_PROGRESS",
              completedExercises: resultFeedback.lessonProgress.completed,
              exercises: current.exercises.map((exercise) =>
                exercise.id === exerciseId
                  ? { ...exercise, completed: exercise.completed || resultFeedback.isCorrect }
                  : exercise
              )
            }
          : current
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Impossible d’enregistrer ta réponse pour le moment."
      );
    } finally {
      setSubmitting(null);
    }
  };

  return (
    <main className="min-h-screen bg-ada-soft px-4 py-8">
      <div className="max-w-3xl mx-auto">
        <Link href="/dashboard" className="text-sm text-ada-violet underline">
          Retour au tableau de bord
        </Link>

        {loading ? (
          <p className="mt-6 text-sm text-gray-500" role="status">Chargement de la leçon…</p>
        ) : error && !lesson ? (
          <p className="mt-6 text-sm text-red-700 bg-red-50 rounded-xl p-4" role="alert">{error}</p>
        ) : lesson ? (
          <article className="mt-5 bg-white rounded-2xl border border-gray-100 p-5 md:p-8">
            <p className="text-sm font-medium text-ada-violet mb-2">
              {lesson.subject.icon && <span aria-hidden="true" className="mr-2">{lesson.subject.icon}</span>}
              {lesson.subject.name}{lesson.durationMin ? ` · ${lesson.durationMin} min` : ""}
            </p>
            <h1 className="text-2xl font-bold text-ada-blue">{lesson.title}</h1>
            {lesson.content && (
              <p className="mt-4 text-gray-700 leading-relaxed whitespace-pre-line">{lesson.content}</p>
            )}

            <section className="mt-8" aria-labelledby="exercise-heading">
              <h2 id="exercise-heading" className="text-lg font-bold text-ada-blue mb-4">Exercices</h2>
              {lesson.exercises.length === 0 ? (
                <p className="text-sm text-gray-600">Aucun exercice n’est disponible pour cette leçon.</p>
              ) : (
                <ol className="space-y-5">
                  {lesson.exercises.map((exercise, index) => {
                    const result = feedback[exercise.id];
                    const isSubmitting = submitting === exercise.id;
                    return (
                      <li key={exercise.id} className="rounded-2xl border border-gray-100 p-4 md:p-5">
                        <h3 className="font-semibold text-gray-900">{index + 1}. {exercise.title}</h3>
                        <p className="mt-2 text-sm text-gray-700">{exercise.prompt}</p>
                        <label htmlFor={`answer-${exercise.id}`} className="block text-sm font-medium mt-4 mb-1.5">
                          Ta réponse
                        </label>
                        <textarea
                          id={`answer-${exercise.id}`}
                          value={answers[exercise.id] ?? ""}
                          onChange={(event) => setAnswers((current) => ({ ...current, [exercise.id]: event.target.value }))}
                          maxLength={5000}
                          rows={2}
                          className="w-full rounded-xl border border-gray-300 p-3 text-sm focus:outline-none focus:ring-2 focus:ring-ada-violet"
                          placeholder="Écris ta réponse ici"
                        />
                        <button
                          type="button"
                          disabled={!answers[exercise.id]?.trim() || Boolean(submitting)}
                          onClick={() => void submitAnswer(exercise.id)}
                          className="mt-3 rounded-xl bg-ada-blue px-4 py-2.5 text-sm font-semibold text-white hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          {isSubmitting ? "Correction…" : "Vérifier ma réponse"}
                        </button>
                        {result && (
                          <div
                            className={`mt-4 rounded-xl p-4 text-sm ${result.isCorrect ? "bg-green-50 text-green-900" : "bg-amber-50 text-amber-950"}`}
                            role="status"
                            aria-live="polite"
                          >
                            <p className="font-semibold">{result.isCorrect ? "Bonne réponse" : "À retravailler"}</p>
                            <p className="mt-1">{result.feedback}</p>
                            {!result.isCorrect && <p className="mt-2"><span className="font-semibold">Réponse attendue :</span> {result.correctAnswer}</p>}
                            <p className="mt-2 text-xs">Exercices réussis : {result.lessonProgress.completed} sur {result.lessonProgress.total}</p>
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ol>
              )}
              {error && <p role="alert" className="mt-4 text-sm text-red-700">{error}</p>}
            </section>
          </article>
        ) : null}
      </div>
    </main>
  );
}

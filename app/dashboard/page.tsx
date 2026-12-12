"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { EDUCATION_LEVELS } from "@/lib/utils";
import { learningFetch } from "@/lib/learning-client";

type DashboardData = {
  profile: {
    educationLevel: string | null;
    subjects: { slug: string; name: string; icon: string | null; goal: string | null }[];
  } | null;
  lessons: {
    id: string;
    title: string;
    durationMin: number | null;
    subject: { slug: string; name: string; icon: string | null };
    status: "NOT_STARTED" | "IN_PROGRESS" | "COMPLETED";
    exerciseCount: number;
    completedExercises: number;
  }[];
  progress: { completedLessons: number; totalLessons: number; percent: number };
};

export default function DashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    learningFetch("/api/learning")
      .then(async (response) => {
        const result = await response.json();
        if (!response.ok) {
          throw new Error(result.error || "Impossible de charger ton parcours.");
        }
        if (active) setData(result as DashboardData);
      })
      .catch((err: unknown) => {
        if (active) {
          setError(
            err instanceof Error
              ? err.message
              : "Impossible de charger ton parcours pour le moment."
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const subjects = data?.profile?.subjects ?? [];
  const educationLabel = EDUCATION_LEVELS.find(
    (level) => level.id === data?.profile?.educationLevel
  )?.label;
  const progressPercent = data?.progress.percent ?? 0;

  return (
    <div className="min-h-screen pb-20">
      <header className="bg-white border-b border-gray-100 px-4 md:px-6 py-4 flex items-center justify-between sticky top-0 z-10">
        <Link href="/" className="flex items-center gap-2" aria-label="Ada, accueil">
          <span className="w-9 h-9 rounded-xl bg-ada-blue flex items-center justify-center text-white font-bold">
            A
          </span>
          <span className="font-bold text-ada-blue">Ada</span>
        </Link>
        <div className="flex items-center gap-4">
          <Link
            href="/tutor"
            className="text-sm font-medium text-ada-violet hover:underline"
          >
            Tuteur IA
          </Link>
          <span
            className="w-9 h-9 rounded-full bg-ada-violet text-white flex items-center justify-center text-sm font-semibold"
            aria-label="Profil"
          >
            A
          </span>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 md:px-6 py-8">
        <h1 className="text-xl md:text-2xl font-bold text-ada-blue mb-1">
          Bonjour
        </h1>
        <p className="text-gray-500 mb-6 text-sm">
          {educationLabel || (loading ? "Chargement de ton profil…" : "Ton parcours d’apprentissage")}
          {subjects.length > 0 && ` · ${subjects.map((subject) => subject.name).join(", ")}`}
        </p>

        {error && (
          <p role="alert" className="bg-red-50 text-red-700 rounded-xl p-4 mb-6 text-sm">
            {error} {error.includes("Reconnecte-toi") && <Link href="/auth/login" className="underline">Se connecter</Link>}
          </p>
        )}

        <section className="bg-white rounded-2xl p-5 border border-gray-100 mb-6" aria-labelledby="progress-heading">
          <div className="flex justify-between items-center mb-2">
            <h2 id="progress-heading" className="font-medium text-sm">Progression des leçons</h2>
            <span className="text-ada-violet font-bold">{loading ? "…" : `${progressPercent} %`}</span>
          </div>
          <div
            className="h-2.5 bg-gray-100 rounded-full overflow-hidden"
            role="progressbar"
            aria-label="Progression des leçons"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={progressPercent}
          >
            <div
              className="h-full bg-gradient-to-r from-ada-blue to-ada-violet rounded-full transition-all"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
          <p className="text-xs text-gray-500 mt-2">
            {loading
              ? "Chargement…"
              : `${data?.progress.completedLessons ?? 0} leçon(s) terminée(s) sur ${data?.progress.totalLessons ?? 0}`}
          </p>
        </section>

        <div className="grid grid-cols-2 gap-3 mb-8">
          <Link
            href="/tutor"
            className="bg-ada-blue text-white rounded-2xl p-4 text-left hover:opacity-90 transition"
          >
            <span className="text-2xl mb-1 block" aria-hidden="true">🤖</span>
            <span className="font-semibold text-sm block">Parler au tuteur IA</span>
            <span className="text-xs opacity-80 mt-0.5 block">Indices et accompagnement</span>
          </Link>
          <Link
            href="/tutor?mode=homework"
            className="bg-ada-violet text-white rounded-2xl p-4 text-left hover:opacity-90 transition"
          >
            <span className="text-2xl mb-1 block" aria-hidden="true">📝</span>
            <span className="font-semibold text-sm block">Corriger un devoir</span>
            <span className="text-xs opacity-80 mt-0.5 block">Photo ou description</span>
          </Link>
        </div>

        <div className="flex items-center justify-between mb-3">
          <h2 className="font-bold">Tes matières et leçons</h2>
          <Link href="/onboarding" className="text-sm text-ada-violet underline">
            Modifier mes choix
          </Link>
        </div>

        {loading ? (
          <p className="text-sm text-gray-500">Chargement des leçons…</p>
        ) : !data?.profile ? (
          <p className="text-sm text-gray-600 bg-white rounded-2xl p-5 border border-gray-100">
            Ton parcours n’est pas encore enregistré. <Link href="/onboarding" className="text-ada-violet underline">Choisir mes matières</Link>
          </p>
        ) : subjects.length === 0 ? (
          <p className="text-sm text-gray-600 bg-white rounded-2xl p-5 border border-gray-100">
            Aucune matière sélectionnée. <Link href="/onboarding" className="text-ada-violet underline">Choisir mes matières</Link>
          </p>
        ) : (
          <div className="space-y-5">
            {subjects.map((subject) => {
              const lessons = data.lessons.filter((lesson) => lesson.subject.slug === subject.slug);
              return (
                <section key={subject.slug} className="bg-white border border-gray-100 rounded-2xl p-4 md:p-5">
                  <h3 className="font-semibold text-ada-blue mb-3">
                    {subject.icon && <span className="mr-2" aria-hidden="true">{subject.icon}</span>}
                    {subject.name}
                  </h3>
                  {lessons.length === 0 ? (
                    <p className="text-sm text-gray-500">Aucune leçon disponible pour le moment.</p>
                  ) : (
                    <ul className="space-y-2">
                      {lessons.map((lesson) => (
                        <li key={lesson.id}>
                          <Link
                            href={`/learn/${lesson.id}`}
                            className="flex items-center justify-between gap-3 rounded-xl border border-gray-100 p-3 hover:border-ada-violet focus:outline-none focus:ring-2 focus:ring-ada-violet"
                          >
                            <span>
                              <span className="block text-sm font-medium">{lesson.title}</span>
                              <span className="block text-xs text-gray-500 mt-1">
                                {lesson.completedExercises} / {lesson.exerciseCount} exercice(s) réussi(s)
                                {lesson.durationMin ? ` · ${lesson.durationMin} min` : ""}
                              </span>
                            </span>
                            <span className="shrink-0 text-xs font-semibold text-ada-violet">
                              {lesson.status === "COMPLETED" ? "Terminée" : lesson.status === "IN_PROGRESS" ? "En cours" : "À commencer"}
                            </span>
                          </Link>
                        </li>
                      ))}
                    </ul>
                  )}
                </section>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}

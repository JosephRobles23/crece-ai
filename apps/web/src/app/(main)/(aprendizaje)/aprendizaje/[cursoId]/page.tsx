"use client";

import { useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { Card, Badge } from "@krece/ui";
import { LearningProvider, useLearning } from "@/context/LearningContext";
import { COURSES } from "@/data/learning-mock-data";

function CourseContent() {
  const params = useParams();
  const course = COURSES.find((c) => c.id === params.cursoId);
  const { isLessonCompleted, completeLesson, getCourseProgress } = useLearning();

  const [expandedLesson, setExpandedLesson] = useState<string | null>(null);
  const [storyStep, setStoryStep] = useState(0);
  const [quizActive, setQuizActive] = useState(false);
  const [quizIndex, setQuizIndex] = useState(0);
  const [quizSelected, setQuizSelected] = useState<number | null>(null);
  const [quizCorrect, setQuizCorrect] = useState(0);
  const [quizFinished, setQuizFinished] = useState(false);

  if (!course) {
    return (
      <div className="max-w-4xl mx-auto py-20 text-center">
        <span className="text-5xl">📚</span>
        <h2 className="mt-4 text-xl font-bold text-[var(--olive)]">
          Curso no encontrado
        </h2>
        <Link
          href="/aprendizaje"
          className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-[#1DA85A] hover:underline"
        >
          ← Volver al Centro de Aprendizaje
        </Link>
      </div>
    );
  }

  const pct = getCourseProgress(course.id);

  const toggleLesson = (lessonId: string) => {
    if (expandedLesson === lessonId) {
      setExpandedLesson(null);
    } else {
      setExpandedLesson(lessonId);
      setStoryStep(0);
      setQuizActive(false);
      setQuizIndex(0);
      setQuizSelected(null);
      setQuizCorrect(0);
      setQuizFinished(false);
    }
  };

  const currentLesson = course.lessons.find((l) => l.id === expandedLesson);

  const handleQuizAnswer = (optIdx: number) => {
    if (quizSelected !== null) return;
    setQuizSelected(optIdx);
    if (currentLesson!.quiz[quizIndex].options[optIdx].correct) {
      setQuizCorrect((c) => c + 1);
    }
  };

  const handleQuizNext = () => {
    if (quizIndex < currentLesson!.quiz.length - 1) {
      setQuizIndex((i) => i + 1);
      setQuizSelected(null);
    } else {
      setQuizFinished(true);
      if (!isLessonCompleted(currentLesson!.id)) {
        completeLesson(currentLesson!.id, currentLesson!.xpReward);
      }
    }
  };

  return (
    <div className="max-w-4xl mx-auto pb-10 space-y-6">
      {/* Back link */}
      <Link
        href="/aprendizaje"
        className="inline-flex items-center gap-2 text-sm font-semibold text-[var(--olive-mid)] hover:text-[#1DA85A] transition-colors"
      >
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M19 12H5" />
          <path d="m12 19-7-7 7-7" />
        </svg>
        Centro de Aprendizaje
      </Link>

      {/* Course Header */}
      <Card className="p-6">
        <div className="flex flex-col sm:flex-row sm:items-center gap-4">
          <div
            className="flex items-center justify-center w-14 h-14 rounded-2xl text-3xl shrink-0"
            style={{ backgroundColor: course.colorBg }}
          >
            {course.icon}
          </div>
          <div className="flex-1">
            <h1 className="text-2xl font-bold text-[var(--olive)] tracking-tight">
              {course.title}
            </h1>
            <p className="text-sm text-[var(--olive-light)] mt-1">
              {course.description}
            </p>
            <div className="flex items-center gap-3 mt-3">
              <span
                className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold"
                style={{ backgroundColor: course.colorBg, color: course.color }}
              >
                {course.difficulty}
              </span>
              <span className="text-[11px] text-[var(--olive-light)]">
                {course.lessons.length} lecciones
              </span>
              <span className="text-[11px] font-bold" style={{ color: course.color }}>
                {pct}% completado
              </span>
            </div>
          </div>
        </div>

        {/* Progress bar */}
        <div className="mt-4">
          <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
            <div
              className="h-full rounded-full transition-all duration-700"
              style={{ width: `${pct}%`, backgroundColor: course.color }}
            />
          </div>
        </div>
      </Card>

      {/* Lesson Roadmap */}
      <div className="relative">
        {course.lessons.map((lesson, idx) => {
          const completed = isLessonCompleted(lesson.id);
          const isExpanded = expandedLesson === lesson.id;
          const isLast = idx === course.lessons.length - 1;

          return (
            <div key={lesson.id} className="relative flex gap-4">
              {/* Timeline */}
              <div className="flex flex-col items-center">
                <button
                  onClick={() => toggleLesson(lesson.id)}
                  className={`relative z-10 flex items-center justify-center w-10 h-10 rounded-full border-2 transition-all shrink-0 ${
                    completed
                      ? "border-[#1DA85A] bg-[#1DA85A] text-white"
                      : isExpanded
                        ? "border-[#1DA85A] bg-white text-[#1DA85A]"
                        : "border-[var(--border)] bg-white text-[var(--olive-light)]"
                  }`}
                >
                  {completed ? (
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                      <polyline points="20 6 9 17 4 12" />
                    </svg>
                  ) : (
                    <span className="text-xs font-bold">{idx + 1}</span>
                  )}
                </button>
                {!isLast && (
                  <div
                    className={`w-0.5 flex-1 min-h-[24px] ${
                      completed ? "bg-[#1DA85A]" : "bg-[var(--border)]"
                    }`}
                  />
                )}
              </div>

              {/* Content */}
              <div className={`flex-1 pb-6 ${isLast ? "" : ""}`}>
                <button
                  onClick={() => toggleLesson(lesson.id)}
                  className="w-full text-left group"
                >
                  <div className="flex items-center gap-2">
                    <h3
                      className={`font-bold text-sm transition-colors ${
                        completed
                          ? "text-[#1DA85A]"
                          : isExpanded
                            ? "text-[var(--olive)]"
                            : "text-[var(--olive-mid)] group-hover:text-[var(--olive)]"
                      }`}
                    >
                      {lesson.title}
                    </h3>
                    {completed && (
                      <span className="text-[10px] font-bold text-[#1DA85A] bg-[#E8F8EF] px-2 py-0.5 rounded-full">
                        +{lesson.xpReward} XP
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-[var(--olive-light)] mt-0.5">
                    {lesson.description}
                  </p>
                </button>

                {/* Expanded Lesson Content */}
                {isExpanded && currentLesson && (
                  <Card className="mt-3 overflow-hidden">
                    {!quizActive ? (
                      <>
                        {/* Story Stepper */}
                        <div className="p-5">
                          {/* Step indicators */}
                          <div className="flex items-center gap-1 mb-4">
                            {currentLesson.story.map((_, si) => (
                              <button
                                key={si}
                                onClick={() => setStoryStep(si)}
                                className={`h-1.5 flex-1 rounded-full transition-all ${
                                  si === storyStep
                                    ? "bg-[#1DA85A]"
                                    : si < storyStep
                                      ? "bg-[#1DA85A]/40"
                                      : "bg-slate-200"
                                }`}
                              />
                            ))}
                          </div>

                          {/* Current story step */}
                          <div className="flex flex-col items-center text-center px-2">
                            <span className="text-4xl mb-3">
                              {currentLesson.story[storyStep].icon}
                            </span>
                            <h4 className="font-bold text-sm text-[var(--olive)]">
                              {currentLesson.story[storyStep].title}
                            </h4>
                            <p className="mt-2 text-[13px] text-[var(--olive-mid)] leading-relaxed whitespace-pre-line max-w-md">
                              {currentLesson.story[storyStep].content}
                            </p>
                          </div>

                          {/* Navigation */}
                          <div className="flex items-center justify-between mt-6">
                            <button
                              onClick={() => setStoryStep((s) => Math.max(0, s - 1))}
                              disabled={storyStep === 0}
                              className="flex items-center gap-1 text-xs font-semibold text-[var(--olive-mid)] disabled:opacity-30 hover:text-[var(--olive)] transition"
                            >
                              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                <path d="M19 12H5" />
                                <path d="m12 19-7-7 7-7" />
                              </svg>
                              Anterior
                            </button>

                            <span className="text-[10px] text-[var(--olive-light)]">
                              {storyStep + 1} / {currentLesson.story.length}
                            </span>

                            {storyStep < currentLesson.story.length - 1 ? (
                              <button
                                onClick={() => setStoryStep((s) => s + 1)}
                                className="flex items-center gap-1 text-xs font-semibold text-[#1DA85A] hover:opacity-80 transition"
                              >
                                Siguiente
                                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                  <path d="M5 12h14" />
                                  <path d="m12 5 7 7-7 7" />
                                </svg>
                              </button>
                            ) : (
                              <button
                                onClick={() => {
                                  setQuizActive(true);
                                  setQuizIndex(0);
                                  setQuizSelected(null);
                                  setQuizCorrect(0);
                                  setQuizFinished(false);
                                }}
                                className="flex items-center gap-1 bg-[#1DA85A] text-white text-xs font-bold px-4 py-2 rounded-xl hover:opacity-90 transition"
                              >
                                Ir al Quiz
                                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                  <path d="M5 12h14" />
                                  <path d="m12 5 7 7-7 7" />
                                </svg>
                              </button>
                            )}
                          </div>
                        </div>
                      </>
                    ) : !quizFinished ? (
                      /* Quiz */
                      <div className="p-5">
                        <div className="flex items-center justify-between mb-4">
                          <h4 className="font-bold text-xs text-[var(--olive)] flex items-center gap-1">
                            📝 Quiz — Pregunta {quizIndex + 1} de{" "}
                            {currentLesson.quiz.length}
                          </h4>
                          <span className="text-[11px] font-bold text-[#1DA85A]">
                            {quizCorrect} correctas
                          </span>
                        </div>

                        <p className="text-sm font-semibold text-[var(--olive)] mb-4">
                          {currentLesson.quiz[quizIndex].question}
                        </p>

                        <div className="space-y-2">
                          {currentLesson.quiz[quizIndex].options.map((opt, oi) => {
                            let cls =
                              "border border-[var(--border)] text-[var(--olive-mid)] hover:border-[#1DA85A] hover:bg-[#E8F8EF]";
                            if (quizSelected !== null) {
                              if (opt.correct) {
                                cls = "border-2 border-[#1DA85A] bg-[#E8F8EF] text-[#1DA85A]";
                              } else if (oi === quizSelected && !opt.correct) {
                                cls = "border-2 border-[#FF5733] bg-[#FEF2F2] text-[#FF5733]";
                              } else {
                                cls = "border border-slate-200 text-slate-400";
                              }
                            }
                            return (
                              <button
                                key={oi}
                                onClick={() => handleQuizAnswer(oi)}
                                disabled={quizSelected !== null}
                                className={`w-full text-left px-4 py-3 rounded-xl text-xs font-semibold transition ${cls}`}
                              >
                                {opt.text}
                              </button>
                            );
                          })}
                        </div>

                        {quizSelected !== null && (
                          <div className="mt-3 p-3 rounded-xl bg-slate-50 text-[11px] text-[var(--olive-mid)]">
                            {currentLesson.quiz[quizIndex].explanation}
                          </div>
                        )}

                        {quizSelected !== null && (
                          <button
                            onClick={handleQuizNext}
                            className="mt-4 w-full bg-[var(--olive)] text-white text-xs font-bold h-10 rounded-xl transition hover:opacity-90"
                          >
                            {quizIndex < currentLesson.quiz.length - 1
                              ? "Siguiente pregunta"
                              : "Ver resultados"}
                          </button>
                        )}
                      </div>
                    ) : (
                      /* Quiz Finished */
                      <div className="p-6 text-center">
                        <span className="text-5xl">
                          {quizCorrect === currentLesson.quiz.length ? "🎉" : "💪"}
                        </span>
                        <h4 className="mt-3 font-bold text-lg text-[var(--olive)]">
                          {quizCorrect === currentLesson.quiz.length
                            ? "¡Excelente! Lección completada"
                            : "¡Lección completada!"}
                        </h4>
                        <p className="text-sm text-[var(--olive-mid)] mt-1">
                          Respondiste correctamente{" "}
                          <span className="font-bold text-[#1DA85A]">
                            {quizCorrect}
                          </span>{" "}
                          de {currentLesson.quiz.length} preguntas
                        </p>
                        <div className="mt-3 inline-flex items-center gap-1 bg-[#E8F8EF] text-[#1DA85A] text-sm font-bold px-4 py-2 rounded-full">
                          +{currentLesson.xpReward} XP ganados
                        </div>
                        <div className="mt-4">
                          <button
                            onClick={() => setExpandedLesson(null)}
                            className="bg-[var(--olive)] text-white text-xs font-bold px-6 h-10 rounded-xl transition hover:opacity-90"
                          >
                            Continuar
                          </button>
                        </div>
                      </div>
                    )}
                  </Card>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Course completed banner */}
      {pct === 100 && (
        <Card className="p-6 text-center" style={{ backgroundColor: course.colorBg }}>
          <span className="text-5xl">🎓</span>
          <h3 className="mt-2 font-bold text-lg" style={{ color: course.color }}>
            ¡Módulo completado!
          </h3>
          <p className="text-sm text-[var(--olive-mid)] mt-1">
            Has terminado todas las lecciones de {course.title}. ¡Felicidades!
          </p>
          <Link
            href="/aprendizaje"
            className="mt-4 inline-flex items-center gap-2 text-sm font-bold hover:underline"
            style={{ color: course.color }}
          >
            ← Volver al Centro de Aprendizaje
          </Link>
        </Card>
      )}
    </div>
  );
}

export default function CursoPage() {
  return (
    <LearningProvider>
      <CourseContent />
    </LearningProvider>
  );
}

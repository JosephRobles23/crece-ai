"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { Card } from "@crece/ui";
import { LearningProvider, useLearning } from "@/context/LearningContext";
import {
  COURSES,
  LEADERBOARD,
  WEEKLY_CHALLENGE,
  FLASH_QUIZ,
  BADGES,
} from "@/data/learning-mock-data";
import { driver } from "driver.js";
import "driver.js/dist/driver.css";

const TOUR_KEY = "krece-learning-tour-seen";

function AprendizajeContent() {
  const {
    progress,
    currentLevel,
    nextLevel,
    levelProgress,
    totalLessons,
    getCourseProgress,
    getCourseCompletedCount,
    addFlashQuizCorrect,
  } = useLearning();

  const [flashOpen, setFlashOpen] = useState(false);
  const [flashIndex, setFlashIndex] = useState(0);
  const [flashSelected, setFlashSelected] = useState<number | null>(null);
  const [flashScore, setFlashScore] = useState(0);
  const [flashFinished, setFlashFinished] = useState(false);

  const startTour = useCallback(() => {
    const d = driver({
      showProgress: true,
      animate: true,
      overlayColor: "rgba(15, 23, 42, 0.65)",
      stagePadding: 8,
      stageRadius: 12,
      popoverClass: "crece-tour",
      nextBtnText: "Siguiente",
      prevBtnText: "Anterior",
      doneBtnText: "¡Empezar!",
      progressText: "{{current}} de {{total}}",
      steps: [
        {
          element: "#tour-welcome",
          popover: {
            title: "¡Bienvenido al Centro de Aprendizaje! 🎓",
            description:
              "Aquí aprenderás todo lo que necesitas para manejar tu negocio como un profesional. Te guiamos paso a paso.",
            side: "bottom" as const,
            align: "center" as const,
          },
        },
        {
          element: "#tour-courses",
          popover: {
            title: "Tus Cursos 📚",
            description:
              "Cada tarjeta es un módulo de aprendizaje con lecciones interactivas, historias reales y quizzes. ¡Haz clic en cualquiera para empezar!",
            side: "top" as const,
            align: "center" as const,
          },
        },
        {
          element: "#tour-level",
          popover: {
            title: "Tu Nivel y Experiencia ⭐",
            description:
              "Cada lección completada te da puntos XP. Acumula XP para subir de nivel: Aprendiz → Emprendedor → Empresario → Maestro → Leyenda.",
            side: "left" as const,
            align: "start" as const,
          },
        },
        {
          element: "#tour-streak",
          popover: {
            title: "Racha Diaria 🔥",
            description:
              "Completa al menos una lección cada día para mantener tu racha. ¡A más días seguidos, más badges desbloqueas!",
            side: "left" as const,
            align: "start" as const,
          },
        },
        {
          element: "#tour-challenge",
          popover: {
            title: "Desafío Semanal 🏆",
            description:
              "Cada semana hay un reto nuevo con XP bonus. ¡Completa 4 seguidos para ganar el badge Constante!",
            side: "left" as const,
            align: "start" as const,
          },
        },
        {
          element: "#tour-flash",
          popover: {
            title: "Quiz Relámpago ⚡",
            description:
              "Pon a prueba tus conocimientos con preguntas rápidas de todos los módulos. ¡Responde 10 correctas y gana un badge especial!",
            side: "left" as const,
            align: "start" as const,
          },
        },
        {
          element: "#tour-badges",
          popover: {
            title: "Tus Medallas 🏅",
            description:
              "Gana badges al completar módulos, mantener rachas y superar desafíos. ¡Colecciónalos todos!",
            side: "left" as const,
            align: "start" as const,
          },
        },
        {
          element: "#tour-leaderboard",
          popover: {
            title: "Tabla de Posiciones 📊",
            description:
              "Compite con otros usuarios de la plataforma. ¡Sube de posición completando más lecciones y quizzes!",
            side: "top" as const,
            align: "center" as const,
          },
        },
      ],
    });
    d.drive();
  }, []);

  useEffect(() => {
    const seen = localStorage.getItem(TOUR_KEY);
    if (!seen) {
      const timeout = setTimeout(() => {
        startTour();
        localStorage.setItem(TOUR_KEY, "true");
      }, 800);
      return () => clearTimeout(timeout);
    }
  }, [startTour]);

  const handleFlashAnswer = (optionIdx: number) => {
    if (flashSelected !== null) return;
    setFlashSelected(optionIdx);
    if (FLASH_QUIZ[flashIndex].options[optionIdx].correct) {
      setFlashScore((s) => s + 1);
      addFlashQuizCorrect();
    }
  };

  const handleFlashNext = () => {
    if (flashIndex < FLASH_QUIZ.length - 1) {
      setFlashIndex((i) => i + 1);
      setFlashSelected(null);
    } else {
      setFlashFinished(true);
    }
  };

  const resetFlash = () => {
    setFlashOpen(false);
    setFlashIndex(0);
    setFlashSelected(null);
    setFlashScore(0);
    setFlashFinished(false);
  };

  const completedCourses = COURSES.filter(
    (c) => getCourseProgress(c.id) === 100
  ).length;

  return (
    <div className="max-w-7xl mx-auto pb-10 space-y-8">
      {/* Header */}
      <div id="tour-welcome" className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-[var(--olive)] tracking-tight">
            Centro de Aprendizaje
          </h1>
          <p className="text-sm text-[var(--olive-light)] mt-1">
            Aprende a manejar tu negocio como un profesional, paso a paso.
          </p>
        </div>
        <button
          onClick={startTour}
          className="flex items-center gap-2 self-start px-4 py-2 rounded-xl border border-[var(--border)] text-sm font-semibold text-[var(--olive-mid)] hover:bg-white hover:shadow-sm transition"
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="12" r="10" />
            <path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3" />
            <line x1="12" y1="17" x2="12.01" y2="17" />
          </svg>
          ¿Cómo funciona?
        </button>
      </div>

      {/* Main Grid */}
      <div className="grid gap-6 lg:grid-cols-3">
        {/* Left: Course catalog (2/3) */}
        <div className="lg:col-span-2 space-y-6">
          <div id="tour-courses" className="grid gap-4 sm:grid-cols-2">
            {COURSES.map((course) => {
              const pct = getCourseProgress(course.id);
              const completed = getCourseCompletedCount(course.id);
              return (
                <Link key={course.id} href={`/aprendizaje/${course.id}`}>
                  <Card className="p-5 h-full hover:shadow-md transition-shadow cursor-pointer group">
                    <div className="flex items-start gap-3">
                      <div
                        className="flex items-center justify-center w-11 h-11 rounded-xl text-xl shrink-0"
                        style={{ backgroundColor: course.colorBg }}
                      >
                        {course.icon}
                      </div>
                      <div className="flex-1 min-w-0">
                        <h3 className="font-bold text-sm text-[var(--olive)] group-hover:text-[#1DA85A] transition-colors leading-tight">
                          {course.title}
                        </h3>
                        <p className="text-[11px] text-[var(--olive-light)] mt-1 line-clamp-2">
                          {course.description}
                        </p>
                      </div>
                    </div>

                    <div className="mt-4 flex items-center gap-2">
                      <span
                        className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold"
                        style={{
                          backgroundColor: course.colorBg,
                          color: course.color,
                        }}
                      >
                        {course.difficulty}
                      </span>
                      <span className="text-[10px] text-[var(--olive-light)]">
                        {completed}/{course.lessons.length} lecciones
                      </span>
                    </div>

                    <div className="mt-3">
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-[10px] font-semibold text-[var(--olive-mid)]">
                          Progreso
                        </span>
                        <span className="text-[10px] font-bold" style={{ color: course.color }}>
                          {pct}%
                        </span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all duration-500"
                          style={{ width: `${pct}%`, backgroundColor: course.color }}
                        />
                      </div>
                    </div>
                  </Card>
                </Link>
              );
            })}
          </div>

          {/* Leaderboard */}
          <Card id="tour-leaderboard" className="overflow-hidden">
            <div className="border-b border-[var(--border)] p-5">
              <h3 className="font-bold text-sm text-[var(--olive)] flex items-center gap-2">
                📊 Tabla de Posiciones
              </h3>
              <p className="text-[11px] text-[var(--olive-light)] mt-0.5">
                Top 10 usuarios de la plataforma
              </p>
            </div>
            <div className="divide-y divide-[var(--border)]">
              {LEADERBOARD.map((user) => (
                <div
                  key={user.rank}
                  className="flex items-center gap-3 px-5 py-3 hover:bg-slate-50 transition-colors"
                >
                  <span
                    className={`flex items-center justify-center w-7 h-7 rounded-full text-xs font-bold ${
                      user.rank <= 3
                        ? "bg-[var(--lime)] text-[var(--olive)]"
                        : "bg-slate-100 text-[var(--olive-mid)]"
                    }`}
                  >
                    {user.rank}
                  </span>
                  <span className="text-lg">{user.avatar}</span>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-semibold text-[var(--olive)] truncate">
                      {user.name}
                    </p>
                    <p className="text-[10px] text-[var(--olive-light)]">
                      {user.level}
                    </p>
                  </div>
                  <span className="text-xs font-bold text-[var(--olive)]">
                    {user.xp.toLocaleString()} XP
                  </span>
                </div>
              ))}
            </div>
          </Card>
        </div>

        {/* Right: Stats sidebar (1/3) */}
        <div className="space-y-4">
          {/* Level & XP */}
          <Card id="tour-level" className="p-5">
            <div className="text-center">
              <span className="text-4xl">{currentLevel.icon}</span>
              <h3 className="font-bold text-lg text-[var(--olive)] mt-1">
                {currentLevel.name}
              </h3>
              <p className="text-2xl font-extrabold text-[#1DA85A] mt-1">
                {progress.xp.toLocaleString()} XP
              </p>
            </div>
            {nextLevel && (
              <div className="mt-4">
                <div className="flex items-center justify-between text-[10px] text-[var(--olive-light)] mb-1">
                  <span>{currentLevel.name}</span>
                  <span>{nextLevel.name}</span>
                </div>
                <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#1DA85A] transition-all duration-500"
                    style={{ width: `${levelProgress}%` }}
                  />
                </div>
                <p className="text-[10px] text-[var(--olive-light)] mt-1 text-center">
                  {nextLevel.minXp - progress.xp} XP para {nextLevel.name}
                </p>
              </div>
            )}
            <div className="mt-4 pt-3 border-t border-[var(--border)] grid grid-cols-2 gap-3 text-center">
              <div>
                <p className="text-lg font-extrabold text-[var(--olive)]">
                  {progress.completedLessons.length}
                </p>
                <p className="text-[10px] text-[var(--olive-light)]">Lecciones</p>
              </div>
              <div>
                <p className="text-lg font-extrabold text-[var(--olive)]">
                  {completedCourses}
                </p>
                <p className="text-[10px] text-[var(--olive-light)]">Módulos</p>
              </div>
            </div>
          </Card>

          {/* Streak */}
          <Card id="tour-streak" className="p-5">
            <div className="flex items-center gap-3">
              <span className="text-3xl">🔥</span>
              <div>
                <p className="text-2xl font-extrabold text-[var(--olive)]">
                  {progress.streak} días
                </p>
                <p className="text-[11px] text-[var(--olive-light)]">
                  Racha de aprendizaje
                </p>
              </div>
            </div>
            <p className="text-[10px] text-[var(--olive-light)] mt-3">
              {progress.streak >= 7
                ? "¡Increíble! Llevas más de una semana sin parar."
                : progress.streak >= 3
                  ? "¡Vas muy bien! Mantén tu racha diaria."
                  : "Completa una lección cada día para mantener tu racha."}
            </p>
          </Card>

          {/* Weekly Challenge */}
          <Card id="tour-challenge" className="p-5">
            <div className="flex items-center justify-between mb-3">
              <h4 className="font-bold text-xs text-[var(--olive)] flex items-center gap-1">
                🏆 Desafío Semanal
              </h4>
              <span className="text-[10px] font-semibold text-[var(--terracotta)]">
                {WEEKLY_CHALLENGE.daysLeft} días restantes
              </span>
            </div>
            <p className="text-sm font-semibold text-[var(--olive)]">
              {WEEKLY_CHALLENGE.title}
            </p>
            <p className="text-[11px] text-[var(--olive-light)] mt-1">
              {WEEKLY_CHALLENGE.description}
            </p>
            <div className="mt-3">
              <div className="flex items-center justify-between text-[10px] mb-1">
                <span className="text-[var(--olive-mid)] font-semibold">
                  {WEEKLY_CHALLENGE.current}/{WEEKLY_CHALLENGE.target} completadas
                </span>
                <span className="font-bold text-[#1DA85A]">
                  +{WEEKLY_CHALLENGE.xpBonus} XP
                </span>
              </div>
              <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                <div
                  className="h-full rounded-full bg-[var(--lime)] transition-all"
                  style={{
                    width: `${(WEEKLY_CHALLENGE.current / WEEKLY_CHALLENGE.target) * 100}%`,
                  }}
                />
              </div>
            </div>
          </Card>

          {/* Flash Quiz */}
          <Card id="tour-flash" className="p-5">
            <h4 className="font-bold text-xs text-[var(--olive)] flex items-center gap-1 mb-2">
              ⚡ Quiz Relámpago
            </h4>
            <p className="text-[11px] text-[var(--olive-light)]">
              5 preguntas rápidas de todos los módulos. ¿Cuántas puedes
              responder?
            </p>
            <button
              onClick={() => {
                resetFlash();
                setFlashOpen(true);
              }}
              className="mt-3 w-full flex items-center justify-center gap-2 bg-[#FF5733] text-white text-xs font-bold h-9 rounded-xl transition hover:opacity-90 active:scale-[0.98]"
            >
              ⚡ Iniciar Quiz
            </button>
            <p className="text-[10px] text-[var(--olive-light)] mt-2 text-center">
              Correctas acumuladas: {progress.flashQuizCorrect}
            </p>
          </Card>

          {/* Badges */}
          <Card id="tour-badges" className="p-5">
            <h4 className="font-bold text-xs text-[var(--olive)] mb-3 flex items-center gap-1">
              🏅 Medallas
            </h4>
            <div className="grid grid-cols-4 gap-2">
              {BADGES.map((badge) => {
                const earned = progress.earnedBadges.includes(badge.id);
                return (
                  <div
                    key={badge.id}
                    className="flex flex-col items-center gap-1"
                    title={`${badge.name}: ${badge.description}`}
                  >
                    <span
                      className={`text-2xl ${earned ? "" : "grayscale opacity-30"}`}
                    >
                      {badge.icon}
                    </span>
                    <span
                      className={`text-[8px] text-center leading-tight font-semibold ${
                        earned ? "text-[var(--olive)]" : "text-[var(--olive-light)]"
                      }`}
                    >
                      {badge.name}
                    </span>
                  </div>
                );
              })}
            </div>
            <p className="text-[10px] text-[var(--olive-light)] mt-3 text-center">
              {progress.earnedBadges.length} de {BADGES.length} desbloqueadas
            </p>
          </Card>
        </div>
      </div>

      {/* Flash Quiz Modal */}
      {flashOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-lg bg-white rounded-2xl shadow-2xl overflow-hidden">
            <div className="bg-[#FF5733] px-6 py-4 flex items-center justify-between">
              <h3 className="text-white font-bold text-sm flex items-center gap-2">
                ⚡ Quiz Relámpago
              </h3>
              <button
                onClick={resetFlash}
                className="text-white/80 hover:text-white text-xl leading-none"
              >
                ×
              </button>
            </div>

            {!flashFinished ? (
              <div className="p-6">
                <div className="flex items-center justify-between mb-4">
                  <span className="text-[11px] font-semibold text-[var(--olive-light)]">
                    Pregunta {flashIndex + 1} de {FLASH_QUIZ.length}
                  </span>
                  <span className="text-[11px] font-bold text-[#1DA85A]">
                    {flashScore} correctas
                  </span>
                </div>

                <p className="text-sm font-semibold text-[var(--olive)] mb-4">
                  {FLASH_QUIZ[flashIndex].question}
                </p>

                <div className="space-y-2">
                  {FLASH_QUIZ[flashIndex].options.map((opt, oi) => {
                    let optClass =
                      "border border-[var(--border)] text-[var(--olive-mid)] hover:border-[#1DA85A] hover:bg-[#E8F8EF]";
                    if (flashSelected !== null) {
                      if (opt.correct) {
                        optClass = "border-2 border-[#1DA85A] bg-[#E8F8EF] text-[#1DA85A]";
                      } else if (oi === flashSelected && !opt.correct) {
                        optClass = "border-2 border-[#FF5733] bg-[#FEF2F2] text-[#FF5733]";
                      } else {
                        optClass = "border border-slate-200 text-slate-400";
                      }
                    }
                    return (
                      <button
                        key={oi}
                        onClick={() => handleFlashAnswer(oi)}
                        disabled={flashSelected !== null}
                        className={`w-full text-left px-4 py-3 rounded-xl text-xs font-semibold transition ${optClass}`}
                      >
                        {opt.text}
                      </button>
                    );
                  })}
                </div>

                {flashSelected !== null && (
                  <div className="mt-4 p-3 rounded-xl bg-slate-50 text-[11px] text-[var(--olive-mid)]">
                    {FLASH_QUIZ[flashIndex].explanation}
                  </div>
                )}

                {flashSelected !== null && (
                  <button
                    onClick={handleFlashNext}
                    className="mt-4 w-full bg-[var(--olive)] text-white text-xs font-bold h-10 rounded-xl transition hover:opacity-90"
                  >
                    {flashIndex < FLASH_QUIZ.length - 1
                      ? "Siguiente pregunta"
                      : "Ver resultados"}
                  </button>
                )}
              </div>
            ) : (
              <div className="p-6 text-center">
                <span className="text-5xl">
                  {flashScore === FLASH_QUIZ.length
                    ? "🏆"
                    : flashScore >= 3
                      ? "🎉"
                      : "💪"}
                </span>
                <h4 className="mt-3 font-bold text-lg text-[var(--olive)]">
                  {flashScore === FLASH_QUIZ.length
                    ? "¡Perfecto!"
                    : flashScore >= 3
                      ? "¡Muy bien!"
                      : "¡Sigue practicando!"}
                </h4>
                <p className="text-sm text-[var(--olive-mid)] mt-1">
                  Respondiste correctamente{" "}
                  <span className="font-bold text-[#1DA85A]">{flashScore}</span>{" "}
                  de {FLASH_QUIZ.length} preguntas
                </p>
                <button
                  onClick={resetFlash}
                  className="mt-6 bg-[var(--olive)] text-white text-xs font-bold px-6 h-10 rounded-xl transition hover:opacity-90"
                >
                  Cerrar
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default function AprendizajePage() {
  return (
    <LearningProvider>
      <AprendizajeContent />
    </LearningProvider>
  );
}

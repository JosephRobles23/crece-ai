"use client";

import { createContext, useContext, useState, useEffect, useCallback, type ReactNode } from "react";
import { COURSES, USER_LEVELS, BADGES, type Badge } from "@/data/learning-mock-data";

interface LearningProgress {
  completedLessons: string[];
  xp: number;
  streak: number;
  lastActivityDate: string | null;
  earnedBadges: string[];
  flashQuizCorrect: number;
  challengesCompleted: number;
  consecutiveChallenges: number;
}

interface LearningContextValue {
  progress: LearningProgress;
  currentLevel: { name: string; icon: string; minXp: number };
  nextLevel: { name: string; icon: string; minXp: number } | null;
  levelProgress: number;
  totalLessons: number;
  completeLesson: (lessonId: string, xpEarned: number) => void;
  isLessonCompleted: (lessonId: string) => boolean;
  getCourseProgress: (courseId: string) => number;
  getCourseCompletedCount: (courseId: string) => number;
  addFlashQuizCorrect: () => void;
  completeChallengeProgress: () => void;
  resetProgress: () => void;
}

const STORAGE_KEY = "krece-learning-progress";

const defaultProgress: LearningProgress = {
  completedLessons: [],
  xp: 0,
  streak: 0,
  lastActivityDate: null,
  earnedBadges: [],
  flashQuizCorrect: 0,
  challengesCompleted: 0,
  consecutiveChallenges: 0,
};

const LearningContext = createContext<LearningContextValue | null>(null);

function loadProgress(): LearningProgress {
  if (typeof window === "undefined") return defaultProgress;
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (!stored) return defaultProgress;
    return { ...defaultProgress, ...JSON.parse(stored) };
  } catch {
    return defaultProgress;
  }
}

function saveProgress(progress: LearningProgress) {
  if (typeof window === "undefined") return;
  localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
}

function getLevel(xp: number) {
  let level = USER_LEVELS[0];
  for (const l of USER_LEVELS) {
    if (xp >= l.minXp) level = l;
  }
  return level;
}

function getNextLevel(xp: number) {
  for (const l of USER_LEVELS) {
    if (l.minXp > xp) return l;
  }
  return null;
}

function checkNewBadges(progress: LearningProgress): string[] {
  const newBadges: string[] = [];

  for (const badge of BADGES) {
    if (progress.earnedBadges.includes(badge.id)) continue;

    if (badge.id === "b-first" && progress.completedLessons.length >= 1) {
      newBadges.push(badge.id);
    }
    if (badge.id === "b-streak3" && progress.streak >= 3) {
      newBadges.push(badge.id);
    }
    if (badge.id === "b-streak7" && progress.streak >= 7) {
      newBadges.push(badge.id);
    }
    if (badge.id === "b-constante" && progress.consecutiveChallenges >= 4) {
      newBadges.push(badge.id);
    }
    if (badge.id === "b-quiz-master" && progress.flashQuizCorrect >= 10) {
      newBadges.push(badge.id);
    }

    if (badge.courseId) {
      const course = COURSES.find((c) => c.id === badge.courseId);
      if (course) {
        const allDone = course.lessons.every((l) =>
          progress.completedLessons.includes(l.id)
        );
        if (allDone) newBadges.push(badge.id);
      }
    }

    if (badge.id === "b-all-clear") {
      const allCoursesDone = COURSES.every((course) =>
        course.lessons.every((l) => progress.completedLessons.includes(l.id))
      );
      if (allCoursesDone) newBadges.push(badge.id);
    }
  }

  return newBadges;
}

function updateStreak(progress: LearningProgress): LearningProgress {
  const today = new Date().toISOString().split("T")[0];
  if (progress.lastActivityDate === today) return progress;

  const yesterday = new Date(Date.now() - 86400000).toISOString().split("T")[0];
  const newStreak =
    progress.lastActivityDate === yesterday ? progress.streak + 1 : 1;

  return { ...progress, streak: newStreak, lastActivityDate: today };
}

export function LearningProvider({ children }: { children: ReactNode }) {
  const [progress, setProgress] = useState<LearningProgress>(defaultProgress);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    setProgress(loadProgress());
    setLoaded(true);
  }, []);

  useEffect(() => {
    if (loaded) saveProgress(progress);
  }, [progress, loaded]);

  const totalLessons = COURSES.reduce((sum, c) => sum + c.lessons.length, 0);

  const completeLesson = useCallback(
    (lessonId: string, xpEarned: number) => {
      setProgress((prev) => {
        if (prev.completedLessons.includes(lessonId)) return prev;

        let updated: LearningProgress = {
          ...prev,
          completedLessons: [...prev.completedLessons, lessonId],
          xp: prev.xp + xpEarned,
        };

        updated = updateStreak(updated);
        const newBadges = checkNewBadges(updated);
        if (newBadges.length > 0) {
          updated = {
            ...updated,
            earnedBadges: [...updated.earnedBadges, ...newBadges],
            xp: updated.xp + newBadges.length * 100,
          };
        }

        return updated;
      });
    },
    []
  );

  const isLessonCompleted = useCallback(
    (lessonId: string) => progress.completedLessons.includes(lessonId),
    [progress.completedLessons]
  );

  const getCourseProgress = useCallback(
    (courseId: string) => {
      const course = COURSES.find((c) => c.id === courseId);
      if (!course) return 0;
      const completed = course.lessons.filter((l) =>
        progress.completedLessons.includes(l.id)
      ).length;
      return Math.round((completed / course.lessons.length) * 100);
    },
    [progress.completedLessons]
  );

  const getCourseCompletedCount = useCallback(
    (courseId: string) => {
      const course = COURSES.find((c) => c.id === courseId);
      if (!course) return 0;
      return course.lessons.filter((l) =>
        progress.completedLessons.includes(l.id)
      ).length;
    },
    [progress.completedLessons]
  );

  const addFlashQuizCorrect = useCallback(() => {
    setProgress((prev) => {
      const updated = { ...prev, flashQuizCorrect: prev.flashQuizCorrect + 1 };
      const newBadges = checkNewBadges(updated);
      if (newBadges.length > 0) {
        return {
          ...updated,
          earnedBadges: [...updated.earnedBadges, ...newBadges],
          xp: updated.xp + newBadges.length * 100,
        };
      }
      return updated;
    });
  }, []);

  const completeChallengeProgress = useCallback(() => {
    setProgress((prev) => {
      const updated = {
        ...prev,
        challengesCompleted: prev.challengesCompleted + 1,
        consecutiveChallenges: prev.consecutiveChallenges + 1,
      };
      const newBadges = checkNewBadges(updated);
      if (newBadges.length > 0) {
        return {
          ...updated,
          earnedBadges: [...updated.earnedBadges, ...newBadges],
          xp: updated.xp + newBadges.length * 100,
        };
      }
      return updated;
    });
  }, []);

  const resetProgress = useCallback(() => {
    setProgress(defaultProgress);
    localStorage.removeItem(STORAGE_KEY);
  }, []);

  const currentLevel = getLevel(progress.xp);
  const nextLevel = getNextLevel(progress.xp);
  const levelProgress = nextLevel
    ? ((progress.xp - currentLevel.minXp) / (nextLevel.minXp - currentLevel.minXp)) * 100
    : 100;

  return (
    <LearningContext.Provider
      value={{
        progress,
        currentLevel,
        nextLevel,
        levelProgress,
        totalLessons,
        completeLesson,
        isLessonCompleted,
        getCourseProgress,
        getCourseCompletedCount,
        addFlashQuizCorrect,
        completeChallengeProgress,
        resetProgress,
      }}
    >
      {children}
    </LearningContext.Provider>
  );
}

export function useLearning() {
  const ctx = useContext(LearningContext);
  if (!ctx) throw new Error("useLearning must be used within LearningProvider");
  return ctx;
}

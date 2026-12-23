import type {
  Difficulty,
  ProblemStatus,
  ProgrammingLanguage,
} from '@shared/contracts/coding-problems';

export const DIFFICULTY_LABELS: Record<Difficulty, string> = {
  easy: 'Easy',
  medium: 'Medium',
  hard: 'Hard',
};

export const DIFFICULTY_BADGE: Record<Difficulty, 'success' | 'warning' | 'destructive'> = {
  easy: 'success',
  medium: 'warning',
  hard: 'destructive',
};

export const STATUS_LABELS: Record<ProblemStatus, string> = {
  todo: 'To do',
  attempted: 'Attempted',
  solved: 'Solved',
};

export const LANGUAGE_LABELS: Record<ProgrammingLanguage, string> = {
  typescript: 'TypeScript',
  javascript: 'JavaScript',
  python: 'Python',
  java: 'Java',
  cpp: 'C++',
  go: 'Go',
  csharp: 'C#',
  rust: 'Rust',
};

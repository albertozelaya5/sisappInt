import { z } from 'zod';

/** `general` is the assistant context used outside a specific module (dashboard, history, settings). */
export const MODULE_IDS = [
  'general',
  'coding',
  'screen-analyzer',
  'behavioral',
  'system-design',
  'phone-screen',
] as const;

export const moduleIdSchema = z.enum(MODULE_IDS);
export type ModuleId = z.infer<typeof moduleIdSchema>;

export interface ModuleDefinition {
  id: ModuleId;
  label: string;
  path: string;
  summary: string;
  /** Prompts shown as one-click starters; they prefill the assistant composer. */
  starters: readonly string[];
}

export const MODULES: Readonly<Record<ModuleId, ModuleDefinition>> = {
  general: {
    id: 'general',
    label: 'General',
    path: '/',
    summary: 'Plan your preparation and ask anything about interviewing.',
    starters: [
      'Make me a 2-week interview preparation plan for a mid-level frontend role.',
      'What should I practice first if my weakest area is system design?',
    ],
  },
  coding: {
    id: 'coding',
    label: 'Coding Assistant',
    path: '/coding',
    summary: 'Work through algorithm problems, get hints and complexity reviews.',
    starters: [
      'Give me a medium array problem. Wait for my approach before showing any solution.',
      'Explain the sliding window technique with a small TypeScript example.',
      'Review this solution for correctness and time/space complexity:\n\n```ts\n\n```',
    ],
  },
  'screen-analyzer': {
    id: 'screen-analyzer',
    label: 'Screen Analyzer',
    path: '/screen-analyzer',
    summary: 'Paste a problem statement or error and get it broken down step by step.',
    starters: [
      'Break this problem statement into inputs, constraints, edge cases and a plan:\n\n',
      'Explain what this error means and how I would debug it:\n\n',
    ],
  },
  behavioral: {
    id: 'behavioral',
    label: 'Behavioral Interviews',
    path: '/behavioral',
    summary: 'Practice STAR answers and get structured feedback.',
    starters: [
      'Ask me a behavioral question about handling conflict, then grade my STAR answer.',
      'Help me turn this project into a strong STAR story:\n\n',
    ],
  },
  'system-design': {
    id: 'system-design',
    label: 'System Design',
    path: '/system-design',
    summary: 'Run design mocks and stress-test your architecture decisions.',
    starters: [
      'Run a system design mock with me: design a URL shortener. Ask clarifying questions first.',
      'Critique this architecture for scalability and failure modes:\n\n',
    ],
  },
  'phone-screen': {
    id: 'phone-screen',
    label: 'Phone Screen Simulator',
    path: '/phone-screen',
    summary: 'Rehearse recruiter and technical phone screens.',
    starters: [
      'Act as a recruiter running a 15-minute phone screen for a frontend developer role.',
      'Ask me rapid-fire JavaScript fundamentals questions, one at a time.',
    ],
  },
};

/** Modules that have their own page (everything except `general`). */
export const PRACTICE_MODULE_IDS = MODULE_IDS.filter(
  (id): id is Exclude<ModuleId, 'general'> => id !== 'general',
);

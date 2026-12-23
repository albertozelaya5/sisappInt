import { z } from 'zod';
import { BEHAVIORAL_COMPETENCIES } from './interview-sessions';

export const BEHAVIORAL_QUESTION_DIFFICULTIES = ['beginner', 'intermediate', 'advanced'] as const;
export const behavioralQuestionDifficultySchema = z.enum(BEHAVIORAL_QUESTION_DIFFICULTIES);
export type BehavioralQuestionDifficulty = z.infer<typeof behavioralQuestionDifficultySchema>;

/** A question from the static bank, tagged with competency and difficulty. */
export const behavioralQuestionSchema = z.strictObject({
  id: z.string().trim().min(1).max(64),
  question: z.string().trim().min(1).max(500),
  competency: z.enum(BEHAVIORAL_COMPETENCIES),
  difficulty: behavioralQuestionDifficultySchema,
  /** STAR tips the editor shows (situation → result). */
  hints: z.array(z.string().trim().min(1).max(200)).max(6).default([]),
});
export type BehavioralQuestion = z.infer<typeof behavioralQuestionSchema>;

/** Questions grouped by competency for the picker's filters. */
export function questionsByCompetency(): Record<
  (typeof BEHAVIORAL_COMPETENCIES)[number],
  BehavioralQuestion[]
> {
  const groups = new Map<string, BehavioralQuestion[]>(BEHAVIORAL_COMPETENCIES.map((c) => [c, []]));
  for (const question of BEHAVIORAL_QUESTIONS) {
    const group = groups.get(question.competency);
    if (group) group.push(question);
  }
  return Object.fromEntries(groups) as Record<
    (typeof BEHAVIORAL_COMPETENCIES)[number],
    BehavioralQuestion[]
  >;
}

/** Questions of one difficulty. */
export function questionsByDifficulty(
  difficulty: BehavioralQuestionDifficulty,
): BehavioralQuestion[] {
  return BEHAVIORAL_QUESTIONS.filter((question) => question.difficulty === difficulty);
}

/** Picks one question; `exclude` keeps the picker from repeating (empty list = any). */
export function randomQuestion(
  options: {
    competency?: (typeof BEHAVIORAL_COMPETENCIES)[number];
    difficulty?: BehavioralQuestionDifficulty;
    exclude?: string[];
  } = {},
): BehavioralQuestion | null {
  const excluded = new Set(options.exclude ?? []);
  const candidates = BEHAVIORAL_QUESTIONS.filter(
    (question) =>
      (!options.competency || question.competency === options.competency) &&
      (!options.difficulty || question.difficulty === options.difficulty) &&
      !excluded.has(question.id),
  );
  if (candidates.length === 0) return null;
  const pick = candidates[Math.floor(Math.random() * candidates.length)];
  return pick ?? null;
}

export const BEHAVIORAL_QUESTIONS: readonly BehavioralQuestion[] = [
  {
    id: 'bq-leadership-01',
    question: 'Describe a time you had to motivate a team that was underperforming.',
    competency: 'leadership',
    difficulty: 'intermediate',
    hints: [
      'What was the state of the team before?',
      'What did you do differently from what the team expected?',
    ],
  },
  {
    id: 'bq-leadership-02',
    question:
      'Tell me about a time you delegated critical work and it went wrong — what did you learn?',
    competency: 'leadership',
    difficulty: 'intermediate',
    hints: ['Which decision did you make?', 'What was the impact, and how did you recover?'],
  },
  {
    id: 'bq-leadership-03',
    question: 'Describe how you set direction and motivated your team during a crisis.',
    competency: 'leadership',
    difficulty: 'advanced',
    hints: ['How did the team see the situation?', 'Which one decision changed the momentum?'],
  },
  {
    id: 'bq-leadership-04',
    question: 'How did you lead a project where a key team member quit mid-way?',
    competency: 'leadership',
    difficulty: 'advanced',
    hints: ['What did you do in the first week?', 'How did you reassign the work?'],
  },
  {
    id: 'bq-leadership-05',
    question:
      'Tell me about a time you empowerment a less experienced teammate, and what happened after.',
    competency: 'leadership',
    difficulty: 'beginner',
    hints: ['How did you decide what to delegate?', 'How did you check it went well?'],
  },
  {
    id: 'bq-teamwork-01',
    question:
      'Describe a situation where you had to collaborate closely with people you disagreed with.',
    competency: 'teamwork',
    difficulty: 'intermediate',
    hints: ['What was the disagreement about?', 'How did you find common ground?'],
  },
  {
    id: 'bq-teamwork-02',
    question: 'Tell me about a time you had to convince a teammate that changed your approach.',
    competency: 'teamwork',
    difficulty: 'beginner',
    hints: ['What evidence did you use?', 'How did you make the teammate hear you?'],
  },
  {
    id: 'bq-teamwork-03',
    question: 'How did you build trust with a brand-new teammate?',
    competency: 'teamwork',
    difficulty: 'beginner',
    hints: ['Small actions over time?', 'What made the teammate feel safe?'],
  },
  {
    id: 'bq-teamwork-04',
    question: 'Describe how you worked with a remote or distributed team.',
    competency: 'teamwork',
    difficulty: 'intermediate',
    hints: ['What coordination did you build?', 'What kept everyone aligned?'],
  },
  {
    id: 'bq-teamwork-05',
    question: 'What did you do when a teammate’s workload piled up and you were already behind?',
    competency: 'teamwork',
    difficulty: 'advanced',
    hints: ['What did you check with whom?', 'How did you decide what to hand off?'],
  },
  {
    id: 'bq-conflict-01',
    question: 'Describe a time you resolved a disagreement with a peer or teammate.',
    competency: 'conflict',
    difficulty: 'intermediate',
    hints: ['How did the disagreement start?', 'What did you do first — listen or respond?'],
  },
  {
    id: 'bq-conflict-02',
    question: 'Tell me about a time you dealt with a customer complaint under pressure.',
    competency: 'conflict',
    difficulty: 'advanced',
    hints: ['Who complained and why?', 'What did you do — and what could you have done better?'],
  },
  {
    id: 'bq-conflict-03',
    question: 'How did you handle receiving critical feedback on your work?',
    competency: 'conflict',
    difficulty: 'beginner',
    hints: ['Did you ask clarifying questions?', 'How did you change after the feedback?'],
  },
  {
    id: 'bq-conflict-04',
    question: 'Describe a time you defused a tense situation in the team.',
    competency: 'conflict',
    difficulty: 'intermediate',
    hints: ['What escalated it?', 'What action lowered the tension?'],
  },
  {
    id: 'bq-problem-solving-01',
    question: 'Describe a time you identified and fixed a process problem in your team.',
    competency: 'problem-solving',
    difficulty: 'intermediate',
    hints: [
      'What evidence convinced you it was a problem?',
      'How did you fix it without breaking anything?',
    ],
  },
  {
    id: 'bq-problem-solving-02',
    question: 'Tell me about a complex problem you solved under pressure — with what outcome?',
    competency: 'problem-solving',
    difficulty: 'advanced',
    hints: ['What made it complex?', 'Which tool or method did you use?'],
  },
  {
    id: 'bq-problem-solving-03',
    question: 'Describe a time you used data or measurements to make an important decision.',
    competency: 'problem-solving',
    difficulty: 'intermediate',
    hints: ['How did you collect the data?', 'What did the decision change?'],
  },
  {
    id: 'bq-problem-solving-04',
    question: 'How did you approach a problem with no clear solution?',
    competency: 'problem-solving',
    difficulty: 'advanced',
    hints: ['How did you narrow the space of options?', 'What did you try first?'],
  },
  {
    id: 'bq-problem-solving-05',
    question: 'Tell me about a time you analyzed a situation and chose between two solutions.',
    competency: 'problem-solving',
    difficulty: 'intermediate',
    hints: ['What criteria did you weigh?', 'How did you verify the choice?'],
  },
  {
    id: 'bq-adaptability-01',
    question: 'How did you adapt when your project was reprioritized mid-stream?',
    competency: 'adaptability',
    difficulty: 'intermediate',
    hints: ['What changed?', 'What did you keep from the previous plan?'],
  },
  {
    id: 'bq-adaptability-02',
    question: 'Tell me about a time you had to learn a new skill or tool quickly.',
    competency: 'adaptability',
    difficulty: 'advanced',
    hints: ['What was your learning path?', 'What did you start doing first?'],
  },
  {
    id: 'bq-adaptability-03',
    question: 'Describe a situation where you changed your approach mid-project — why?',
    competency: 'adaptability',
    difficulty: 'advanced',
    hints: ['What triggered the change?', 'What did the team learn from it?'],
  },
  {
    id: 'bq-adaptability-04',
    question: 'Tell me about a major change in your role and how you adapted.',
    competency: 'adaptability',
    difficulty: 'intermediate',
    hints: ['What was different after the change?', 'What stayed the same?'],
  },
  {
    id: 'bq-ownership-01',
    question: 'Tell me about a time you owned a problem that wasn’t strictly your responsibility.',
    competency: 'ownership',
    difficulty: 'advanced',
    hints: ['What made you take ownership?', 'How did you coordinate with the owner?'],
  },
  {
    id: 'bq-ownership-02',
    question: 'Describe a time you made a mistake and took responsibility without blaming others.',
    competency: 'ownership',
    difficulty: 'intermediate',
    hints: ['What went wrong?', 'What did you change so it didn’t recur?'],
  },
  {
    id: 'bq-ownership-03',
    question: 'What did you do when you spotted a systemic issue the team ignored?',
    competency: 'ownership',
    difficulty: 'advanced',
    hints: ['How did you prove it was an issue?', 'What was the outcome of fixing it?'],
  },
  {
    id: 'bq-ownership-04',
    question: 'Tell me about a time you went beyond the task scope to deliver better results.',
    competency: 'ownership',
    difficulty: 'intermediate',
    hints: ['What beyond the ask did you do?', 'Who benefited, and how do you know?'],
  },
  {
    id: 'bq-communication-01',
    question:
      'Describe a time you had to explain a complex concept to a non-technical stakeholder.',
    competency: 'communication',
    difficulty: 'intermediate',
    hints: ['What was the confusion?', 'What visual or analogy did you use?'],
  },
  {
    id: 'bq-communication-02',
    question: 'Tell me about a time you had to say no to a request and explain why.',
    competency: 'communication',
    difficulty: 'intermediate',
    hints: ['How did you explain the trade-off?', 'What alternative did you offer?'],
  },
  {
    id: 'bq-communication-03',
    question: 'How do you keep stakeholders informed of progress and risks?',
    competency: 'communication',
    difficulty: 'beginner',
    hints: ['What channels and cadence?', 'How do you flag problems early?'],
  },
  {
    id: 'bq-communication-04',
    question: 'Describe a time you had to present bad news to a stakeholder.',
    competency: 'communication',
    difficulty: 'advanced',
    hints: ['How did you frame it?', 'What did the stakeholder decide after?'],
  },
  {
    id: 'bq-decision-making-01',
    question: 'Describe a decision you made with incomplete data — how did you proceed?',
    competency: 'decision-making',
    difficulty: 'intermediate',
    hints: ['What did you know and what didn’t you know?', 'How did you hedge?'],
  },
  {
    id: 'bq-decision-making-02',
    question: 'Tell me about a time you reversed a decision after new evidence arrived.',
    competency: 'decision-making',
    difficulty: 'advanced',
    hints: ['What new evidence changed it?', 'How did you communicate the reversal?'],
  },
  {
    id: 'bq-decision-making-03',
    question: 'How do you evaluate trade-offs between speed and quality?',
    competency: 'decision-making',
    difficulty: 'intermediate',
    hints: ['What criteria do you use?', 'Give me an example.'],
  },
  {
    id: 'bq-decision-making-04',
    question: 'Describe a high-stakes decision that had lasting consequences — and how you chose.',
    competency: 'decision-making',
    difficulty: 'advanced',
    hints: ['What alternatives did you weigh?', 'What were the risks if you failed?'],
  },
];

export const behavioralQuestionsSchema = z.array(behavioralQuestionSchema);

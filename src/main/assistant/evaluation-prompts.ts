import type { AiCompletionRequest } from '@shared/contracts/ai';
import type { BehavioralAnswer } from '@shared/contracts/interview-sessions';
import { z } from 'zod';

/** What the model is asked to produce for one STAR review. */
export const behavioralReviewOutputSchema = z.strictObject({
  situation: z.number().int().min(1).max(5).describe('Situation: 1–5'),
  task: z.number().int().min(1).max(5).describe('Task: 1–5'),
  action: z.number().int().min(1).max(5).describe('Action: 1–5'),
  result: z.number().int().min(1).max(5).describe('Result: 1–5'),
  summary: z.string().min(20).max(2_000),
  missing: z.array(z.string().min(1).max(200)).max(20),
  strongerVersion: z.string().min(50).max(6_000),
});
export type BehavioralReviewOutput = z.infer<typeof behavioralReviewOutputSchema>;

/** Request for a STAR answer review: the question, competency and the four parts. */
export function buildAnswerReviewPrompt(input: {
  question: string;
  competency: string;
  answer: BehavioralAnswer;
}): AiCompletionRequest {
  const answerText = [
    ['Situation (S)', input.answer.situation],
    ['Task (T)', input.answer.task],
    ['Action (A)', input.answer.action],
    ['Result (R)', input.answer.result],
  ]
    .map(([label, text]) => `${label}: ${text}`)
    .join('\n\n');

  return {
    system: `You are a senior interviewer reviewing a STAR answer for strength and clarity.
Be critical but constructive. Rate each STAR part on its own, then summarize.
Rules:
- Do not invent facts, achievements or structure the user didn't actually say.
- Suggest real improvements: sharper actions, measurable results, clearer structure.
- \`missing\` lists concrete gaps that would make the answer stronger, if any.
- \`strongerVersion\` keeps only what the user actually said, rewritten with stronger structure and action language.`,
    messages: [
      {
        role: 'user',
        content: `Behavioral question: "${input.question}"\nCompetency: ${input.competency}\n\nThe user answered in their own words. Rate it and suggest improvements.\n\n${answerText}`,
      },
    ],
  };
}

import { MODULES } from '@shared/contracts/modules';

/** Analysis modes for the Screen Analyzer. */
export const SCREEN_ANALYSIS_MODES = [
  'explain',
  'analyze-code',
  'identify-bugs',
  'explain-error',
  'evaluate-answer',
  'suggest-improvements',
  'study-concepts',
] as const;

export type ScreenAnalysisMode = (typeof SCREEN_ANALYSIS_MODES)[number];

export const SCREEN_ANALYSIS_MODE_LABELS: Record<ScreenAnalysisMode, string> = {
  explain: 'Explain a concept',
  'analyze-code': 'Analyze a code snippet',
  'identify-bugs': 'Identify bugs',
  'explain-error': 'Explain an error message',
  'evaluate-answer': 'Evaluate a candidate answer',
  'suggest-improvements': 'Suggest improvements',
  'study-concepts': 'Suggest concepts to study',
};

const MODULE = MODULES['screen-analyzer'];

/** Contextual prompt per analysis mode (docs/PHASE-4-PLAN.md M6). */
export function buildAnalysisPrompt(mode: ScreenAnalysisMode, text: string): string {
  const subject = text.trim();
  const instruction =
    mode === 'explain'
      ? `Explain the key concepts behind this material clearly:
- What it is and why it matters.
- How it works, step by step.
- When to use it, and when not.
Give me a concise summary, then a slightly deeper version if useful.`
      : mode === 'analyze-code'
        ? `Analyze this code snippet:
- Read it carefully; note what it does, its structure, and its complexity.
- Check for correctness issues, edge cases and assumptions.
- Explain the important parts in plain language.
Output: 1) What it does (summary), 2) Complexity analysis, 3) Observations (bugs, edge cases, assumptions), 4) Suggested refactors (brief, without rewriting it yet).`
        : mode === 'identify-bugs'
          ? `Look for real bugs in this code snippet:
- Logic bugs, off-by-one errors, null handling, race conditions.
- Anything that would fail or misbehave.
For each bug: where, what it does, and how to fix it (a concrete suggestion, not just "it's wrong"). If there are none, say so clearly.`
          : mode === 'explain-error'
            ? `I have this error or error message. Explain:
- What it means (the underlying cause).
- Where it usually comes from (likely code patterns or configs).
- How to fix or avoid it. Give a short concrete example of the fix when applicable.`
            : mode === 'evaluate-answer'
              ? `You answered this question: "${subject}". Evaluate it as an interviewer would:
- Is the answer correct and complete?
- Is it clear and well-structured?
- What are the main gaps or weak points?
- What would make it stronger?
Be specific; do not invent facts. If the answer is wrong, explain why and give the correct reasoning.`
              : mode === 'suggest-improvements'
                ? `I’m working on this code. Suggest improvements:
- Alternative designs or implementations.
- Performance optimizations where they matter.
- Readability and maintainability ideas.
Keep suggestions concrete and explain the trade-offs of the top 2–3 options.`
                : `Given this topic/question ("${subject}"), list:
1. The concepts I should master (in order of priority).
2. Questions to ask myself to test my understanding.
3. Resources to learn them from (docs/tutorials, patterns).
Keep it focused: 5–10 key concepts.`;

  return `${MODULE.starters[0] ?? ''}${instruction}

Here is the material to analyze:
"""
${subject}
"""`;
}

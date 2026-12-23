import type { BehavioralAnswer } from '@shared/contracts/interview-sessions';
import type { BehavioralQuestion } from '@shared/contracts/behavioral-questions';

/** Parts of the STAR method, with the UI labels and character limits used by the editor. */
export const STAR_PARTS = [
  { key: 'situation', label: 'Situation (S)', limit: 4_000 },
  { key: 'task', label: 'Task (T)', limit: 4_000 },
  { key: 'action', label: 'Action (A)', limit: 4_000 },
  { key: 'result', label: 'Result (R)', limit: 4_000 },
] as const;

export type StarPartKey = (typeof STAR_PARTS)[number]['key'];

export interface BehavioralScoreState {
  situation: number | null;
  task: number | null;
  action: number | null;
  result: number | null;
}

/** Per-part typing in the STAR editor. */
export type BehavioralEditorCompetency = BehavioralQuestion['competency'];

export interface BehavioralEditorState {
  question: string;
  competency: BehavioralEditorCompetency;
  situation: string;
  task: string;
  action: string;
  result: string;
  scores: BehavioralScoreState;
  durationSeconds: number | null;
}

export function emptyEditorState(question = ''): BehavioralEditorState {
  return {
    question,
    competency: 'other',
    situation: '',
    task: '',
    action: '',
    result: '',
    scores: { situation: null, task: null, action: null, result: null },
    durationSeconds: null,
  };
}

export function editorFromAnswer(
  answer: Pick<BehavioralAnswer, 'question' | 'competency'>,
): BehavioralEditorState {
  return {
    ...emptyEditorState(answer.question),
    competency: answer.competency,
  };
}

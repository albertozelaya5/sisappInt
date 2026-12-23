export const COMPETENCY_LABELS: Record<string, string> = {
  leadership: 'Leadership',
  teamwork: 'Teamwork',
  conflict: 'Conflict resolution',
  'problem-solving': 'Problem solving',
  adaptability: 'Adaptability',
  ownership: 'Ownership',
  communication: 'Communication',
  'decision-making': 'Decision making',
  other: 'Other',
};

export function competencyLabel(competency: string): string {
  return COMPETENCY_LABELS[competency] ?? competency;
}

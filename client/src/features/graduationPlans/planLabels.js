import { labelFor } from '../../constants/labels';

/** "Winter 2026/2027" */
export const termName = (term) => (term ? `${labelFor(term.season)} ${term.academicYear}` : '—');

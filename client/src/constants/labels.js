// Display labels for enum values. Never hard-code status text in a component: use labelFor().

const OVERRIDES = {
  // roles
  STUDENT: 'Student',
  ADVISOR: 'Advisor',
  COORDINATOR: 'Coordinator',
  ADMIN: 'Administrator',
  // student types
  NORMAL: 'Normal Student',
  ADVISING: 'Advising Student',
  // majors / course types
  CS: 'CS',
  DMET: 'DMET',
  HUMA: 'Humanities',
  // advising reasons
  MORE_THAN_TWO_FAILED: 'More than two failed courses',
  UNATTENDED_COURSES: 'Unattended courses',
  UNDECLARED_MAJOR: 'Undeclared CS or DMET major',
  TRANSFER: 'Transfer',
  // result periods
  FIRST_MAKEUP: 'First makeup',
  SECOND_MAKEUP: 'Second makeup',
  // days
  SAT: 'Saturday',
  SUN: 'Sunday',
  MON: 'Monday',
  TUE: 'Tuesday',
  WED: 'Wednesday',
  THU: 'Thursday',
  // scheduling preference kinds (REQ-57)
  PREFERRED_DAY: 'Preferred day',
  AVOIDED_DAY: 'Avoided day',
  PREFERRED_TIME: 'Preferred time',
  AVOIDED_TIME: 'Avoided time',
  PREFERRED_GROUP: 'Preferred group',
  DAY_OFF: 'Day off',
};

const SMALL_WORDS = new Set(['a', 'an', 'and', 'for', 'in', 'of', 'on', 'or', 'the', 'to']);

/** 'READY_FOR_STUDENT_REVIEW' -> 'Ready for Student Review' */
export function humanize(value) {
  return String(value)
    .toLowerCase()
    .split('_')
    .map((word, i) =>
      i > 0 && SMALL_WORDS.has(word) ? word : word.charAt(0).toUpperCase() + word.slice(1),
    )
    .join(' ');
}

export function labelFor(value) {
  if (value === null || value === undefined || value === '') return '—';
  return OVERRIDES[value] ?? humanize(value);
}

/** [{ value, label }] for <Select> options from an enum object */
export function optionsFor(enumObject) {
  return Object.values(enumObject).map((value) => ({ value, label: labelFor(value) }));
}

/** How a user's role is shown: students as "Advising Student" / "Normal Student". */
export function roleLabelOf(user) {
  if (!user) return '—';
  return user.role === 'STUDENT' ? labelFor(user.studentProfile?.studentType) : labelFor(user.role);
}

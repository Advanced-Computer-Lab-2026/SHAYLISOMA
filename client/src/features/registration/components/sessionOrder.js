export const SESSION_ORDER = ['LECTURE', 'TUTORIAL', 'LAB'];
export const bySessionType = (a, b) =>
  SESSION_ORDER.indexOf(a.type) - SESSION_ORDER.indexOf(b.type);

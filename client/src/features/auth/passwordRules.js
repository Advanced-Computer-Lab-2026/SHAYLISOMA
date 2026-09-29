// Must match the server (server/src/validators/auth.validators.js → newPassword)
export const PASSWORD_RULES = [
  { label: 'At least 8 characters', test: (p) => p.length >= 8 },
  { label: 'At least one letter', test: (p) => /[A-Za-z]/.test(p) },
  { label: 'At least one number', test: (p) => /\d/.test(p) },
];

export const isStrongPassword = (password) => PASSWORD_RULES.every((rule) => rule.test(password));

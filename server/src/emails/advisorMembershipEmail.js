const escapeHtml = (value) =>
  String(value).replace(
    /[&<>"']/g,
    (character) =>
      ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character],
  );

// REQ-13: describe the membership change without exposing credentials or academic data.
export function advisorMembershipEmail({ fullName, isInAdvisingSystem }) {
  const change = isInAdvisingSystem ? 'added to' : 'removed from';
  const subject = `Advisa: you have been ${change} the advising system`;
  const message = `You have been ${change} the advising system by a Coordinator.`;
  const help = 'If you have questions about this change, contact your Coordinator.';
  return {
    subject,
    text: `Hello ${fullName},\n\n${message}\n\n${help}\n\nAdvisa`,
    html: `<h1>Advisa</h1><p>Hello ${escapeHtml(fullName)},</p><p>${message}</p><p>${help}</p>`,
  };
}

import { GUC_MAIL_URL } from '../constants/app';

/**
 * A link that opens a new message in GUC webmail (Outlook on mail.guc.edu.eg), already addressed
 * and drafted. If the user isn't signed in to webmail, it asks them to sign in first and then
 * opens the draft.
 */
export function gucMailComposeUrl({ to, subject = '', body = '' }) {
  const params = new URLSearchParams({ path: '/mail/action/compose', to, subject, body });
  // Outlook reads "%20" as a space but shows "+" literally, so don't use URLSearchParams' "+"
  return `${GUC_MAIL_URL}/owa/?${params.toString().replace(/\+/g, '%20')}`;
}

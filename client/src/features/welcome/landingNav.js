import { gucMailComposeUrl } from '../../utils/gucMail';
import { SUPPORT_EMAIL } from './welcomeData';

// The sections the header links to: [label, element id]
export const SECTIONS = [
  ['What you can do', 'can'],
  ['How it works', 'how'],
  ['For staff', 'staff'],
];

/** Click handler: smooth-scroll to a section (the sections set scroll-margin-top for the bar) */
export const jumpTo = (id) => (event) => {
  event?.preventDefault();
  document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
};

/** "Contact us": a drafted message in GUC webmail */
export const CONTACT_URL = gucMailComposeUrl({ to: SUPPORT_EMAIL, subject: 'Advisa: help with my account' });

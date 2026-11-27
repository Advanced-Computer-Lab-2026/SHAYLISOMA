import { useDocumentTitle } from '../../../hooks/useDocumentTitle';
import ErrorBoard from '../components/ErrorBoard';

// A role opened a page it can't use: the NotFound board with the 403 wording.
export default function ForbiddenPage() {
  useDocumentTitle('No access');
  return (
    <ErrorBoard
      code={403}
      title="This page isn't on your schedule."
      line="this page is only available to other roles."
      heading="Where do you want to go?"
      sub="If you think this is a mistake, contact the administrator."
    />
  );
}

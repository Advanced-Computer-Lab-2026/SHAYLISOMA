import { useDocumentTitle } from '../../../hooks/useDocumentTitle';
import ErrorBoard from '../components/ErrorBoard';

// Unknown address (docs/approved-designs/NotFound): an empty slot in the week, and where to go.
export default function NotFoundPage() {
  useDocumentTitle('Page not found');
  return (
    <ErrorBoard
      code={404}
      title="Nothing is scheduled here."
      line="this page doesn't exist or was moved."
      heading="Where do you want to go?"
      sub="The link may be old, or the record was removed."
    />
  );
}

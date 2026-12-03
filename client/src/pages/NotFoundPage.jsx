import { Link } from 'react-router-dom';
import EmptyState from '../components/EmptyState';

export default function NotFoundPage() {
  return (
    <EmptyState icon="🧭" title="Page not found">
      That page isn't on our shelves. <Link to="/">Back to the catalog</Link>
    </EmptyState>
  );
}

import { Spinner } from '../../components/PageLoader.jsx';
import './careers.css';

/** Centered spinner shown while jobs load. */
export default function Loading() {
  return <div className="cr-loading"><Spinner /></div>;
}

import { Search } from '../icons';

/* Stride AI mark: Lucide Search, orange. One mark everywhere —
   Home top button, AI header, assistant avatar and the premium gate. */
export default function AiMark({ size = 24, className = '' }) {
  return <span className={'ai-pro ' + className} aria-hidden="true"><Search size={size} strokeWidth={2.1} /></span>;
}

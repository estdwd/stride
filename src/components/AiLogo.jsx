import { Sparkles } from '../icons';
/* Old good AI icon restored: Lucide Sparkles, same family as every icon. */
export default function AiLogo({ size = 30, title = 'Stride AI' }) {
  return <Sparkles className="ai-logo" size={size} strokeWidth={2.1} role="img" aria-label={title} />;
}

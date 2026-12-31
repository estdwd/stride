/* Stride AI mark v17.36: a flat Buddy-spark.
   One solid orange spark-blob (not a generic sparkle icon), Buddy dot eyes +
   tiny smile, one black satellite dot. No gradient, reads at 24px. */
export default function AiLogo({ size = 30, title = 'Stride AI' }) {
  return (
    <svg className="ai-logo" width={size} height={size} viewBox="0 0 48 48" role="img" aria-label={title}>
      <path fill="#f26b3a" d="M24 3.5c1.7 6.8 4.1 10.6 7.4 13.1 2.9 2.2 6.7 3.5 12.1 4.4-5.4.9-9.2 2.2-12.1 4.4C28.1 28 25.7 31.7 24 38.5 22.3 31.7 19.9 28 16.6 25.4 13.7 23.2 9.9 21.9 4.5 21c5.4-.9 9.2-2.2 12.1-4.4C19.9 14.1 22.3 10.3 24 3.5Z" />
      <circle cx="20.2" cy="20.4" r="1.9" fill="#17171a" />
      <circle cx="27.8" cy="20.4" r="1.9" fill="#17171a" />
      <path d="M21.4 25.2c.8 1 1.7 1.5 2.6 1.5s1.8-.5 2.6-1.5" fill="none" stroke="#17171a" strokeWidth="1.9" strokeLinecap="round" />
      <circle cx="39.5" cy="8.5" r="3.2" fill="#17171a" />
      <circle cx="39.5" cy="8.5" r="1.15" fill="#fff" />
    </svg>
  );
}

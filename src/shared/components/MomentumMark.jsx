const compactPaths = [
  { d: "m8 10 6 6-6 6", opacity: 0.35 },
  { d: "m13 10 6 6-6 6", opacity: 0.65 },
  { d: "m18 10 6 6-6 6", opacity: 1 },
];

const fullPaths = [
  { d: "m4 5 10 11-10 11", opacity: 0.35 },
  { d: "m11 5 10 11-10 11", opacity: 0.65 },
  { d: "m18 5 10 11-10 11", opacity: 1 },
];

function MomentumMark({ size = 24, boxSize = size, className }) {
  const compact = boxSize <= 32;
  const paths = compact ? compactPaths : fullPaths;

  return (
    <svg
      aria-hidden="true"
      className={className}
      fill="none"
      height={size}
      viewBox="0 0 32 32"
      width={size}
      xmlns="http://www.w3.org/2000/svg"
    >
      <g
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={compact ? 2.5 : 4}
      >
        {paths.map(({ d, opacity }) => (
          <path d={d} key={d} opacity={opacity} />
        ))}
      </g>
    </svg>
  );
}

export default MomentumMark;

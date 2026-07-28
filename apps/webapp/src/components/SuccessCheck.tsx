export default function SuccessCheck({ size = 64 }: { size?: number }) {
  return (
    <svg viewBox="0 0 52 52" width={size} height={size} className="success-check">
      <circle className="success-check-circle" cx="26" cy="26" r="24" fill="none" />
      <path className="success-check-mark" fill="none" d="M14 27l7 7 16-16" />
    </svg>
  );
}

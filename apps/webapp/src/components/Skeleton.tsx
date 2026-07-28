function SkeletonLine({ width = "100%", height = 14 }: { width?: string | number; height?: number }) {
  return <div className="skeleton-line" style={{ width, height }} />;
}

function SkeletonCard() {
  return (
    <div className="card">
      <SkeletonLine width="55%" height={16} />
      <div style={{ height: 8 }} />
      <SkeletonLine width="35%" height={12} />
    </div>
  );
}

export default function SkeletonList({ count = 3 }: { count?: number }) {
  return (
    <>
      {Array.from({ length: count }).map((_, i) => (
        <SkeletonCard key={i} />
      ))}
    </>
  );
}

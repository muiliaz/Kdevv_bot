export default function Spinner() {
  return (
    <div className="spinner-wrap">
      <div
        style={{
          width: 28,
          height: 28,
          borderRadius: "50%",
          border: "3px solid var(--tg-theme-hint-color, #cccccc)",
          borderTopColor: "var(--tg-theme-button-color, #2481cc)",
          animation: "spin 0.8s linear infinite",
        }}
      />
      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </div>
  );
}

export default function HealthLoading() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-[var(--background)]">
      <div className="text-center animate-pulse">
        <div className="h-12 w-12 bg-[var(--muted)] rounded-full mx-auto mb-4" />
        <div className="h-6 bg-[var(--muted)] rounded w-32 mx-auto" />
      </div>
    </div>
  )
}

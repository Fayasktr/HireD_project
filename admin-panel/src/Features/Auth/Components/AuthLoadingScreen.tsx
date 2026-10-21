import { Spinner } from '@/Components/Ui'

export function AuthLoadingScreen() {
  return (
    <div className="min-h-screen bg-page flex flex-col items-center justify-center font-sans p-4">
      <div className="flex items-center gap-2 mb-6">
        <span className="text-2xl font-bold tracking-tight text-text">
          Hire<span className="text-primary">D</span>
        </span>
        <span className="bg-primary/10 text-primary text-[11px] font-semibold tracking-wider px-2 py-0.5 rounded-full uppercase">
          OPS
        </span>
      </div>
      <div className="flex items-center gap-3 text-text-muted text-sm">
        <Spinner size="md" className="text-primary" />
        <span>Authenticating session...</span>
      </div>
    </div>
  )
}

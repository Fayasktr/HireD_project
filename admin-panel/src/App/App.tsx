import { RouterProvider } from 'react-router-dom'
import { Providers } from '@/App/Providers'
import { router } from '@/App/Router'
import { useSessionRestore } from '@/Features/Auth/Hooks/UseSessionRestore'
import { ErrorBoundary } from '@/Components/Error'

function AppContent() {
  useSessionRestore()
  return <RouterProvider router={router} />
}

export default function App() {
  return (
    <ErrorBoundary>
      <Providers>
        <AppContent />
      </Providers>
    </ErrorBoundary>
  )
}

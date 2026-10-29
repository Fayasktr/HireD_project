import { useEffect } from 'react'
import { RouterProvider } from 'react-router-dom'
import { Providers } from '@/App/Providers'
import { router } from '@/App/Router'
import { useSessionRestore } from '@/Features/Auth/Hooks/UseSessionRestore'
import { SessionExpirationBanner } from '@/Features/Auth/Components/SessionExpirationBanner'
import { setSessionExpirationNavigateHandler } from '@/Features/Auth/Services/SessionExpirationManager'
import { ErrorBoundary } from '@/Components/Error'
import { ToastContainer } from '@/Components/Ui'

function AppContent() {
  useSessionRestore()

  useEffect(() => {
    setSessionExpirationNavigateHandler((targetPath) => {
      router.navigate(targetPath)
    })
    return () => {
      setSessionExpirationNavigateHandler(null)
    }
  }, [])

  return (
    <>
      <SessionExpirationBanner />
      <ToastContainer />
      <RouterProvider router={router} />
    </>
  )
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

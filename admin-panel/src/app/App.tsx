import { RouterProvider } from 'react-router-dom'
import { Providers } from '@/app/providers'
import { router } from '@/app/router'
import { useSessionRestore } from '@/features/auth/hooks/useSessionRestore'

function AppContent() {
  useSessionRestore()
  return <RouterProvider router={router} />
}

export default function App() {
  return (
    <Providers>
      <AppContent />
    </Providers>
  )
}

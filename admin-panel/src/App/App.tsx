import { RouterProvider } from 'react-router-dom'
import { Providers } from '@/App/Providers'
import { router } from '@/App/Router'
import { useSessionRestore } from '@/Features/Auth/Hooks/UseSessionRestore'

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

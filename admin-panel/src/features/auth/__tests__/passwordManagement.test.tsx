import { describe, it, expect, beforeEach, vi } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { routes } from '@/app/router'
import { useAuthStore } from '@/features/auth/store/authStore'
import { ChangePasswordModal } from '@/features/auth/components/ChangePasswordModal'

function renderApp(initialPath = '/login') {
  const testQueryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  })

  const memoryRouter = createMemoryRouter(routes, {
    initialEntries: [initialPath],
  })

  const renderResult = render(
    <QueryClientProvider client={testQueryClient}>
      <RouterProvider router={memoryRouter} />
    </QueryClientProvider>
  )

  return {
    ...renderResult,
    queryClient: testQueryClient,
    router: memoryRouter,
  }
}

describe('Password Management Suite', () => {
  beforeEach(() => {
    useAuthStore.getState().clearSession()
  })

  describe('Set Password (/set-password)', () => {
    it('missing token: displays invalid link message and renders no form', () => {
      // No ?token= query param
      renderApp('/set-password')

      expect(
        screen.getByText('This link is invalid. Ask your super admin to send a new one.')
      ).toBeInTheDocument()
      expect(screen.queryByLabelText(/new password/i)).not.toBeInTheDocument()
      expect(screen.getByRole('link', { name: /return to sign in/i })).toBeInTheDocument()
    })

    it('the token is read into memory and removed from the address bar', () => {
      const replaceStateSpy = vi.spyOn(window.history, 'replaceState')

      // Render with ?token=valid-token
      renderApp('/set-password?token=valid-token')

      expect(replaceStateSpy).toHaveBeenCalledWith({}, '', '/set-password')
      expect(screen.getByLabelText(/new password/i)).toBeInTheDocument()

      replaceStateSpy.mockRestore()
    })

    it('mismatch and weak passwords show validation errors', async () => {
      const user = userEvent.setup()
      renderApp('/set-password?token=valid-token')

      const newPwInput = screen.getByLabelText(/^new password$/i)
      const confirmPwInput = screen.getByLabelText(/^confirm password$/i)
      const submitBtn = screen.getByRole('button', { name: /set password/i })

      // 1. Weak password (less than 8 chars, no symbol)
      await user.type(newPwInput, 'short1')
      await user.type(confirmPwInput, 'short1')
      await user.click(submitBtn)

      expect(screen.getByText('Password does not meet all requirements')).toBeInTheDocument()

      // 2. Mismatched passwords
      await user.clear(newPwInput)
      await user.clear(confirmPwInput)
      await user.type(newPwInput, 'StrongPassword1@')
      await user.type(confirmPwInput, 'DifferentPassword1@')
      await user.click(submitBtn)

      expect(screen.getByText('Passwords do not match')).toBeInTheDocument()
    })

    it('invalid token shows error message from API', async () => {
      const user = userEvent.setup()
      renderApp('/set-password?token=invalid-token')

      const newPwInput = screen.getByLabelText(/^new password$/i)
      const confirmPwInput = screen.getByLabelText(/^confirm password$/i)
      const submitBtn = screen.getByRole('button', { name: /set password/i })

      await user.type(newPwInput, 'StrongPassword1@')
      await user.type(confirmPwInput, 'StrongPassword1@')
      await user.click(submitBtn)

      await waitFor(() => {
        expect(
          screen.getByText('This link is invalid. Ask your super admin to send a new one.')
        ).toBeInTheDocument()
      })
    })

    it('expired token shows expired error message from API', async () => {
      const user = userEvent.setup()
      renderApp('/set-password?token=expired-token')

      const newPwInput = screen.getByLabelText(/^new password$/i)
      const confirmPwInput = screen.getByLabelText(/^confirm password$/i)
      const submitBtn = screen.getByRole('button', { name: /set password/i })

      await user.type(newPwInput, 'StrongPassword1@')
      await user.type(confirmPwInput, 'StrongPassword1@')
      await user.click(submitBtn)

      await waitFor(() => {
        expect(
          screen.getByText('This link has expired. Ask your super admin to send a new one.')
        ).toBeInTheDocument()
      })
    })

    it('valid token succeeds and redirects to /login with the info message', async () => {
      const user = userEvent.setup()
      const { router } = renderApp('/set-password?token=valid-token')

      const newPwInput = screen.getByLabelText(/^new password$/i)
      const confirmPwInput = screen.getByLabelText(/^confirm password$/i)
      const submitBtn = screen.getByRole('button', { name: /set password/i })

      await user.type(newPwInput, 'StrongPassword1@')
      await user.type(confirmPwInput, 'StrongPassword1@')
      await user.click(submitBtn)

      await waitFor(() => {
        expect(screen.getByRole('heading', { level: 1, name: 'Admin Sign In' })).toBeInTheDocument()
      })

      expect(screen.getByText('Password set. You can now sign in.')).toBeInTheDocument()
      expect(router.state.location.pathname).toBe('/login')
    })
  })

  describe('Change Password Modal', () => {
    function renderChangeModal() {
      const queryClient = new QueryClient()
      const onClose = vi.fn()
      const result = render(
        <QueryClientProvider client={queryClient}>
          <ChangePasswordModal isOpen={true} onClose={onClose} />
        </QueryClientProvider>
      )
      return { ...result, onClose }
    }

    it('weak password triggers client-side validation error', async () => {
      const user = userEvent.setup()
      renderChangeModal()

      const currentInput = screen.getByLabelText(/^current password$/i)
      const newInput = screen.getByLabelText(/^new password$/i)
      const confirmInput = screen.getByLabelText(/^confirm new password$/i)
      const submitBtn = screen.getByRole('button', { name: /change password/i })

      await user.type(currentInput, 'Admin@123')
      await user.type(newInput, 'weak12')
      await user.type(confirmInput, 'weak12')
      await user.click(submitBtn)

      expect(screen.getByText('Password does not meet all requirements')).toBeInTheDocument()
    })

    it('wrong current password displays error message', async () => {
      const user = userEvent.setup()
      renderChangeModal()

      const currentInput = screen.getByLabelText(/^current password$/i)
      const newInput = screen.getByLabelText(/^new password$/i)
      const confirmInput = screen.getByLabelText(/^confirm new password$/i)
      const submitBtn = screen.getByRole('button', { name: /change password/i })

      await user.type(currentInput, 'WrongOldPassword1!')
      await user.type(newInput, 'BrandNewPass1@')
      await user.type(confirmInput, 'BrandNewPass1@')
      await user.click(submitBtn)

      await waitFor(() => {
        expect(screen.getByText('Current password is incorrect.')).toBeInTheDocument()
      })
    })

    it('valid current and new password succeeds and displays confirmation', async () => {
      const user = userEvent.setup()
      renderChangeModal()

      const currentInput = screen.getByLabelText(/^current password$/i)
      const newInput = screen.getByLabelText(/^new password$/i)
      const confirmInput = screen.getByLabelText(/^confirm new password$/i)
      const submitBtn = screen.getByRole('button', { name: /change password/i })

      await user.type(currentInput, 'Admin@123')
      await user.type(newInput, 'BrandNewPass1@')
      await user.type(confirmInput, 'BrandNewPass1@')
      await user.click(submitBtn)

      await waitFor(() => {
        expect(screen.getByText('Password changed successfully.')).toBeInTheDocument()
      })

      expect(screen.getByRole('button', { name: /done/i })).toBeInTheDocument()
    })
  })
})

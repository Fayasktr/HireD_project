import { describe, it, expect, beforeEach, vi } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { routes } from '@/App/Router'
import { useAuthStore } from '@/Features/Auth/Store/AuthStore'
import { authApi } from '@/Features/Auth/Api/AuthApi'

function renderApp(initialPath = '/forgot-password') {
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

describe('Admin Forgot Password Suite (US-001 / Self-Service Password Recovery)', () => {
  beforeEach(() => {
    useAuthStore.getState().clearSession()
    vi.restoreAllMocks()
  })

  it('1. renders forgot password page with email field, honeypot, and back to sign in link', () => {
    renderApp('/forgot-password')

    expect(screen.getByRole('heading', { name: /Reset Admin Password/i })).toBeInTheDocument()
    expect(screen.getByLabelText(/Administrator Email Address/i)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Send Reset Link/i })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Back to Sign In/i })).toBeInTheDocument()
  })

  it('2. navigates from login page to forgot password page when "Forgot password?" is clicked', async () => {
    const user = userEvent.setup()
    renderApp('/login')

    const forgotLink = screen.getByRole('link', { name: /Forgot password\?/i })
    expect(forgotLink).toBeInTheDocument()

    await user.click(forgotLink)

    expect(await screen.findByRole('heading', { name: /Reset Admin Password/i })).toBeInTheDocument()
  })

  it('3. validates required and invalid email formats inline without calling API', async () => {
    const user = userEvent.setup()
    const apiSpy = vi.spyOn(authApi, 'forgotPassword')
    renderApp('/forgot-password')

    const submitBtn = screen.getByRole('button', { name: /Send Reset Link/i })

    // Empty submit
    await user.click(submitBtn)
    expect(await screen.findByText('Email is required')).toBeInTheDocument()
    expect(apiSpy).not.toHaveBeenCalled()

    // Invalid email format
    const emailInput = screen.getByLabelText(/Administrator Email Address/i)
    await user.type(emailInput, 'invalid-email-address')
    await user.click(submitBtn)

    expect(await screen.findByText('Please enter a valid email address')).toBeInTheDocument()
    expect(apiSpy).not.toHaveBeenCalled()
  })

  it('4. submits valid email and renders neutral confirmation message protecting against account enumeration', async () => {
    const user = userEvent.setup()
    const apiSpy = vi.spyOn(authApi, 'forgotPassword')
    renderApp('/forgot-password')

    // Wait >1.5s for bot timing barrier
    await new Promise((r) => setTimeout(r, 1600))

    const emailInput = screen.getByLabelText(/Administrator Email Address/i)
    await user.type(emailInput, 'ops.lead@hired.com')

    const submitBtn = screen.getByRole('button', { name: /Send Reset Link/i })
    await user.click(submitBtn)

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /Check Your Email/i })).toBeInTheDocument()
      expect(screen.getByText(/If an account is associated with/i)).toBeInTheDocument()
      expect(screen.getByText('ops.lead@hired.com')).toBeInTheDocument()
    })

    expect(apiSpy).toHaveBeenCalledWith({
      email: 'ops.lead@hired.com',
      companyWebsite: undefined,
    })
  })

  it('5. honeypot filled silently succeeds without calling backend API', async () => {
    const user = userEvent.setup()
    const apiSpy = vi.spyOn(authApi, 'forgotPassword')
    const { container } = renderApp('/forgot-password')

    const honeypotInput = container.querySelector('#company_website') as HTMLInputElement
    expect(honeypotInput).toBeInTheDocument()
    await user.type(honeypotInput, 'https://spambot.xyz')

    const emailInput = screen.getByLabelText(/Administrator Email Address/i)
    await user.type(emailInput, 'bot@spammer.com')

    const submitBtn = screen.getByRole('button', { name: /Send Reset Link/i })
    await user.click(submitBtn)

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /Check Your Email/i })).toBeInTheDocument()
    })

    expect(apiSpy).not.toHaveBeenCalled()
  })

  it('6. back to sign in button navigates back to /login', async () => {
    const user = userEvent.setup()
    renderApp('/forgot-password')

    const backLink = screen.getByRole('link', { name: /Back to Sign In/i })
    await user.click(backLink)

    expect(await screen.findByRole('heading', { name: /Admin Sign In/i })).toBeInTheDocument()
  })

  it('7. "Send to a different email address" resets the form to enter a new email', async () => {
    const user = userEvent.setup()
    renderApp('/forgot-password')

    await new Promise((r) => setTimeout(r, 1600))

    const emailInput = screen.getByLabelText(/Administrator Email Address/i)
    await user.type(emailInput, 'typo@hired.com')

    const submitBtn = screen.getByRole('button', { name: /Send Reset Link/i })
    await user.click(submitBtn)

    expect(await screen.findByRole('heading', { name: /Check Your Email/i })).toBeInTheDocument()

    const resetBtn = screen.getByRole('button', { name: /Send to a different email address/i })
    await user.click(resetBtn)

    expect(await screen.findByRole('heading', { name: /Reset Admin Password/i })).toBeInTheDocument()
    expect(screen.getByLabelText(/Administrator Email Address/i)).toHaveValue('')
  })
})

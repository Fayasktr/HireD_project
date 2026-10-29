import { describe, it, expect, beforeEach, vi } from 'vitest'
import { render, screen, act } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useToastStore, toast } from '@/Store/UseToastStore'
import { ToastContainer } from '../ToastContainer'

describe('Universal Toast Notification & Trimming Suite', () => {
  beforeEach(() => {
    act(() => {
      useToastStore.getState().clearToasts()
    })
    vi.useRealTimers()
  })

  it('1. correctly adds and renders success, error, info, warning, edit, and delete toasts', () => {
    render(<ToastContainer />)

    act(() => {
      toast.success('Trip created successfully', 'Operational Dispatch')
      toast.warning('Draft statement requires secondary review', 'Two-Person Verification')
      toast.edit('Driver allocation updated', 'Trip Modified')
      toast.delete('Driver account suspended', 'Compliance Action')
    })

    expect(screen.getByText('Operational Dispatch')).toBeInTheDocument()
    expect(screen.getByText('Trip created successfully')).toBeInTheDocument()

    expect(screen.getByText('Two-Person Verification')).toBeInTheDocument()
    expect(screen.getByText('Draft statement requires secondary review')).toBeInTheDocument()

    expect(screen.getByText('Trip Modified')).toBeInTheDocument()
    expect(screen.getByText('Driver allocation updated')).toBeInTheDocument()

    expect(screen.getByText('Compliance Action')).toBeInTheDocument()
    expect(screen.getByText('Driver account suspended')).toBeInTheDocument()
  })

  it('2. dismisses a toast notification when clicking the close button', async () => {
    const user = userEvent.setup()
    render(<ToastContainer />)

    act(() => {
      toast.success('Batch disbursed successfully', 'Disbursement Complete')
    })

    expect(screen.getByText('Disbursement Complete')).toBeInTheDocument()

    const closeBtn = screen.getByLabelText('Dismiss notification')
    await user.click(closeBtn)

    expect(screen.queryByText('Disbursement Complete')).not.toBeInTheDocument()
  })

  it('3. respects max 5 concurrent toasts ceiling to prevent viewport clogging', () => {
    render(<ToastContainer />)

    act(() => {
      for (let i = 1; i <= 8; i++) {
        toast.info(`Message ${i}`, `Title ${i}`)
      }
    })

    const state = useToastStore.getState().toasts
    expect(state.length).toBeLessThanOrEqual(5)
    // Most recent toasts should be present
    expect(screen.getByText('Title 8')).toBeInTheDocument()
    expect(screen.getByText('Title 7')).toBeInTheDocument()
    expect(screen.getByText('Title 6')).toBeInTheDocument()
    expect(screen.getByText('Title 5')).toBeInTheDocument()
    expect(screen.getByText('Title 4')).toBeInTheDocument()
    expect(screen.queryByText('Title 1')).not.toBeInTheDocument()
  })

  it('4. defensively handles Error objects and API response structures in toast.error', () => {
    render(<ToastContainer />)

    // Standard Error object
    act(() => {
      toast.error(new Error('Network timeout during dispatch'))
    })
    expect(screen.getByText('Network timeout during dispatch')).toBeInTheDocument()

    // Axios-like response error object
    act(() => {
      toast.error({
        response: {
          data: {
            message: 'Corporate GSTIN already registered in Kerala tax jurisdiction',
          },
        },
      })
    })
    expect(
      screen.getByText('Corporate GSTIN already registered in Kerala tax jurisdiction')
    ).toBeInTheDocument()
  })

  it('5. renders bullet point details when provided in toast options', () => {
    render(<ToastContainer />)

    act(() => {
      toast.error('Validation failed for partner onboarding', 'Form Incomplete', {
        details: [
          'GSTIN must be 15 alphanumeric characters',
          'SPOC phone must be a 10-digit number',
        ],
      })
    })

    expect(screen.getByText('Form Incomplete')).toBeInTheDocument()
    expect(screen.getByText('Validation failed for partner onboarding')).toBeInTheDocument()
    expect(screen.getByText('GSTIN must be 15 alphanumeric characters')).toBeInTheDocument()
    expect(screen.getByText('SPOC phone must be a 10-digit number')).toBeInTheDocument()
  })

  it('6. auto-dismisses toast after timer expiration', () => {
    vi.useFakeTimers()
    render(<ToastContainer />)

    act(() => {
      toast.success('Temporary notification', 'Expiring Toast', 2000)
    })

    expect(screen.getByText('Expiring Toast')).toBeInTheDocument()

    act(() => {
      vi.advanceTimersByTime(2500)
    })

    expect(screen.queryByText('Expiring Toast')).not.toBeInTheDocument()
    vi.useRealTimers()
  })

  it('7. transforms technical error codes and HTTP errors into human-readable messages', () => {
    render(<ToastContainer />)

    act(() => {
      // Known error code mapping
      toast.error('CANNOT_DEACTIVATE_LAST_SUPER_ADMIN')
    })
    expect(
      screen.getByText('Cannot deactivate the only remaining active Super Administrator.')
    ).toBeInTheDocument()

    act(() => {
      // Axios status code error message
      toast.error(new Error('Request failed with status code 400'))
    })
    expect(
      screen.getByText('Invalid request. Please check the entered details and try again.')
    ).toBeInTheDocument()

    act(() => {
      // Screaming snake case unknown error
      toast.error('DISBURSEMENT_GATE_LOCKED')
    })
    expect(screen.getByText('Disbursement gate locked')).toBeInTheDocument()
  })
})

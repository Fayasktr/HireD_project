import { describe, it, expect } from 'vitest'
import { toApiError, humanizeErrorMessage, ApiError } from '../Errors'

describe('humanizeErrorMessage', () => {
  it('converts Expected string, received null on phone field to friendly message', () => {
    expect(humanizeErrorMessage('Expected string, received null', 'phone')).toBe(
      'Please enter a valid phone number or leave it blank.'
    )
  })

  it('converts Expected string, received null on fullName field to friendly message', () => {
    expect(humanizeErrorMessage('Expected string, received null', 'fullName')).toBe(
      'Please enter a valid full name.'
    )
  })

  it('converts Expected string, received null on email field to friendly message', () => {
    expect(humanizeErrorMessage('Expected string, received null', 'email')).toBe(
      'Please enter a valid email address.'
    )
  })

  it('converts raw invalid_type error to friendly text value message', () => {
    expect(humanizeErrorMessage('invalid_type')).toBe('Please enter a valid text value.')
  })

  it('converts Required or missing field to friendly message with field name', () => {
    expect(humanizeErrorMessage('Required', 'email')).toBe('Email address is required.')
    expect(humanizeErrorMessage('Required', 'fullName')).toBe('Full name is required.')
    expect(humanizeErrorMessage('Required', 'companyName')).toBe('Company name is required.')
    expect(humanizeErrorMessage('Required')).toBe('This field is required.')
  })

  it('converts generic request payload validation failed message', () => {
    expect(humanizeErrorMessage('Request payload validation failed.')).toBe(
      'Please check the entered information and try again.'
    )
  })

  it('preserves clean human-friendly validation messages', () => {
    expect(humanizeErrorMessage('Full name must be at least 2 characters')).toBe(
      'Full name must be at least 2 characters'
    )
    expect(humanizeErrorMessage('Phone number must not exceed 20 characters')).toBe(
      'Phone number must not exceed 20 characters'
    )
    expect(
      humanizeErrorMessage('Full name must contain only letters, with single spaces between words')
    ).toBe('Full name must contain only letters, with single spaces between words')
  })
})

describe('toApiError', () => {
  it('passes through existing ApiError instances', () => {
    const original = new ApiError({
      status: 400,
      code: 'VALIDATION_ERROR',
      message: 'Custom error',
    })
    expect(toApiError(original)).toBe(original)
  })

  it('humanizes details and top-level message from 400 Axios response', () => {
    const axiosError = {
      isAxiosError: true,
      name: 'AxiosError',
      message: 'Request failed with status code 400',
      response: {
        status: 400,
        headers: {},
        data: {
          code: 'VALIDATION_ERROR',
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Request payload validation failed.',
            details: [
              { field: 'phone', message: 'Expected string, received null' },
            ],
          },
        },
      },
    }

    const apiErr = toApiError(axiosError)
    expect(apiErr.status).toBe(400)
    expect(apiErr.code).toBe('VALIDATION_ERROR')
    expect(apiErr.message).toBe('Please enter a valid phone number or leave it blank.')
    expect(apiErr.details).toBeDefined()
    expect(apiErr.details).toEqual([
      {
        field: 'phone',
        message: 'Please enter a valid phone number or leave it blank.',
      },
    ])
  })

  it('handles network error when response is missing', () => {
    const axiosError = {
      isAxiosError: true,
      name: 'AxiosError',
      message: 'Network Error',
      response: undefined,
    }

    const apiErr = toApiError(axiosError)
    expect(apiErr.status).toBe(0)
    expect(apiErr.code).toBe('NETWORK_ERROR')
    expect(apiErr.message).toBe("Can't reach the server. Check your connection and try again.")
  })
})

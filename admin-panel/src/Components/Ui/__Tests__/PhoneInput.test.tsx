import { useState } from 'react'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, it, expect, vi } from 'vitest'
import { PhoneInput } from '../PhoneInput'
import { formatPhoneNumber } from '../PhoneInput.constants'

describe('PhoneInput UI Component', () => {
  it('renders with label and defaults to India (+91) dial code', () => {
    render(
      <PhoneInput
        id="test-phone"
        label="Contact Phone"
        value=""
        onChange={() => {}}
      />
    )

    expect(screen.getByLabelText(/Contact Phone/i)).toBeInTheDocument()
    const trigger = screen.getByTestId('dropdown-trigger')
    expect(trigger).toHaveTextContent('+91')
    expect(trigger).toHaveTextContent('🇮🇳')
  })

  it('allows user to open canonical country dropdown and select a different country', async () => {
    const user = userEvent.setup()
    const handleCountryChange = vi.fn()

    const ControlledPhone = () => {
      const [country, setCountry] = useState('+91')
      return (
        <PhoneInput
          id="test-phone"
          label="Contact Phone"
          countryCode={country}
          onCountryCodeChange={(code) => {
            setCountry(code)
            handleCountryChange(code)
          }}
          value=""
          onChange={() => {}}
        />
      )
    }

    render(<ControlledPhone />)

    // Initially India +91
    const trigger = screen.getByTestId('dropdown-trigger')
    expect(trigger).toHaveTextContent('+91')

    // Click custom dropdown trigger
    await user.click(trigger)
    expect(screen.getByRole('listbox')).toBeInTheDocument()

    // Select UAE (+971)
    const uaeOption = screen.getByRole('option', { name: /United Arab Emirates/i })
    await user.click(uaeOption)

    // Trigger updates to +971
    expect(handleCountryChange).toHaveBeenCalledWith('+971')
    expect(screen.getByTestId('dropdown-trigger')).toHaveTextContent('+971')
    expect(screen.getByTestId('dropdown-trigger')).toHaveTextContent('🇦🇪')
  })

  it('filters countries using search input inside dropdown', async () => {
    const user = userEvent.setup()

    render(
      <PhoneInput
        id="test-phone"
        label="Phone Number"
        value=""
        onChange={() => {}}
      />
    )

    // Open dropdown
    await user.click(screen.getByTestId('dropdown-trigger'))

    const searchInput = screen.getByPlaceholderText(/Search country.../i)
    await user.type(searchInput, 'Saudi')

    expect(screen.getByRole('option', { name: /Saudi Arabia/i })).toBeInTheDocument()
    expect(screen.queryByRole('option', { name: /India/i })).not.toBeInTheDocument()
  })

  it('accepts typing in the telephone input and invokes onChange', async () => {
    const user = userEvent.setup()
    let value = ''

    const ControlledPhone = () => {
      const [val, setVal] = useState('')
      return (
        <PhoneInput
          id="test-phone"
          label="Phone Number"
          value={val}
          onChange={(e) => {
            value = e.target.value
            setVal(e.target.value)
          }}
        />
      )
    }

    render(<ControlledPhone />)

    const input = screen.getByLabelText(/Phone Number/i)
    await user.type(input, '9847112233')

    expect(input).toHaveValue('9847112233')
    expect(value).toBe('9847112233')
  })

  it('displays error message properly via Input', () => {
    render(
      <PhoneInput
        id="test-phone"
        label="Phone Number"
        value=""
        onChange={() => {}}
        error="Phone number must be exactly 10 digits"
      />
    )

    expect(screen.getByText('Phone number must be exactly 10 digits')).toBeInTheDocument()
    expect(screen.getByLabelText(/Phone Number/i)).toHaveAttribute('aria-invalid', 'true')
  })

  it('correctly elevates z-index when country dropdown opens without trapping inside a lower z-index wrapper', async () => {
    const user = userEvent.setup()

    render(
      <div>
        <PhoneInput
          id="secondary-phone"
          label="Secondary Phone"
          value="9909909903"
          onChange={() => {}}
        />
        <PhoneInput
          id="emergency-phone"
          label="Emergency Hotline"
          value="28966"
          onChange={() => {}}
        />
      </div>
    )

    const triggers = screen.getAllByTestId('dropdown-trigger')
    expect(triggers).toHaveLength(2)

    // Open first phone input's country dropdown
    await user.click(triggers[0])

    const listbox = screen.getByRole('listbox')
    expect(listbox).toBeInTheDocument()

    // The open dropdown container has z-[100] and listbox has z-[110]
    const openDropdownContainer = triggers[0].closest('.relative')
    expect(openDropdownContainer).toHaveClass('z-[100]')
    expect(listbox).toHaveClass('z-[110]')

    // Neither country code wrapper has trapped z-20 class
    expect(triggers[0].parentElement?.parentElement).not.toHaveClass('z-20')
    expect(triggers[1].parentElement?.parentElement).not.toHaveClass('z-20')
  })

  describe('formatPhoneNumber utility', () => {
    it('returns empty string for null, undefined, or empty values', () => {
      expect(formatPhoneNumber(null)).toBe('')
      expect(formatPhoneNumber(undefined)).toBe('')
      expect(formatPhoneNumber('')).toBe('')
      expect(formatPhoneNumber('   ')).toBe('')
    })

    it('formats a 10-digit number with default +91 prefix and space grouping', () => {
      expect(formatPhoneNumber('9847112233')).toBe('+91 98471 12233')
    })

    it('returns already prefixed number as is', () => {
      expect(formatPhoneNumber('+919847112233')).toBe('+919847112233')
      expect(formatPhoneNumber('+15551234')).toBe('+15551234')
    })
  })
})

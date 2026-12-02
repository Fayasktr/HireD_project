import { useState } from 'react'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, it, expect, vi } from 'vitest'
import { PhoneInput } from '../PhoneInput'
import { formatPhoneNumber, validatePhoneForCountry } from '../PhoneInput.constants'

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

  describe('unified container & country-code validation', () => {
    it('renders country dropdown, vertical divider, and input inside a single gapless container', () => {
      render(
        <PhoneInput
          id="unified-phone"
          label="Customer Phone"
          value=""
          onChange={() => {}}
        />
      )

      const group = screen.getByTestId('phone-input-group')
      const trigger = screen.getByTestId('dropdown-trigger')
      expect(group).toHaveClass('flex', 'items-center', 'rounded-xl', 'border')
      expect(group).not.toHaveClass('gap-2')
      expect(group.querySelector('.w-px.bg-border')).not.toBeNull()
      expect(trigger).toHaveClass('!border-0', 'rounded-l-xl', '!w-auto', '!pl-2.5', '!pr-1.5')
      expect(group.firstElementChild).toHaveClass('w-auto', 'shrink-0')
      expect(group.firstElementChild).not.toHaveClass('w-28')
    })

    it('validates phone numbers based on selected country code on blur and country switch', async () => {
      const user = userEvent.setup()

      const ControlledPhone = () => {
        const [country, setCountry] = useState('+91')
        const [phone, setPhone] = useState('')
        return (
          <PhoneInput
            id="country-valid-phone"
            label="Mobile"
            required
            countryCode={country}
            onCountryCodeChange={setCountry}
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
          />
        )
      }

      render(<ControlledPhone />)
      const input = screen.getByLabelText(/Mobile/i)

      // Invalid Indian number (starts with 1 and short)
      await user.type(input, '12345')
      await user.tab()
      expect(
        screen.getByText(/Phone number must be exactly 10 digits for India \(\+91\)/i)
      ).toBeInTheDocument()

      // Switch to UAE (+971) and enter valid 9-digit UAE mobile
      await user.click(screen.getByTestId('dropdown-trigger'))
      await user.click(screen.getByRole('option', { name: /United Arab Emirates/i }))
      await user.clear(input)
      await user.type(input, '501234567')
      expect(
        screen.queryByText(/Enter a valid 8-9 digit UAE/i)
      ).not.toBeInTheDocument()

      // Switch to Qatar (+974) with 9-digit value -> triggers Qatar 8-digit validation
      await user.click(screen.getByTestId('dropdown-trigger'))
      await user.click(screen.getByRole('option', { name: /Qatar/i }))
      expect(screen.getByText(/Enter a valid 8-digit Qatar \(\+974\)/i)).toBeInTheDocument()
    })

    it('validates country rules accurately in validatePhoneForCountry utility', () => {
      expect(validatePhoneForCountry('9847112233', '+91', { required: true })).toBeNull()
      expect(validatePhoneForCountry('1234567890', '+91', { required: true })).toMatch(/India \(\+91\)/)
      expect(validatePhoneForCountry('501234567', '+971', { required: true })).toBeNull()
      expect(validatePhoneForCountry('33123456', '+974', { required: true })).toBeNull()
      expect(validatePhoneForCountry('331234567', '+974', { required: true })).toMatch(/Qatar \(\+974\)/)
    })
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

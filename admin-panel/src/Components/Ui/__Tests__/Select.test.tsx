import { describe, it, expect, vi } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Select } from '../Select'

describe('Custom Design Select Component', () => {
  const sampleOptions = [
    { value: 'sedan', label: 'Executive Sedan', badge: 'Popular' },
    { value: 'suv', label: 'SUV / MUV' },
    { value: 'traveller', label: 'Tempo Traveller', disabled: true },
  ]

  it('renders with placeholder and closed dropdown listbox by default', () => {
    render(
      <Select
        id="vehicle-select"
        label="Select Vehicle"
        value=""
        onChange={() => {}}
        options={sampleOptions}
        placeholder="Choose your vehicle"
      />
    )

    expect(screen.getByText('Select Vehicle')).toBeInTheDocument()
    const trigger = screen.getByTestId('dropdown-trigger')
    expect(within(trigger).getByText('Choose your vehicle')).toBeInTheDocument()
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
  })

  it('opens popover listbox when clicking trigger and selects an option', async () => {
    const user = userEvent.setup()
    const handleChange = vi.fn()

    render(
      <Select
        id="vehicle-select"
        label="Select Vehicle"
        value=""
        onChange={handleChange}
        options={sampleOptions}
        placeholder="Choose your vehicle"
      />
    )

    const trigger = screen.getByTestId('dropdown-trigger')
    await user.click(trigger)

    // Popover listbox appears with options
    const listbox = screen.getByRole('listbox')
    expect(listbox).toBeInTheDocument()
    expect(within(listbox).getByText('Executive Sedan')).toBeInTheDocument()
    expect(within(listbox).getByText('Popular')).toBeInTheDocument()

    // Click an option in the listbox
    const suvOption = within(listbox).getByText('SUV / MUV')
    await user.click(suvOption)

    expect(handleChange).toHaveBeenCalledWith('suv')
  })

  it('does not select disabled options', async () => {
    const user = userEvent.setup()
    const handleChange = vi.fn()

    render(
      <Select
        id="vehicle-select"
        value=""
        onChange={handleChange}
        options={sampleOptions}
      />
    )

    const trigger = screen.getByTestId('dropdown-trigger')
    await user.click(trigger)

    const listbox = screen.getByRole('listbox')
    const disabledOption = within(listbox).getByText('Tempo Traveller')
    await user.click(disabledOption)

    expect(handleChange).not.toHaveBeenCalled()
  })

  it('displays error message and applies error styling when error prop is present', () => {
    render(
      <Select
        id="vehicle-select"
        value=""
        onChange={() => {}}
        options={sampleOptions}
        error="Please select a valid option."
      />
    )

    expect(screen.getByText('Please select a valid option.')).toBeInTheDocument()
    const trigger = screen.getByTestId('dropdown-trigger')
    expect(trigger).toHaveClass('border-rose-400')
  })

  it('supports selecting options via underlying native combobox', async () => {
    const user = userEvent.setup()
    const handleChange = vi.fn()

    render(
      <Select
        id="vehicle-select"
        label="Select Vehicle"
        value=""
        onChange={handleChange}
        options={sampleOptions}
        placeholder="Choose your vehicle"
      />
    )

    const combobox = screen.getByRole('combobox', { name: /Select Vehicle/i })
    await user.selectOptions(combobox, 'suv')
    expect(handleChange).toHaveBeenCalledWith('suv')
  })
})

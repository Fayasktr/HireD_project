import { describe, it, expect, vi } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Dropdown, DropdownMenu } from '../Dropdown'

describe('Common Design Dropdown Components', () => {
  const sampleOptions = [
    { value: 'sedan', label: 'Executive Sedan', badge: 'Popular', badgeVariant: 'success' as const },
    { value: 'suv', label: 'SUV / MUV', badge: 'Available', badgeVariant: 'default' as const },
    { value: 'traveller', label: 'Tempo Traveller', disabled: true },
  ]

  describe('Dropdown (Form Selection)', () => {
    it('renders with placeholder and closed listbox by default', () => {
      render(
        <Dropdown
          id="test-dropdown"
          label="Vehicle Choice"
          value=""
          onChange={() => {}}
          options={sampleOptions}
          placeholder="Pick a vehicle"
        />
      )

      expect(screen.getByText('Vehicle Choice')).toBeInTheDocument()
      const trigger = screen.getByTestId('dropdown-trigger')
      expect(within(trigger).getByText('Pick a vehicle')).toBeInTheDocument()
      expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
    })

    it('opens popover listbox, displays badges, and selects option on click', async () => {
      const user = userEvent.setup()
      const handleChange = vi.fn()

      render(
        <Dropdown
          id="test-dropdown"
          label="Vehicle Choice"
          value=""
          onChange={handleChange}
          options={sampleOptions}
          placeholder="Pick a vehicle"
        />
      )

      const trigger = screen.getByTestId('dropdown-trigger')
      await user.click(trigger)

      // Popover listbox is open
      const listbox = screen.getByRole('listbox')
      expect(listbox).toBeInTheDocument()
      expect(within(listbox).getByText('Executive Sedan')).toBeInTheDocument()
      expect(within(listbox).getByText('Popular')).toBeInTheDocument()

      // Click option
      await user.click(within(listbox).getByText('SUV / MUV'))
      expect(handleChange).toHaveBeenCalledWith('suv')
    })

    it('filters options dynamically when searchable=true', async () => {
      const user = userEvent.setup()
      render(
        <Dropdown
          id="test-searchable"
          value=""
          onChange={() => {}}
          options={sampleOptions}
          searchable={true}
          searchPlaceholder="Search vehicles..."
        />
      )

      const trigger = screen.getByTestId('dropdown-trigger')
      await user.click(trigger)

      const searchInput = screen.getByPlaceholderText('Search vehicles...')
      await user.type(searchInput, 'Sedan')

      const listbox = screen.getByRole('listbox')
      expect(within(listbox).getByText('Executive Sedan')).toBeInTheDocument()
      expect(within(listbox).queryByText('SUV / MUV')).not.toBeInTheDocument()
    })

    it('allows clearing selection when clearable=true', async () => {
      const user = userEvent.setup()
      const handleChange = vi.fn()

      render(
        <Dropdown
          id="test-clearable"
          value="suv"
          onChange={handleChange}
          options={sampleOptions}
          clearable={true}
        />
      )

      const clearBtn = screen.getByRole('button', { name: /Clear selection/i })
      await user.click(clearBtn)

      expect(handleChange).toHaveBeenCalledWith('')
    })

    it('displays error message and applies error styling', () => {
      render(
        <Dropdown
          id="test-error"
          value=""
          onChange={() => {}}
          options={sampleOptions}
          error="Field is required."
        />
      )

      expect(screen.getByText('Field is required.')).toBeInTheDocument()
      const trigger = screen.getByTestId('dropdown-trigger')
      expect(trigger).toHaveClass('border-rose-400')
    })

    it('supports native select combobox selection for accessibility and test harnesses', async () => {
      const user = userEvent.setup()
      const handleChange = vi.fn()

      render(
        <Dropdown
          id="test-native"
          label="Vehicle Choice"
          value=""
          onChange={handleChange}
          options={sampleOptions}
          placeholder="Pick a vehicle"
        />
      )

      const combobox = screen.getByRole('combobox', { name: /Vehicle Choice/i })
      await user.selectOptions(combobox, 'suv')
      expect(handleChange).toHaveBeenCalledWith('suv')
    })
  })

  describe('DropdownMenu (Action Popover)', () => {
    it('opens action menu on trigger click and executes action callbacks', async () => {
      const user = userEvent.setup()
      const handleEdit = vi.fn()
      const handleDelete = vi.fn()

      const menuItems = [
        { id: 'edit', label: 'Edit Trip', onClick: handleEdit },
        { id: 'div1', label: '', divider: true },
        { id: 'delete', label: 'Delete Trip', variant: 'danger' as const, onClick: handleDelete },
      ]

      render(
        <DropdownMenu
          trigger={<button type="button">Actions Menu</button>}
          items={menuItems}
        />
      )

      expect(screen.queryByRole('menu')).not.toBeInTheDocument()

      const triggerBtn = screen.getByText('Actions Menu')
      await user.click(triggerBtn)

      const menu = screen.getByRole('menu')
      expect(menu).toBeInTheDocument()
      expect(screen.getByRole('menuitem', { name: /Edit Trip/i })).toBeInTheDocument()

      // Click Edit action
      await user.click(screen.getByRole('menuitem', { name: /Edit Trip/i }))
      expect(handleEdit).toHaveBeenCalledTimes(1)
      expect(screen.queryByRole('menu')).not.toBeInTheDocument()
    })
  })
})

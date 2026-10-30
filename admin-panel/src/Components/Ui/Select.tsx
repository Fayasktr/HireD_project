import {
  Dropdown,
  type DropdownProps,
  type DropdownOption,
  type DropdownSize,
} from './Dropdown'

export type SelectProps<T extends string = string> = DropdownProps<T>
export type SelectOption<T extends string = string> = DropdownOption<T>
export type SelectSize = DropdownSize

/**
 * Select component - Alias to universal Dropdown component.
 */
export const Select = Dropdown

//==============================================================================================
//  1) DESCRIPTION
//    FilterDateInput — labeled compact date filter, typed as YYYY-MM-DD.
//
//    Parameters:
//      label       — filter label text
//      value       — current date text
//      onChange    — called with the new text on change
//      borderColor — the outline of a good date (default MyInput's); red while it isn't one
//
//    Also exports isValidDate — whether a text is a real date
//
//  2) NOTES
//    rs7-chess's uses the browser's date picker. Here only the digits are typed; the dashes are
//    put in.
//
//  3) CHANGE HISTORY
//    2026-12-30 — new, from rs7-chess (PLAN_games-analysis-app T4)
//==============================================================================================

import { MyInput } from 'rs7-shared-native/MyInput'

import FilterLabel from '@/components/filters/FilterLabel'
import { FILTER_PENDING_COLOR } from '@/constants'

const DATE_DIGITS = 8

type Props = {
  label?: string
  value: string
  onChange: (value: string) => void
  borderColor?: string
}

export default function FilterDateInput(props: Props) {
  const { label, value, onChange, borderColor } = props

  const shownBorderColor = isValidDate(value) ? borderColor : FILTER_PENDING_COLOR

  return (
    <FilterLabel label={label}>
      <MyInput
        value={value}
        onChangeText={text => onChange(formatDate(text))}
        placeholder='YYYY-MM-DD'
        borderColor={shownBorderColor}
        keyboardType='number-pad'
      />
    </FilterLabel>
  )
}

//----------------------------------------------------------------------------------
//  formatDate — typed text as a date: its digits, with the dashes put in
//  Params:  text — e.g. '202401'
//  Returns: e.g. '2024-01'
//----------------------------------------------------------------------------------
export function formatDate(text: string): string {
  const digits = text.replace(/\D/g, '').slice(0, DATE_DIGITS)
  const parts = [digits.slice(0, 4), digits.slice(4, 6), digits.slice(6)].filter(part => part !== '')
  const date = parts.join('-')
  return date
}

//----------------------------------------------------------------------------------
//  isValidDate — whether a text is a real date
//  Params:  text — e.g. '2024-01-31'
//  Returns: true when it is one (2024-02-31 is not)
//----------------------------------------------------------------------------------
export function isValidDate(text: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) return false
  const date = new Date(text)
  const isReal = !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === text
  return isReal
}

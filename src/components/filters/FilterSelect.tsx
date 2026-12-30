//==============================================================================================
//  1) DESCRIPTION
//    FilterSelect — labeled compact dropdown filter, as rs7-chess's FilterSelect: shows the
//    chosen option; a tap opens the options, and choosing one closes them.
//
//    Parameters:
//      label    — filter label text
//      options  — plain strings or { value, label } pairs
//      value    — current selected value
//      onChange — called with the new value on selection
//
//  2) NOTES
//    rs7-shared-native has no MySelect yet, so this drives its MyTab (the button and the options)
//    and MyPopup. When MySelect exists, only this file changes.
//
//  3) CHANGE HISTORY
//    2026-12-30 — new, from rs7-chess (PLAN_games-analysis-app T4)
//==============================================================================================

import { useState } from 'react'
import { StyleSheet, View } from 'react-native'
import MyPopup from 'rs7-shared-native/MyPopup'
import { MyTab } from 'rs7-shared-native/MyTab'

import FilterLabel from '@/components/filters/FilterLabel'

export type FilterOption = {
  value: string
  label: string
}

type Props = {
  label?: string
  options: readonly (string | FilterOption)[]
  value: string
  onChange: (value: string) => void
}

export default function FilterSelect(props: Props) {
  const { label, options, value, onChange } = props

  const [isOpen, setIsOpen] = useState(false)

  //----------------------------------------------------------------------------------------------
  //  handleChoose — passes on the option tapped and closes the options
  //  Params:  chosen — its value
  //----------------------------------------------------------------------------------------------
  function handleChoose(chosen: string): void {
    setIsOpen(false)
    onChange(chosen)
  }

  const choices = toFilterOptions(options).map(option => ({ ...option, isActive: option.value === value }))
  const chosenLabel = choices.find(choice => choice.isActive)?.label ?? value
  const buttonText = `${chosenLabel} ▾`

  return (
    <FilterLabel label={label}>
      <MyTab variant='pill' onPress={() => setIsOpen(true)}>
        {buttonText}
      </MyTab>
      <MyPopup isOpen={isOpen} onClose={() => setIsOpen(false)}>
        <View style={styles.options}>
          {choices.map(choice => (
            <MyTab key={choice.value} variant='pill' active={choice.isActive} onPress={() => handleChoose(choice.value)}>
              {choice.label}
            </MyTab>
          ))}
        </View>
      </MyPopup>
    </FilterLabel>
  )
}

//----------------------------------------------------------------------------------
//  toFilterOptions — options given as plain strings or pairs, as pairs
//  Params:  options — the options
//  Returns: { value, label } for each
//----------------------------------------------------------------------------------
export function toFilterOptions(options: readonly (string | FilterOption)[]): FilterOption[] {
  const pairs = options.map(option => (typeof option === 'string' ? { value: option, label: option } : option))
  return pairs
}

const styles = StyleSheet.create({
  options: { gap: 8 }
})

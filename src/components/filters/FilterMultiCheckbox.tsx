//==============================================================================================
//  1) DESCRIPTION
//    FilterMultiCheckbox — labeled filter for choosing several options, as rs7-chess's: a tap
//    opens the options, each of which is switched on or off; the × closes them.
//
//    Parameters:
//      label    — filter label text
//      options  — plain strings or { value, label } pairs
//      selected — currently chosen values
//      onChange — called with the new selection
//
//  2) NOTES
//    The button says All when nothing is chosen, the option when one is, else how many.
//    rs7-shared-native has no MySelectMulti yet, so this drives MyTab and MyPopup, as
//    FilterSelect.
//
//  3) CHANGE HISTORY
//    2026-12-30 — new, from rs7-chess (PLAN_games-analysis-app T4)
//==============================================================================================

import { useState } from 'react'
import { StyleSheet, View } from 'react-native'
import MyPopup from 'rs7-shared-native/MyPopup'
import { MyTab } from 'rs7-shared-native/MyTab'

import FilterLabel from '@/components/filters/FilterLabel'
import { toFilterOptions, type FilterOption } from '@/components/filters/FilterSelect'

type Props = {
  label?: string
  options: readonly (string | FilterOption)[]
  selected: string[]
  onChange: (values: string[]) => void
}

export default function FilterMultiCheckbox(props: Props) {
  const { label, options, selected, onChange } = props

  const [isOpen, setIsOpen] = useState(false)

  //----------------------------------------------------------------------------------------------
  //  handleToggle — switches one option on or off
  //  Params:  value — its value
  //----------------------------------------------------------------------------------------------
  function handleToggle(value: string): void {
    const isSelected = selected.includes(value)
    const next = isSelected ? selected.filter(held => held !== value) : [...selected, value]
    onChange(next)
  }

  const choices = toFilterOptions(options).map(option => ({ ...option, isActive: selected.includes(option.value) }))
  const chosenLabels = choices.filter(choice => choice.isActive).map(choice => choice.label)
  const buttonText = `${selectionText(chosenLabels)} ▾`

  return (
    <FilterLabel label={label}>
      <MyTab variant='pill' onPress={() => setIsOpen(true)}>
        {buttonText}
      </MyTab>
      <MyPopup isOpen={isOpen} onClose={() => setIsOpen(false)}>
        <View style={styles.options}>
          {choices.map(choice => (
            <MyTab key={choice.value} variant='pill' active={choice.isActive} onPress={() => handleToggle(choice.value)}>
              {choice.label}
            </MyTab>
          ))}
        </View>
      </MyPopup>
    </FilterLabel>
  )
}

//----------------------------------------------------------------------------------
//  selectionText — the choice in a few words
//  Params:  chosenLabels — the labels chosen
//  Returns: 'All', the one label, or e.g. '3 chosen'
//----------------------------------------------------------------------------------
function selectionText(chosenLabels: string[]): string {
  if (chosenLabels.length === 0) return 'All'
  const text = chosenLabels.length === 1 ? chosenLabels[0] : `${chosenLabels.length} chosen`
  return text
}

const styles = StyleSheet.create({
  options: { gap: 8 }
})

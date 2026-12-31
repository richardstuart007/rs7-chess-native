//==============================================================================================
//  1) DESCRIPTION
//    FilterActionButton — small filter-bar action button (Refresh), as rs7-chess's.
//
//    Parameters:
//      children — the button's text
//      onPress  — called when tapped
//      variant  — 'primary' (default), or 'pending' (red): a changed filter waits to be applied
//      disabled — optional; greys it out and ignores taps
//
//  3) CHANGE HISTORY
//    2026-12-30 — new, from rs7-chess (PLAN_games-analysis-app T4)
//    2026-12-31 — the size of every other button (PLAN_games-analysis-app Y1)
//==============================================================================================

import { MyButton } from 'rs7-shared-native/MyButton'

import { APP_BUTTON_SIZE, FILTER_PENDING_COLOR, SET_BUTTON_COLOR } from '@/constants'

type Props = {
  children: string
  onPress: () => void
  variant?: 'primary' | 'pending'
  disabled?: boolean
}

export default function FilterActionButton(props: Props) {
  const { children, onPress, variant = 'primary', disabled = false } = props

  const backgroundColor = variant === 'pending' ? FILTER_PENDING_COLOR : SET_BUTTON_COLOR

  return (
    <MyButton onPress={onPress} disabled={disabled} backgroundColor={backgroundColor} size={APP_BUTTON_SIZE}>
      {children}
    </MyButton>
  )
}

//==============================================================================================
//  1) DESCRIPTION
//    AppButton — the app's button: rs7-shared-native's MyButton at this app's size for the
//    device, filled blue (SET_BUTTON_COLOR), white bold label, solid grey when disabled. Used by
//    the Player, Games, Compare and Game review screens, so its look is set once.
//
//    Parameters:
//      label    — the button text
//      onPress  — called when tapped (not called while disabled)
//      disabled — optional; greys it out and ignores taps
//      color    — optional; the button colour (default SET_BUTTON_COLOR), e.g. the red Stop
//
//  2) NOTES
//    A thin wrapper (user, 2026-12-30): MyButton never looks at the screen size, so the phone /
//    tablet choice (APP_BUTTON_SIZES by useIsTablet) is made here once instead of at every call.
//    The look was bridgequiz's "Show available sets" button and its grey disabled button.
//
//  3) CHANGE HISTORY
//    2026-12-24 — new: chess.com download (PLAN_chesscom-download)
//    2026-12-25 — optional color prop (default unchanged), for the analysis Stop button
//    2026-12-28 — size by device: phone 6 / 10 / 14, tablet 12 / 14 / 16 (PLAN_phone-test-1-0-11)
//    2026-12-30 — draws rs7-shared-native's MyButton (corners 6, was 8); props unchanged
//                 (PLAN_shared-1-0-5-my-components)
//==============================================================================================

import { MyButton } from 'rs7-shared-native/MyButton'

import { APP_BUTTON_DISABLED_COLOR, APP_BUTTON_SIZES, SET_BUTTON_COLOR } from '@/constants'
import { useIsTablet } from '@/deviceLayout'

type Props = {
  label: string
  onPress: () => void
  disabled?: boolean
  color?: string
}

export default function AppButton(props: Props) {
  const { label, onPress, disabled = false, color = SET_BUTTON_COLOR } = props

  const isTablet = useIsTablet()

  const size = isTablet ? APP_BUTTON_SIZES.tablet : APP_BUTTON_SIZES.phone

  return (
    <MyButton onPress={onPress} disabled={disabled} backgroundColor={color} disabledBackgroundColor={APP_BUTTON_DISABLED_COLOR} size={size}>
      {label}
    </MyButton>
  )
}

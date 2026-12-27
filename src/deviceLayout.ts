//==============================================================================================
//  1) DESCRIPTION
//    useIsTablet — whether the app is on a tablet: the screen's shorter side is at least
//    TABLET_MIN_SHORT_SIDE dp (Android's sw600dp). A phone gets the reduced layout and small
//    buttons; a tablet the full layout.
//
//    Returns:
//      true on a tablet, false on a phone
//
//  2) NOTES
//    Uses the shorter side, so turning the device never changes the answer. Sizes are dp
//    (density-independent), not pixels. Updates when the window changes size.
//
//  3) CHANGE HISTORY
//    2026-12-28 — new: phone / tablet layouts (PLAN_phone-test-1-0-11)
//==============================================================================================

import { useWindowDimensions } from 'react-native'

import { TABLET_MIN_SHORT_SIDE } from '@/constants'

export function useIsTablet(): boolean {
  const windowSize = useWindowDimensions()
  const shortSide = Math.min(windowSize.width, windowSize.height)
  const isTablet = shortSide >= TABLET_MIN_SHORT_SIDE
  return isTablet
}

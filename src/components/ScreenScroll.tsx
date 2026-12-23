//==============================================================================================
//  1) DESCRIPTION
//    ScreenScroll — the scrolling page every screen is built on: padding around the content,
//    a gap between items, and extra space at the bottom for the phone's own navigation bar
//    (e.g. Samsung's back / home / recent buttons), so the last item can always be scrolled
//    clear of it and tapped.
//
//    Parameters:
//      children — the screen's content
//      gap      — space between items; defaults to 10
//      ref      — optional, for screens that scroll themselves
//
//  2) NOTES
//    Android draws apps edge to edge, under the navigation bar. The bar's height comes from
//    react-native-safe-area-context (installed with Expo Router, whose root already provides
//    it) and is added to the bottom padding.
//
//  3) CHANGE HISTORY
//    2026-12-20 — new: "Show available sets" sat behind the Samsung buttons
//    2026-12-24 — copied from rs7-bridgequiz-native unchanged
//==============================================================================================

import type { ReactNode, Ref } from 'react'
import { ScrollView, type ScrollViewInstance } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

const SCREEN_PADDING = 16
const SCREEN_GAP = 10

type Props = {
  children: ReactNode
  gap?: number
  ref?: Ref<ScrollViewInstance>
}

export default function ScreenScroll(props: Props) {
  const { children, gap = SCREEN_GAP, ref } = props
  const insets = useSafeAreaInsets()

  const contentStyle = { padding: SCREEN_PADDING, gap, paddingBottom: SCREEN_PADDING + insets.bottom }

  return (
    <ScrollView ref={ref} contentContainerStyle={contentStyle}>
      {children}
    </ScrollView>
  )
}

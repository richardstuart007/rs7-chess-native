//==============================================================================================
//  1) DESCRIPTION
//    ListBox — the pale green box, outlined in the top bar's colour, around a list of ListRows:
//    on the Games screen, the month's games. One component, so a change to its look is made
//    once. The box itself is not tappable; the rows inside it are.
//
//    Parameters:
//      heading  — optional bold title at the top of the box
//      children — the rows
//
//  3) CHANGE HISTORY
//    2026-12-20 — new: home's author box, now shared with the Subject screen
//    2026-12-20 — outline dark green, 2 wide, like the question set box (was thin beige-grey)
//    2026-12-20 — text in the app's own font (APP_FONTS)
//    2026-12-20 — heading AUTHOR_COLOR, size 16 (was APP_BAR_COLOR, 20)
//    2026-12-24 — copied from rs7-bridgequiz-native unchanged
//==============================================================================================

import type { ReactNode } from 'react'
import { StyleSheet, Text, View } from 'react-native'

import { APP_BAR_COLOR, APP_FONTS, APP_PALE_COLOR, AUTHOR_COLOR } from '@/constants'

type Props = {
  heading?: string
  children: ReactNode
}

export default function ListBox(props: Props) {
  const { heading, children } = props

  const showHeading = heading !== undefined

  return (
    <View style={styles.box}>
      {showHeading && <Text style={styles.heading}>{heading}</Text>}
      {children}
    </View>
  )
}

const styles = StyleSheet.create({
  box: {
    gap: 10,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: APP_BAR_COLOR,
    backgroundColor: APP_PALE_COLOR,
    padding: 12
  },
  heading: { fontFamily: APP_FONTS.bold, fontSize: 16, color: AUTHOR_COLOR }
})

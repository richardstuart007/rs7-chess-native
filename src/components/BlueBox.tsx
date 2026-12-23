//==============================================================================================
//  1) DESCRIPTION
//    BlueBox — the light blue box with a blue outline and black text that names what is open:
//    the active player on the Games screen. The box itself is not tappable; the Games screen
//    wraps it in a Pressable.
//
//    Parameters:
//      label       — optional small plain text before the name, on its line ('Player:')
//      title       — the bold name; a long one wraps
//      buttonLabel — optional button drawn right after the name, about as high as its letters ('Change')
//      detail      — optional second line
//
//  3) CHANGE HISTORY
//    2026-12-20 — new: home's question set box, now shared with the Quiz screen and score page
//    2026-12-24 — copied from rs7-bridgequiz-native unchanged
//==============================================================================================

import { StyleSheet, Text, View } from 'react-native'

import { APP_FONTS, SET_BOX_COLOR, SET_BUTTON_COLOR } from '@/constants'

const TITLE_LINE_HEIGHT = 28
const BUTTON_HEIGHT = 22

type Props = {
  label?: string
  title: string
  buttonLabel?: string
  detail?: string
}

export default function BlueBox(props: Props) {
  const { label, title, buttonLabel, detail } = props

  const showLabel = label !== undefined
  const labelText = `${label} `
  const showButton = buttonLabel !== undefined
  const showDetail = detail !== undefined

  return (
    <View style={styles.box}>
      <View style={styles.titleRow}>
        <Text style={styles.title}>
          {showLabel && <Text style={styles.label}>{labelText}</Text>}
          {title}
        </Text>
        {showButton && (
          <View style={styles.button}>
            <Text style={styles.buttonText}>{buttonLabel}</Text>
          </View>
        )}
      </View>
      {showDetail && <Text style={styles.detail}>{detail}</Text>}
    </View>
  )
}

const styles = StyleSheet.create({
  box: {
    borderRadius: 8,
    borderWidth: 2,
    borderColor: SET_BUTTON_COLOR,
    backgroundColor: SET_BOX_COLOR,
    paddingVertical: 10,
    paddingHorizontal: 14,
    gap: 4
  },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  title: {
    flexShrink: 1,
    fontFamily: APP_FONTS.bold,
    fontSize: 20,
    lineHeight: TITLE_LINE_HEIGHT,
    color: '#000000'
  },
  label: { fontFamily: APP_FONTS.regular, fontSize: 14 },
  button: {
    height: BUTTON_HEIGHT,
    justifyContent: 'center',
    borderRadius: 6,
    backgroundColor: SET_BUTTON_COLOR,
    paddingHorizontal: 12
  },
  buttonText: { fontFamily: APP_FONTS.bold, fontSize: 13, lineHeight: 18, color: '#ffffff' },
  detail: { fontFamily: APP_FONTS.regular, fontSize: 14, color: '#000000' }
})

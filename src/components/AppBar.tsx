//==============================================================================================
//  1) DESCRIPTION
//    AppBar — the app's own top bar: the app name in white, centred on lime green (dark
//    red in the test build), with a white back arrow when there is a screen to go back to. On every screen, through
//    the navigator's header option (_layout.tsx).
//
//    Parameters:
//      title    — the text, 'rs7 Chess' ('rs7 Chess (test)' in the test build)
//      showBack — whether to show the back arrow
//
//  2) NOTES
//    The navigator's standard bar cannot be given a height (64 on web, about 56 on Android), so
//    this bar replaces it at APP_BAR_HEIGHT on every device. On a phone the strip behind the
//    clock and battery (the top safe-area inset) is added above in the same colour.
//    An equal space is kept on each side of the title so it stays centred with the arrow
//    showing. The title grows with the phone's text size only as far as the bar has room for.
//
//  3) CHANGE HISTORY
//    2026-12-20 — new: a lower top bar
//    2026-12-21 — dark red in the test build
//    2026-12-24 — copied from rs7-bridgequiz-native unchanged (bar colour from APP_BAR_COLOR)
//==============================================================================================

import { router } from 'expo-router'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { APP_BAR_COLOR, APP_BAR_HEIGHT, APP_BAR_TEST_COLOR, APP_FONTS, TEST_BUILD } from '@/constants'

const MAX_TEXT_SCALE = 1.4

const BAR_COLOR = TEST_BUILD ? APP_BAR_TEST_COLOR : APP_BAR_COLOR

type Props = {
  title: string
  showBack: boolean
}

export default function AppBar(props: Props) {
  const { title, showBack } = props
  const insets = useSafeAreaInsets()

  const barStyle = [styles.bar, { paddingTop: insets.top }]

  return (
    <View style={barStyle}>
      <View style={styles.row}>
        <View style={styles.side}>
          {showBack && (
            <Pressable onPress={goBack} style={styles.back} accessibilityRole='button' accessibilityLabel='Back'>
              <Text style={styles.arrow} allowFontScaling={false}>
                ←
              </Text>
            </Pressable>
          )}
        </View>
        <Text style={styles.title} numberOfLines={1} maxFontSizeMultiplier={MAX_TEXT_SCALE} accessibilityRole='header'>
          {title}
        </Text>
        <View style={styles.side} />
      </View>
    </View>
  )
}

//----------------------------------------------------------------------------------------------
//  goBack — returns to the previous screen
//----------------------------------------------------------------------------------------------
function goBack(): void {
  router.back()
}

const styles = StyleSheet.create({
  bar: { backgroundColor: BAR_COLOR },
  row: { height: APP_BAR_HEIGHT, flexDirection: 'row', alignItems: 'center' },
  side: { width: APP_BAR_HEIGHT, height: APP_BAR_HEIGHT },
  back: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  arrow: { color: '#ffffff', fontSize: 24, lineHeight: 28 },
  title: { flex: 1, fontFamily: APP_FONTS.bold, fontSize: 18, color: '#ffffff', textAlign: 'center' }
})

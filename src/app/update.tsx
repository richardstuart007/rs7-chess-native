//==============================================================================================
//  1) DESCRIPTION
//    UpdateScreen — "Update rs7 Chess": a Download update button (opens the fixed GitHub download
//    of the newest APK in the browser) above plain-language steps for installing an update on
//    Android, including the "unknown apps", Play Protect and Samsung Auto Blocker prompts.
//
//  2) NOTES
//    Opened from the update banner on the Games screen. Copied from rs7-bridgequiz-native's
//    update.tsx: app names changed, shared MyScreenScroll and MyButton, a failure logged with
//    write_logging.
//
//  3) CHANGE HISTORY
//    2026-12-30 — new: copied from rs7-bridgequiz-native (PLAN_games-analysis-app S30)
//==============================================================================================

import { Linking, StyleSheet, Text, View } from 'react-native'
import { MyButton } from 'rs7-shared-native/MyButton'
import MyScreenScroll from 'rs7-shared-native/MyScreenScroll'
import { write_logging } from 'rs7-shared-native/write_logging'

import { ANDROID_APK_URL, APP_FONTS, SET_BUTTON_COLOR } from '@/constants'

const UPDATE_STEPS = [
  'Tap Download update. Your browser downloads the new version.',
  'If it warns the file may be harmful, tap Download anyway.',
  'Open the download (tap the notification, or My Files › Downloads › rs7Chess.apk).',
  'Tap Update. If asked, allow your browser to install apps: Settings → Allow from this source, then go back and tap Update again.',
  'If Play Protect warns you, tap More details → Install anyway.',
  'If a Samsung phone says Auto Blocker blocked it: Settings → Security and privacy → Auto Blocker → Off, then try again (you can turn it back on afterwards).'
]

const DOWNLOAD_BUTTON_SIZE = { paddingVertical: 16, paddingHorizontal: 14, fontSize: 18 }

export default function UpdateScreen() {
  const steps = UPDATE_STEPS.map((text, index) => ({ key: String(index), label: `${index + 1}.`, text }))

  return (
    <MyScreenScroll gap={12}>
      <MyButton onPress={openDownload} backgroundColor={SET_BUTTON_COLOR} size={DOWNLOAD_BUTTON_SIZE}>
        Download update
      </MyButton>
      <Text style={styles.heading}>How to update</Text>
      {steps.map(step => (
        <View key={step.key} style={styles.step}>
          <Text style={styles.stepNumber}>{step.label}</Text>
          <Text style={styles.stepText}>{step.text}</Text>
        </View>
      ))}
    </MyScreenScroll>
  )
}

//----------------------------------------------------------------------------------------------
//  openDownload — opens the newest APK download in the phone's browser
//----------------------------------------------------------------------------------------------
async function openDownload(): Promise<void> {
  try {
    await Linking.openURL(ANDROID_APK_URL)
  } catch (error) {
    write_logging({
      lg_caller: 'update',
      lg_functionname: 'openDownload',
      lg_msg: 'Update download could not be opened: ' + (error as Error).message,
      lg_severity: 'E'
    })
  }
}

const styles = StyleSheet.create({
  heading: { fontFamily: APP_FONTS.bold, fontSize: 17, marginTop: 8 },
  step: { flexDirection: 'row', gap: 8 },
  stepNumber: { fontFamily: APP_FONTS.bold, fontSize: 15, width: 22 },
  stepText: { flex: 1, fontFamily: APP_FONTS.regular, fontSize: 15, lineHeight: 21 }
})

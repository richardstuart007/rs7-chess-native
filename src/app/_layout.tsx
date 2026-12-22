//==============================================================================================
//  1) DESCRIPTION
//    RootLayout — the app's navigator. For the engine test there is one screen (index); the
//    title says it is the engine test, with "(test)" in the test build.
//
//  3) CHANGE HISTORY
//    2026-12-23 — new: engine test
//==============================================================================================

import { Stack } from 'expo-router'
import { StatusBar } from 'expo-status-bar'

import { TEST_BUILD } from '@/constants'

const APP_TITLE = TEST_BUILD ? 'rs7 Chess engine test (test)' : 'rs7 Chess engine test'
const INDEX_OPTIONS = { title: APP_TITLE }

export default function RootLayout() {
  return (
    <>
      <StatusBar style='dark' />
      <Stack>
        <Stack.Screen name='index' options={INDEX_OPTIONS} />
      </Stack>
    </>
  )
}

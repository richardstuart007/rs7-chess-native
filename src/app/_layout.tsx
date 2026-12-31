//==============================================================================================
//  1) DESCRIPTION
//    RootLayout — the app's navigator: a stack of the Games screen (index), the Player screen
//    and the engine test, inside PlayerProvider (every screen shares the players held and the
//    active player) and GlobalFilterProvider (the filters every screen shares). Every screen has the same top bar: MyAppBar, the app name in white on lime
//    green; in the test build "(test)" follows the name and the bar is dark red.
//
//  2) NOTES
//    MyAppBar always shows the app name; the screens' own titles below are not shown on a phone.
//    The phone's clock / battery icons are white, to read on the bar.
//
//    The app's font (APP_FONTS) is bundled. Nothing is drawn until it is loaded; if loading fails
//    the app carries on with the phone's own font. Nothing is drawn either until the database
//    (readDatabaseName: the one the last sync made) has started; if that fails the app carries on without it.
//
//    The owner screen (the log) opens on a long press on the app name in the top bar, in the
//    live app and the test build; nothing links to it.
//
//    Copied from rs7-bridgequiz-native's _layout.tsx: app name, provider and screens changed.
//
//    app.json lets the app turn ("orientation": "default"); a phone is locked upright here
//    (expo-screen-orientation), a tablet may turn (useIsTablet).
//
//  3) CHANGE HISTORY
//    2026-12-23 — new: engine test (one screen)
//    2026-12-24 — bridgequiz's frame: font, AppBar on every screen, PlayerProvider; screens
//                 index (Games), players, engine-test
//    2026-12-24 — compare screen (engine compare, PLAN_engine-compare)
//    2026-12-25 — game screen (Game review); everything inside GestureHandlerRootView, which the
//                 chessboard's gestures need (PLAN_game-review)
//    2026-12-29 — a phone is locked upright, a tablet may turn (PLAN_phone-test-1-0-12)
//    2026-12-29 — AppBar from rs7-shared-native, given TEST_BUILD and APP_BAR_COLOR
//                 (PLAN_use-shared-native)
//    2026-12-30 — the database is started (db_start) before the first screen; owner screen,
//                 opened by a long press on the app name; orientation failure logged with
//                 write_logging (PLAN_use-shared-native)
//    2026-12-30 — update screen (PLAN_games-analysis-app S30)
//    2026-12-30 — graph screen; GlobalFilterProvider (PLAN_games-analysis-app T4, T7)
//    2026-12-31 — openings screen (PLAN_games-analysis-app W4)
//    2026-12-31 — opens the database the last sync made (PLAN_games-analysis-app Z4)
//    2027-01-01 — sync screen (PLAN_games-analysis-app Z13)
//==============================================================================================

import { SourceSans3_400Regular } from '@expo-google-fonts/source-sans-3/400Regular'
import { SourceSans3_700Bold } from '@expo-google-fonts/source-sans-3/700Bold'
import { SourceSans3_700Bold_Italic } from '@expo-google-fonts/source-sans-3/700Bold_Italic'
import { useFonts } from 'expo-font'
import { router, Stack } from 'expo-router'
import { lockAsync, OrientationLock, unlockAsync } from 'expo-screen-orientation'
import { StatusBar } from 'expo-status-bar'
import { useEffect, useState } from 'react'
import { StyleSheet } from 'react-native'
import { GestureHandlerRootView } from 'react-native-gesture-handler'
import MyAppBar from 'rs7-shared-native/MyAppBar'
import { db_start } from 'rs7-shared-native/db_start'
import { write_logging } from 'rs7-shared-native/write_logging'

import { APP_BAR_COLOR, SCHEMA_STEPS, TEST_BUILD } from '@/constants'
import { useIsTablet } from '@/deviceLayout'
import { readDatabaseName } from '@/gameStore'
import { GlobalFilterProvider } from '@/globalFilterContext'
import { PlayerProvider } from '@/playerContext'

const APP_NAME = TEST_BUILD ? 'rs7 Chess (test)' : 'rs7 Chess'

const SCREEN_OPTIONS = { header: renderAppBar }

export default function RootLayout() {
  const [fontsLoaded, fontsError] = useFonts({
    SourceSans3_400Regular,
    SourceSans3_700Bold,
    SourceSans3_700Bold_Italic
  })
  const [isDbStarted, setIsDbStarted] = useState(false)
  const isTablet = useIsTablet()

  //
  //  The database on the phone (the log, later the app's tables): opened once, before the first
  //  screen. If it fails the app carries on (db_start has logged why; write_logging then prints
  //  to the console)
  //
  useEffect(() => {
    async function startDatabase() {
      const databaseName = await readDatabaseName()
      await db_start({ isTestBuild: TEST_BUILD, databaseName, schemaSteps: SCHEMA_STEPS })
      setIsDbStarted(true)
    }
    startDatabase()
  }, [])

  //
  //  A phone stays upright; a tablet may turn (its Game review has a sideways layout)
  //
  useEffect(() => {
    async function setOrientation() {
      try {
        if (isTablet) await unlockAsync()
        else await lockAsync(OrientationLock.PORTRAIT_UP)
      } catch (error) {
        write_logging({
          lg_caller: '_layout',
          lg_functionname: 'setOrientation',
          lg_msg: 'Screen orientation not set: ' + (error as Error).message,
          lg_severity: 'W'
        })
      }
    }
    setOrientation()
  }, [isTablet])

  const isWaitingForFonts = !fontsLoaded && fontsError === null
  const isWaiting = isWaitingForFonts || !isDbStarted

  if (isWaiting) return null

  return (
    <GestureHandlerRootView style={styles.root}>
      <PlayerProvider>
        <GlobalFilterProvider>
          <StatusBar style='light' />
          <Stack screenOptions={SCREEN_OPTIONS}>
            <Stack.Screen name='index' options={{ title: APP_NAME }} />
            <Stack.Screen name='players' options={{ title: 'Players' }} />
            <Stack.Screen name='engine-test' options={{ title: 'Engine test' }} />
            <Stack.Screen name='compare' options={{ title: 'Engine compare' }} />
            <Stack.Screen name='game' options={{ title: 'Game review' }} />
            <Stack.Screen name='graph' options={{ title: 'Rating Graph' }} />
            <Stack.Screen name='openings' options={{ title: 'Openings' }} />
            <Stack.Screen name='sync' options={{ title: 'Sync' }} />
            <Stack.Screen name='owner' options={{ title: 'Owner' }} />
            <Stack.Screen name='update' options={{ title: 'Update rs7 Chess' }} />
          </Stack>
        </GlobalFilterProvider>
      </PlayerProvider>
    </GestureHandlerRootView>
  )
}

//----------------------------------------------------------------------------------------------
//  renderAppBar — every screen's top bar
//  Params:  back — set by the navigator when there is a screen to go back to
//----------------------------------------------------------------------------------------------
function renderAppBar({ back }: { back?: object }) {
  const showBack = back !== undefined
  return (
    <MyAppBar
      title={APP_NAME}
      showBack={showBack}
      isTestBuild={TEST_BUILD}
      backgroundColor={APP_BAR_COLOR}
      onTitleLongPress={openOwner}
    />
  )
}

//----------------------------------------------------------------------------------------------
//  openOwner — opens the owner page (the log on this phone); only from a long press on the
//  app name, never from a link or button
//----------------------------------------------------------------------------------------------
function openOwner(): void {
  router.navigate('/owner')
}

const styles = StyleSheet.create({
  root: { flex: 1 }
})

/// <reference types="node" />
//==============================================================================================
//  1) DESCRIPTION
//    appConfig — Expo's app config. Takes app.json as it is, limits the Android build to 64-bit
//    ARM phones (withArm64Only) and, in the test build only, gives the app its own package name,
//    display name and link scheme, so the test app installs alongside the real one on the same
//    phone.
//
//    Parameters:
//      context.config — the expo settings read from app.json
//
//    Returns:
//      the expo settings: app.json plus the arm64-only step, with the test values when
//      EXPO_PUBLIC_DISTRIBUTION is 'test' (set by eas.json's `test` profile)
//
//  2) NOTES
//    The test values live here rather than in src/constants.ts because this file runs in Node
//    at build time, before the app exists; src/constants.ts is the app's own constants file.
//    Copied from rs7-bridgequiz-native's app.config.ts (names changed) plus withArm64Only.
//
//  3) CHANGE HISTORY
//    2026-12-23 — new: test build variant (from rs7-bridgequiz-native) and withEngineAssets
//    2026-12-23 — withArm64Only: build for arm64-v8a only (E-R0c, APK was 530 MB)
//    2026-12-24 — withEngineAssets removed with the WASM engine (it failed on the phone)
//==============================================================================================

import type { ConfigContext, ExpoConfig } from 'expo/config'
import { withGradleProperties } from 'expo/config-plugins'

const TEST_DISTRIBUTION = 'test'
const TEST_NAME = 'rs7 Chess (test)'
const TEST_PACKAGE = 'com.richardstuart007.rs7chessnative.test'
const TEST_SCHEME = 'rs7chessnative-test'

//
//  CPU types the Android app is built for (E-R0c, agreed 2026-12-23): 64-bit ARM only, the type
//  in every recent Samsung. Expo's default is all four, which put the 113 MB native engine in the
//  APK four times. Kept in step with the abiFilters in patches/dawikk-stockfish+0.9.87.patch.
//
const ANDROID_ARCHITECTURES_PROPERTY = 'reactNativeArchitectures'
const ANDROID_ARCHITECTURES = 'arm64-v8a'

export default function appConfig(context: ConfigContext): ExpoConfig {
  const config = context.config as ExpoConfig
  const configArm64 = withArm64Only(config)
  const isTestBuild = process.env.EXPO_PUBLIC_DISTRIBUTION === TEST_DISTRIBUTION
  if (!isTestBuild) return configArm64

  //
  //  Only the identity changes; every other setting stays as in app.json
  //
  const testConfig: ExpoConfig = {
    ...configArm64,
    name: TEST_NAME,
    scheme: TEST_SCHEME,
    android: { ...configArm64.android, package: TEST_PACKAGE }
  }
  return testConfig
}

//----------------------------------------------------------------------------------------------
//  withArm64Only — sets the generated Android project's gradle.properties so the app (and every
//  native library in it) is built for 64-bit ARM only
//
//  Params:
//    config — the expo settings to extend
//
//  Returns:
//    the expo settings with the gradle.properties change added
//----------------------------------------------------------------------------------------------
function withArm64Only(config: ExpoConfig): ExpoConfig {
  const result = withGradleProperties(config, setArchitectures)
  return result
}

//----------------------------------------------------------------------------------------------
//  setArchitectures — the gradle.properties step itself: replaces the reactNativeArchitectures
//  line (or adds it if missing)
//
//  Params:
//    modConfig — Expo's config for the step; modResults is the list of gradle.properties lines
//
//  Returns:
//    modConfig with the line set, as Expo's step API requires
//----------------------------------------------------------------------------------------------
function setArchitectures<T extends { modResults: { type: string; key?: string; value?: string }[] }>(modConfig: T): T {
  //
  //  Drop any existing reactNativeArchitectures line, then add ours
  //
  const otherLines = modConfig.modResults.filter(line => !(line.type === 'property' && line.key === ANDROID_ARCHITECTURES_PROPERTY))
  modConfig.modResults = [...otherLines, { type: 'property', key: ANDROID_ARCHITECTURES_PROPERTY, value: ANDROID_ARCHITECTURES }]
  return modConfig
}

/// <reference types="node" />
//==============================================================================================
//  1) DESCRIPTION
//    appConfig — Expo's app config. Takes app.json as it is, adds the engine-files build step
//    (withEngineAssets) and, in the test build only, gives the app its own package name, display
//    name and link scheme, so the test app installs alongside the real one on the same phone.
//
//    Parameters:
//      context.config — the expo settings read from app.json
//
//    Returns:
//      the expo settings: app.json plus the engine-files step, with the test values when
//      EXPO_PUBLIC_DISTRIBUTION is 'test' (set by eas.json's `test` profile)
//
//  2) NOTES
//    The test values live here rather than in src/constants.ts because this file runs in Node
//    at build time, before the app exists; src/constants.ts is the app's own constants file.
//    Copied from rs7-bridgequiz-native's app.config.ts (names changed) plus withEngineAssets.
//
//  3) CHANGE HISTORY
//    2026-12-23 — new: test build variant (from rs7-bridgequiz-native) and withEngineAssets
//==============================================================================================

import { cpSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'
import type { ConfigContext, ExpoConfig } from 'expo/config'
import { withDangerousMod } from 'expo/config-plugins'

const TEST_DISTRIBUTION = 'test'
const TEST_NAME = 'rs7 Chess (test)'
const TEST_PACKAGE = 'com.richardstuart007.rs7chessnative.test'
const TEST_SCHEME = 'rs7chessnative-test'

//
//  Engine files for the WebView engine (route b): copied from assets/engine into the Android
//  app's own assets, where the WebView opens them as file:///android_asset/engine/...
//
const ENGINE_SOURCE_FOLDER = join('assets', 'engine')
const ENGINE_ANDROID_FOLDER = join('android', 'app', 'src', 'main', 'assets', 'engine')

export default function appConfig(context: ConfigContext): ExpoConfig {
  const config = context.config as ExpoConfig
  const configWithEngine = withEngineAssets(config)
  const isTestBuild = process.env.EXPO_PUBLIC_DISTRIBUTION === TEST_DISTRIBUTION
  if (!isTestBuild) return configWithEngine

  //
  //  Only the identity changes; every other setting stays as in app.json
  //
  const testConfig: ExpoConfig = {
    ...configWithEngine,
    name: TEST_NAME,
    scheme: TEST_SCHEME,
    android: { ...configWithEngine.android, package: TEST_PACKAGE }
  }
  return testConfig
}

//----------------------------------------------------------------------------------------------
//  withEngineAssets — adds a step to Expo's Android prebuild that copies assets/engine (the
//  WebView engine's HTML page, stockfish.js and its .wasm) into the generated Android project's
//  assets folder, so they ship inside the APK and load with no internet
//
//  Params:
//    config — the expo settings to extend
//
//  Returns:
//    the expo settings with the copy step added
//----------------------------------------------------------------------------------------------
function withEngineAssets(config: ExpoConfig): ExpoConfig {
  const result = withDangerousMod(config, ['android', copyEngineFiles])
  return result
}

//----------------------------------------------------------------------------------------------
//  copyEngineFiles — the prebuild step itself: copies the engine folder into the Android
//  project (overwriting any earlier copy)
//
//  Params:
//    modConfig — Expo's config for the step; modRequest.projectRoot is the project folder
//
//  Returns:
//    modConfig unchanged, as Expo's step API requires
//----------------------------------------------------------------------------------------------
async function copyEngineFiles<T extends { modRequest: { projectRoot: string } }>(modConfig: T): Promise<T> {
  const projectRoot = modConfig.modRequest.projectRoot
  const source = join(projectRoot, ENGINE_SOURCE_FOLDER)
  const destination = join(projectRoot, ENGINE_ANDROID_FOLDER)
  mkdirSync(destination, { recursive: true })
  cpSync(source, destination, { recursive: true })
  return modConfig
}

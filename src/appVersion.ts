//==============================================================================================
//  1) DESCRIPTION
//    appVersion — the installed app version, for the version footer and the User-Agent sent to
//    chess.com.
//
//    Exports:
//      appVersion — installed version from app.json (expo.version), e.g. '1.0.1'
//
//  2) NOTES
//    Copied from rs7-bridgequiz-native's appVersion.ts, appVersion only. Its release check
//    (latestReleaseVersion, isNewerVersion) comes later with the update banner.
//
//  3) CHANGE HISTORY
//    2026-12-24 — copied from rs7-bridgequiz-native (appVersion only)
//==============================================================================================

import Constants from 'expo-constants'

//----------------------------------------------------------------------------------
//  appVersion — installed version from app.json (expo.version)
//  Returns: e.g. '1.0.1', or '' if unavailable
//----------------------------------------------------------------------------------
export function appVersion(): string {
  const version = Constants.expoConfig?.version ?? ''
  return version
}

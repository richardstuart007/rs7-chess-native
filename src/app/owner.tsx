//==============================================================================================
//  1) DESCRIPTION
//    OwnerScreen — "Owner": rs7-shared-native's owner page with one tab, Logging (the log kept on
//    this phone, xlg_logging, with Truncate Logging).
//
//  2) NOTES
//    Opened only by a long press on the app name in the top bar (_layout.tsx openOwner), in the
//    live app and the test build. Nothing links to it: it is hidden, not locked.
//    The app's fonts are the package defaults, so none are passed.
//
//  3) CHANGE HISTORY
//    2026-12-30 — new (PLAN_use-shared-native)
//==============================================================================================

import OwnerPage from 'rs7-shared-native/OwnerPage'
import OwnerTableLogging from 'rs7-shared-native/OwnerTableLogging'

const OWNER_TABS = [{ label: 'Logging', content: <OwnerTableLogging /> }]

export default function OwnerScreen() {
  return <OwnerPage tabs={OWNER_TABS} />
}

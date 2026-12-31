//==============================================================================================
//  1) DESCRIPTION
//    SyncScreen — "Sync with the web": how fresh the data on the tablet is, and Sync now, which
//    makes the tablet's games, positions and analysis the same as rs7-chess's, then restarts the
//    app.
//
//  2) NOTES
//    Opened by the Sync button on the Games and Players screens. The data is the snapshot last
//    uploaded to R2; the work is in snapshotStore.ts, run by PlayerProvider so that no download
//    starts meanwhile. In the style of players.tsx.
//
//  3) CHANGE HISTORY
//    2027-01-01 — new (PLAN_games-analysis-app Z13)
//==============================================================================================

import { useState } from 'react'
import { StyleSheet, Text } from 'react-native'
import MyScreenScroll from 'rs7-shared-native/MyScreenScroll'

import AppButton from '@/components/AppButton'
import { APP_FONTS } from '@/constants'
import { usePlayers } from '@/playerContext'
import { syncedText } from '@/syncedText'

export default function SyncScreen() {
  const [progressText, setProgressText] = useState('')
  const [message, setMessage] = useState('')

  const { syncedAt, isSyncing, syncWithWeb } = usePlayers()

  //----------------------------------------------------------------------------------------------
  //  handleSync — runs the sync; the app restarts when it is done
  //----------------------------------------------------------------------------------------------
  async function handleSync(): Promise<void> {
    setMessage('')
    const synced = await syncWithWeb(setProgressText)
    setProgressText('')
    if (!synced.ok) setMessage(synced.error)
  }

  const lastSyncText = syncedAt === null ? 'Not synced yet.' : `${syncedText(syncedAt)}.`
  const syncLabel = isSyncing ? 'Syncing…' : 'Sync now'
  const showProgress = progressText !== ''
  const showMessage = message !== ''

  return (
    <MyScreenScroll>
      <Text style={styles.heading}>Sync with the web</Text>
      <Text style={styles.note}>
        Copies the games, positions and analysis from rs7-chess to this tablet. Deeper analysis and newer games on this tablet are kept.
        Nothing is sent to the web.
      </Text>
      <Text style={styles.note}>{lastSyncText}</Text>
      <Text style={styles.note}>
        Downloads about 120 MB, so use Wi-Fi and keep the app open. The app restarts when it is done.
      </Text>
      <AppButton label={syncLabel} onPress={handleSync} disabled={isSyncing} />
      {showProgress && <Text style={styles.note}>{progressText}</Text>}
      {showMessage && <Text style={styles.message}>{message}</Text>}
    </MyScreenScroll>
  )
}

const styles = StyleSheet.create({
  heading: { fontFamily: APP_FONTS.bold, fontSize: 20, color: '#000000', marginTop: 8 },
  note: { fontFamily: APP_FONTS.regular, fontSize: 14, color: '#000000' },
  message: { fontFamily: APP_FONTS.bold, fontSize: 14, color: '#000000' }
})

//==============================================================================================
//  1) DESCRIPTION
//    PlayersScreen — "Players": the players on this phone, each with Use (or "In use"); then
//    "Add a player": a chess.com username box and Download; and a button to the Sync screen.
//
//  2) NOTES
//    The app goes online only on Download. Download checks the name with chess.com (K1),
//    stores the player's archive list and newest month (K2), makes the player active and goes
//    back to the Games screen; a player with no games at all gets a message and nothing is
//    stored. Use makes a held player active and goes back. The Games screen opens this screen
//    with replace when there is no player yet, so "back" there means opening the Games screen.
//    Copied from rs7-bridgequiz-native's sets.tsx.
//
//  3) CHANGE HISTORY
//    2026-12-24 — new: chess.com download (PLAN_chesscom-download)
//    2026-12-30 — the username box is rs7-shared-native's MyInput (fixed height 36)
//                 (PLAN_shared-1-0-5-my-components)
//    2026-12-31 — Download works on the first tap while the keyboard is open
//                 (PLAN_games-analysis-app U4)
//    2026-12-31 — a synced player shows when that was (PLAN_games-analysis-app Z4)
//    2027-01-01 — Sync with the web, also the way to start a new tablet (PLAN_games-analysis-app Z13)
//==============================================================================================

import { router } from 'expo-router'
import { useState } from 'react'
import { StyleSheet, Text } from 'react-native'
import { MyInput } from 'rs7-shared-native/MyInput'
import MyScreenScroll from 'rs7-shared-native/MyScreenScroll'

import AppButton from '@/components/AppButton'
import PlayerRow, { type PlayerAction } from '@/components/PlayerRow'
import { APP_FONTS, SET_BUTTON_COLOR } from '@/constants'
import { usePlayers } from '@/playerContext'
import { syncedText } from '@/syncedText'
import type { HeldPlayer } from '@/types'

export default function PlayersScreen() {
  const [typedName, setTypedName] = useState('')
  const [isDownloading, setIsDownloading] = useState(false)
  const [message, setMessage] = useState('')

  const { players, activeUsername, choosePlayer, addPlayer, isSyncing } = usePlayers()

  //----------------------------------------------------------------------------------------------
  //  handleUse — makes a held player active, then goes to the Games screen
  //  Params:  username — the player
  //----------------------------------------------------------------------------------------------
  async function handleUse(username: string): Promise<void> {
    await choosePlayer(username)
    goToGames()
  }

  //----------------------------------------------------------------------------------------------
  //  handleDownload — checks the typed name with chess.com, downloads the player's newest month
  //  and makes them active, then goes to the Games screen
  //----------------------------------------------------------------------------------------------
  async function handleDownload(): Promise<void> {
    setIsDownloading(true)
    setMessage('')
    const result = await addPlayer(typedName)
    setIsDownloading(false)
    if (!result.ok) {
      setMessage(result.error)
      return
    }
    setTypedName('')
    goToGames()
  }

  const heldRows = players.map(player => ({
    player,
    detail: playerDetail(player),
    isActive: player.username === activeUsername,
    actions: heldActions(player, player.username === activeUsername, handleUse)
  }))
  const showNoPlayers = players.length === 0
  const showMessage = message !== ''
  const downloadLabel = isDownloading ? 'Downloading…' : 'Download'
  const isDownloadDisabled = isDownloading || isSyncing || typedName.trim() === ''

  return (
    <MyScreenScroll keyboardShouldPersistTaps='handled'>
      <Text style={styles.heading}>Players on this phone</Text>
      {showNoPlayers && <Text style={styles.note}>No players yet. Add one below.</Text>}
      {heldRows.map(heldRow => (
        <PlayerRow
          key={heldRow.player.username}
          username={heldRow.player.username}
          detail={heldRow.detail}
          isActive={heldRow.isActive}
          actions={heldRow.actions}
        />
      ))}

      <Text style={styles.heading}>Add a player</Text>
      <Text style={styles.note}>Downloads the player&apos;s games from chess.com. Nothing about you is sent.</Text>
      <MyInput
        borderColor={SET_BUTTON_COLOR}
        value={typedName}
        onChangeText={setTypedName}
        placeholder='chess.com username'
        autoCapitalize='none'
        autoCorrect={false}
        editable={!isDownloading}
        onSubmitEditing={handleDownload}
      />
      <AppButton label={downloadLabel} onPress={handleDownload} disabled={isDownloadDisabled} />
      {showMessage && <Text style={styles.message}>{message}</Text>}

      <Text style={styles.heading}>Sync with the web</Text>
      <Text style={styles.note}>Copies the games, positions and analysis from rs7-chess.</Text>
      <AppButton label='Sync' onPress={openSync} disabled={isDownloading} />
    </MyScreenScroll>
  )
}

//----------------------------------------------------------------------------------------------
//  goToGames — back to the Games screen, or opens it when this screen was opened in its place
//----------------------------------------------------------------------------------------------
function goToGames(): void {
  if (router.canGoBack()) router.back()
  else router.replace('/')
}

//----------------------------------------------------------------------------------------------
//  openSync — opens the Sync screen
//----------------------------------------------------------------------------------------------
function openSync(): void {
  router.push('/sync')
}

//----------------------------------------------------------------------------------------------
//  playerDetail — the detail line of a held player
//  Params:  player — the player
//  Returns: e.g. 'Web data from 31/12/2026, 14:05', or '3 months on this phone' without a sync
//----------------------------------------------------------------------------------------------
function playerDetail(player: HeldPlayer): string {
  if (player.synced !== null) {
    const syncedDetail = syncedText(player.synced.at)
    return syncedDetail
  }
  const count = player.months.length
  const unit = count === 1 ? 'month' : 'months'
  const detail = `${count} ${unit} on this phone`
  return detail
}

//----------------------------------------------------------------------------------------------
//  heldActions — the buttons of a held player: Use, or "In use" for the active player
//  Params:  player   — the player
//           isActive — whether it is the active player
//           onUse    — makes a player active and goes to the Games screen
//  Returns: the buttons
//----------------------------------------------------------------------------------------------
function heldActions(player: HeldPlayer, isActive: boolean, onUse: (username: string) => Promise<void>): PlayerAction[] {
  const useAction: PlayerAction = isActive
    ? { label: 'In use', onPress: () => {}, disabled: true }
    : { label: 'Use', onPress: () => onUse(player.username) }
  const actions = [useAction]
  return actions
}

const styles = StyleSheet.create({
  heading: { fontFamily: APP_FONTS.bold, fontSize: 20, color: '#000000', marginTop: 8 },
  note: { fontFamily: APP_FONTS.regular, fontSize: 14, color: '#000000' },
  message: { fontFamily: APP_FONTS.bold, fontSize: 14, color: '#000000' }
})

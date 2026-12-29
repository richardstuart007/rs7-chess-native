//==============================================================================================
//  1) DESCRIPTION
//    PlayersScreen — "Players": the players on this phone, each with Use (or "In use"); then
//    "Add a player": a chess.com username box and Download.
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
//==============================================================================================

import { router } from 'expo-router'
import { useState } from 'react'
import { StyleSheet, Text, TextInput } from 'react-native'
import ScreenScroll from 'rs7-shared-native/ScreenScroll'

import AppButton from '@/components/AppButton'
import PlayerRow, { type PlayerAction } from '@/components/PlayerRow'
import { APP_FONTS, SET_BUTTON_COLOR } from '@/constants'
import { usePlayers } from '@/playerContext'
import type { HeldPlayer } from '@/types'

export default function PlayersScreen() {
  const [typedName, setTypedName] = useState('')
  const [isDownloading, setIsDownloading] = useState(false)
  const [message, setMessage] = useState('')

  const { players, activeUsername, choosePlayer, addPlayer } = usePlayers()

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
  const isDownloadDisabled = isDownloading || typedName.trim() === ''

  return (
    <ScreenScroll>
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
      <TextInput
        style={styles.input}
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
    </ScreenScroll>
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
//  playerDetail — the detail line of a held player
//  Params:  player — the player
//  Returns: e.g. '3 months on this phone'
//----------------------------------------------------------------------------------------------
function playerDetail(player: HeldPlayer): string {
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
  message: { fontFamily: APP_FONTS.bold, fontSize: 14, color: '#000000' },
  input: {
    borderWidth: 2,
    borderColor: SET_BUTTON_COLOR,
    borderRadius: 8,
    backgroundColor: '#ffffff',
    paddingVertical: 10,
    paddingHorizontal: 12,
    fontFamily: APP_FONTS.regular,
    fontSize: 16,
    color: '#000000'
  }
})

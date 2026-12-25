//==============================================================================================
//  1) DESCRIPTION
//    GameReviewScreen — "Game review", proof of concept (PLAN_game-review step 7, cut down
//    2026-12-25): one game from the Games list on the react-native-chessboardjs board, stepped
//    through with first / back / forward / last, and Flip. Top: the opponent and result, then
//    date, colour, time class and control; under the board the move on show ('12. Nf3').
//
//    Parameters (route params, from the Games list):
//      username — the active player (lower case)
//      month    — the month file the game is in ('YYYY-MM')
//      url      — the game's chess.com url (its key in that file)
//
//  2) NOTES
//    The board is display only (no dragging, no hand-drawn arrows). It starts on the start
//    position, turned so the player's own side is at the bottom; Flip turns it round. The move
//    just played has its from / to squares coloured LAST_MOVE_SQUARE_COLOR. Under it the Game
//    Analysis panel (GameAnalysisPanel): results are kept in analysis/<game id>.json; a run
//    skips positions saved at the chosen depth or deeper, and leaving the screen stops it after
//    the current position. Eval bar, per-move score / badge, best-move arrow and the move list
//    come later (deferred, user 2026-12-25).
//
//  3) CHANGE HISTORY
//    2026-12-25 — new: game review proof of concept (PLAN_game-review)
//    2026-12-25 — Game Analysis panel: depth, Analyse / Stop, progress, saved depth, counts
//                 (PLAN_analysis-panel)
//==============================================================================================

import { useLocalSearchParams } from 'expo-router'
import { useEffect, useRef, useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { Chessboard, type ChessboardOptions } from 'react-native-chessboardjs'

import { runAnalysis } from '@/analysisRun'
import AppButton from '@/components/AppButton'
import GameAnalysisPanel, { type ClassificationCounts } from '@/components/GameAnalysisPanel'
import ScreenScroll from '@/components/ScreenScroll'
import { ANALYSIS_DEPTH_DEFAULT, APP_FONTS, LAST_MOVE_SQUARE_COLOR } from '@/constants'
import { gameIdFromUrl, gamePositionFens, readGamePlies, type GamePlies } from '@/gamePositions'
import { readMonth } from '@/gameStore'
import { resultBadge, timeControlText } from '@/gameText'
import { buildPlyReviews, type PlyReview } from '@/moveReview'
import { readNativeResults } from '@/resultStore'
import type { ChesscomGame, NativeResults } from '@/types'

type RouteParams = {
  username: string
  month: string
  url: string
}

export default function GameReviewScreen() {
  const [game, setGame] = useState<ChesscomGame | null>(null)
  const [gamePlies, setGamePlies] = useState<GamePlies | null>(null)
  const [positionIndex, setPositionIndex] = useState(0)
  const [isFlipped, setIsFlipped] = useState(false)
  const [message, setMessage] = useState('')
  const [nativeResults, setNativeResults] = useState<NativeResults>({})
  const [depth, setDepth] = useState<number>(ANALYSIS_DEPTH_DEFAULT)
  const [isRunning, setIsRunning] = useState(false)
  const [statusText, setStatusText] = useState('')
  const [resultMessage, setResultMessage] = useState('')
  const [errorText, setErrorText] = useState('')
  const stopRef = useRef(false)

  const { username, month, url } = useLocalSearchParams<RouteParams>()
  const gameId = gameIdFromUrl(url)

  useEffect(() => {
    async function load() {
      const monthGames = await readMonth(username, month)
      const found = monthGames?.find(monthGame => monthGame.url === url) ?? null
      if (found === null) {
        setMessage('This game is no longer on the phone.')
        return
      }
      const plies = readGamePlies(found.pgn)
      if (plies === null) setMessage("This game's moves could not be read.")
      setGame(found)
      setGamePlies(plies)
      setPositionIndex(0)
      if (gameId !== null) {
        const held = await readNativeResults('analysis', gameId)
        setNativeResults(held)
      }
    }
    load()
  }, [username, month, url, gameId])

  //
  //  Leaving the screen stops a run after the position being searched (A8); a later run
  //  carries on from the saved positions
  //
  useEffect(() => {
    return () => {
      stopRef.current = true
    }
  }, [])

  //----------------------------------------------------------------------------------------------
  //  handleRun — analyses the game at the chosen depth (Analyse game / Re-analyse / Retry);
  //  positions already saved at that depth or deeper are skipped
  //----------------------------------------------------------------------------------------------
  async function handleRun(): Promise<void> {
    if (gameId === null || gamePlies === null) return
    const runDepth = depth
    setResultMessage('')
    setErrorText('')
    if (progress.done >= progress.total) {
      setResultMessage(`Already analysed at depth ${runDepth}`)
      return
    }
    stopRef.current = false
    setIsRunning(true)
    setStatusText('')
    try {
      const ending = await runAnalysis({
        folder: 'analysis',
        id: gameId,
        positionFens,
        depth: runDepth,
        onResult: setNativeResults,
        onStatus: setStatusText,
        shouldStop: () => stopRef.current
      })
      const endingText = ending === 'done' ? `Analysed at depth ${runDepth}` : 'Stopped — Re-analyse carries on'
      setResultMessage(endingText)
    } catch (error) {
      const text = (error as Error).message
      console.error('Game analysis failed: ' + text)
      setErrorText(text)
    } finally {
      setIsRunning(false)
    }
  }

  //----------------------------------------------------------------------------------------------
  //  handleStop — ends the run after the position being searched
  //----------------------------------------------------------------------------------------------
  function handleStop(): void {
    stopRef.current = true
    setStatusText('Stopping after this position…')
  }

  //----------------------------------------------------------------------------------------------
  //  goTo — shows one position, kept within the game
  //  Params:  index — the position index wanted (0 = start, n = after the n-th move)
  //----------------------------------------------------------------------------------------------
  function goTo(index: number): void {
    const lastIndex = gamePlies === null ? 0 : gamePlies.plies.length
    const kept = Math.max(0, Math.min(lastIndex, index))
    setPositionIndex(kept)
  }

  //----------------------------------------------------------------------------------------------
  //  handleFlip — turns the board round
  //----------------------------------------------------------------------------------------------
  function handleFlip(): void {
    setIsFlipped(!isFlipped)
  }

  const positionFens = gamePlies === null ? [] : gamePositionFens(gamePlies)
  const lastIndex = positionFens.length - 1
  const fen = positionFens[positionIndex] ?? null
  const currentPly = gamePlies === null || positionIndex === 0 ? null : (gamePlies.plies[positionIndex - 1] ?? null)
  const isWhite = game !== null && game.white.username.toLowerCase() === username
  const ownOrientation = isWhite ? 'white' : 'black'
  const flippedOrientation = isWhite ? 'black' : 'white'
  const boardOrientation = isFlipped ? flippedOrientation : ownOrientation
  const squareStyles = currentPly === null ? {} : lastMoveSquareStyles(currentPly.from, currentPly.to)
  const boardOptions: ChessboardOptions = {
    position: fen ?? 'start',
    boardOrientation,
    allowDragging: false,
    allowDrawingArrows: false,
    squareStyles
  }
  const headerTexts = game === null ? null : gameHeaderTexts(game, isWhite)
  const titleText = headerTexts?.title ?? ''
  const detailText = headerTexts?.detail ?? ''
  const moveText = currentPly === null ? 'Start position' : plyLabel(currentPly.gev_ply, currentPly.gev_san)
  const countText = `Move ${positionIndex} of ${lastIndex < 0 ? 0 : lastIndex}`
  const isBackDisabled = positionIndex <= 0
  const isForwardDisabled = positionIndex >= lastIndex
  const showHeader = headerTexts !== null
  const showBoard = fen !== null
  const showMessage = message !== ''
  const plyReviews = gamePlies === null ? [] : buildPlyReviews(gamePlies.plies, positionFens, nativeResults)
  const counts = classificationCounts(plyReviews)
  const heldResults = Object.values(nativeResults)
  const hasResults = heldResults.length > 0
  const progress = {
    done: heldResults.filter(result => result.depth >= depth).length,
    total: positionFens.length
  }
  const savedDepthText = savedDepthLine(nativeResults, positionFens.length)
  const showPanel = showBoard && gameId !== null

  return (
    <ScreenScroll>
      {showHeader && (
        <View>
          <Text style={styles.title}>{titleText}</Text>
          <Text style={styles.note}>{detailText}</Text>
        </View>
      )}
      {showMessage && <Text style={styles.message}>{message}</Text>}

      {showBoard && (
        <View style={styles.board}>
          <Chessboard options={boardOptions} />
        </View>
      )}

      {showBoard && (
        <View>
          <View style={styles.buttons}>
            <AppButton label='⏮' onPress={() => goTo(0)} disabled={isBackDisabled} />
            <AppButton label='◀' onPress={() => goTo(positionIndex - 1)} disabled={isBackDisabled} />
            <AppButton label='▶' onPress={() => goTo(positionIndex + 1)} disabled={isForwardDisabled} />
            <AppButton label='⏭' onPress={() => goTo(lastIndex)} disabled={isForwardDisabled} />
            <AppButton label='Flip' onPress={handleFlip} />
          </View>
          <Text style={styles.move}>{moveText}</Text>
          <Text style={styles.note}>{countText}</Text>
        </View>
      )}

      {showPanel && (
        <GameAnalysisPanel
          counts={counts}
          depth={depth}
          onDepthChange={setDepth}
          savedDepthText={savedDepthText}
          hasResults={hasResults}
          isRunning={isRunning}
          progress={progress}
          statusText={statusText}
          resultMessage={resultMessage}
          errorText={errorText}
          onRun={handleRun}
          onStop={handleStop}
        />
      )}
    </ScreenScroll>
  )
}

//----------------------------------------------------------------------------------------------
//  lastMoveSquareStyles — the colour on the move just played's from / to squares
//  Params:  from — the square moved from
//           to   — the square moved to
//  Returns: the board's squareStyles
//----------------------------------------------------------------------------------------------
function lastMoveSquareStyles(from: string, to: string): Record<string, { backgroundColor: string }> {
  const squareStyles = {
    [from]: { backgroundColor: LAST_MOVE_SQUARE_COLOR },
    [to]: { backgroundColor: LAST_MOVE_SQUARE_COLOR }
  }
  return squareStyles
}

//----------------------------------------------------------------------------------------------
//  classificationCounts — the game's blunder / mistake / inaccuracy counts (A9)
//  Params:  plyReviews — every move's review row
//  Returns: the counts, or null when no move has both its positions analysed yet
//----------------------------------------------------------------------------------------------
function classificationCounts(plyReviews: PlyReview[]): ClassificationCounts | null {
  const reviewed = plyReviews.filter(plyReview => plyReview.classification !== null)
  if (reviewed.length === 0) return null
  const counts: ClassificationCounts = {
    blunder: reviewed.filter(plyReview => plyReview.classification === 'blunder').length,
    mistake: reviewed.filter(plyReview => plyReview.classification === 'mistake').length,
    inaccuracy: reviewed.filter(plyReview => plyReview.classification === 'inaccuracy').length
  }
  return counts
}

//----------------------------------------------------------------------------------------------
//  savedDepthLine — "Saved at depth" for the positions held (A3)
//  Params:  nativeResults — the results held
//           positionCount — the game's positions (moves + 1)
//  Returns: 'Saved at depth 16' (the lowest depth held), with '(40 of 83 positions)' when some
//           are missing; null when none is held
//----------------------------------------------------------------------------------------------
function savedDepthLine(nativeResults: NativeResults, positionCount: number): string | null {
  const heldResults = Object.values(nativeResults)
  if (heldResults.length === 0) return null
  const lowestDepth = Math.min(...heldResults.map(result => result.depth))
  const partText = heldResults.length < positionCount ? ` (${heldResults.length} of ${positionCount} positions)` : ''
  const line = `Saved at depth ${lowestDepth}${partText}`
  return line
}

//----------------------------------------------------------------------------------------------
//  gameHeaderTexts —the two header lines, seen from the player's side (as the Games list row)
//  Params:  game    — the game
//           isWhite — whether the player had White
//  Returns: 'v <opponent> (<rating>) · <Win/Draw/Loss>' and '<date> · <colour> · <time class>
//           <control>'
//----------------------------------------------------------------------------------------------
function gameHeaderTexts(game: ChesscomGame, isWhite: boolean): { title: string; detail: string } {
  const own = isWhite ? game.white : game.black
  const opponent = isWhite ? game.black : game.white
  const colourText = isWhite ? 'White' : 'Black'
  const dateText = new Date(game.end_time * 1000).toLocaleDateString('en-NZ', {
    day: 'numeric',
    month: 'short',
    year: 'numeric'
  })
  const texts = {
    title: `v ${opponent.username} (${opponent.rating}) · ${resultBadge(own.result).text}`,
    detail: `${dateText} · ${colourText} · ${game.time_class} ${timeControlText(game.time_control)}`
  }
  return texts
}

//----------------------------------------------------------------------------------------------
//  plyLabel — a move with its move number
//  Params:  gev_ply — 0 = White's first move
//           gev_san — the move in SAN
//  Returns: '12. Nf3' for White, '12… Nf6' for Black
//----------------------------------------------------------------------------------------------
function plyLabel(gev_ply: number, gev_san: string): string {
  const moveNumber = Math.floor(gev_ply / 2) + 1
  const isWhiteMove = gev_ply % 2 === 0
  const label = isWhiteMove ? `${moveNumber}. ${gev_san}` : `${moveNumber}… ${gev_san}`
  return label
}

const styles = StyleSheet.create({
  title: { fontFamily: APP_FONTS.bold, fontSize: 18, color: '#000000' },
  note: { fontFamily: APP_FONTS.regular, fontSize: 14, color: '#000000' },
  message: { fontFamily: APP_FONTS.bold, fontSize: 14, color: '#b91c1c' },
  move: { fontFamily: APP_FONTS.bold, fontSize: 18, color: '#000000', marginTop: 8 },
  board: { width: '100%', aspectRatio: 1 },
  buttons: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' }
})

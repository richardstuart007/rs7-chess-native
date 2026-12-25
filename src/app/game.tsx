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
//    just played has its from / to squares coloured LAST_MOVE_SQUARE_COLOR. Header, board and
//    buttons stay fixed; under them the tabs Moves (MoveTable: rs7-chess's move table, tap a
//    move to show it) and Analysis (GameAnalysisPanel), whose content scrolls in the space left.
//    Analysis is kept as rs7-chess's tgev_game_evals rows in analysis/<game id>.json (a v1.0.8
//    per-position file is converted on open); a run starts at ANALYSIS_FROM_MOVE,
//    skips positions saved at the chosen depth or deeper, and leaving the screen stops it after
//    the current position. The rest of rs7-chess's board is planned in PLAN_analysis-board.
//
//  3) CHANGE HISTORY
//    2026-12-25 — new: game review proof of concept (PLAN_game-review)
//    2026-12-25 — Game Analysis panel: depth, Analyse / Stop, progress, saved depth, counts
//                 (PLAN_analysis-panel)
//    2026-12-26 — analysis starts at ANALYSIS_FROM_MOVE (move 5): counts, saved depth and
//                 progress cover only moves / positions from there; a too-short game says so;
//                 fixed top with Moves / Analysis tabs; analysis kept as tgev_game_evals rows
//                 (PLAN_analysis-start-move)
//==============================================================================================

import { useLocalSearchParams } from 'expo-router'
import { useEffect, useRef, useState } from 'react'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { Chessboard, type ChessboardOptions } from 'react-native-chessboardjs'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { runGameAnalysis } from '@/analysisRun'
import AppButton from '@/components/AppButton'
import ChoiceButtons, { type Choice } from '@/components/ChoiceButtons'
import GameAnalysisPanel, { type ClassificationCounts } from '@/components/GameAnalysisPanel'
import MoveTable from '@/components/MoveTable'
import { ANALYSIS_DEPTH_DEFAULT, ANALYSIS_FROM_MOVE, APP_FONTS, LAST_MOVE_SQUARE_COLOR } from '@/constants'
import { gameIdFromUrl, gamePositionFens, readGamePlies, type GamePlies } from '@/gamePositions'
import { readMonth } from '@/gameStore'
import { resultBadge, timeControlText } from '@/gameText'
import { loadGameEvals } from '@/gameEvals'
import { buildPlyReviews, type PlyReview } from '@/moveReview'
import type { ChesscomGame, table_GameEvals } from '@/types'

type RouteParams = {
  username: string
  month: string
  url: string
}

type GameTab = 'moves' | 'analysis'

//
//  The tabs under the board (PLAN_analysis-start-move L1); the first is open when the screen opens
//
const GAME_TABS: Choice<GameTab>[] = [
  { value: 'moves', text: 'Moves' },
  { value: 'analysis', text: 'Analysis' }
]

const SCREEN_PADDING = 16

export default function GameReviewScreen() {
  const [game, setGame] = useState<ChesscomGame | null>(null)
  const [gamePlies, setGamePlies] = useState<GamePlies | null>(null)
  const [positionIndex, setPositionIndex] = useState(0)
  const [isFlipped, setIsFlipped] = useState(false)
  const [message, setMessage] = useState('')
  const [gameEvalRows, setGameEvalRows] = useState<table_GameEvals[]>([])
  const [depth, setDepth] = useState<number>(ANALYSIS_DEPTH_DEFAULT)
  const [isRunning, setIsRunning] = useState(false)
  const [statusText, setStatusText] = useState('')
  const [resultMessage, setResultMessage] = useState('')
  const [errorText, setErrorText] = useState('')
  const [gameTab, setGameTab] = useState<GameTab>('moves')
  const stopRef = useRef(false)
  const insets = useSafeAreaInsets()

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
      if (gameId !== null && plies !== null) {
        const heldRows = await loadGameEvals(gameId, plies.plies, gamePositionFens(plies))
        setGameEvalRows(heldRows)
      }
    }
    load()
  }, [username, month, url, gameId])

  //
  //  Leaving the screen stops a run after the position being searched (A8); a later run
  //  carries on from the saved rows
  //
  useEffect(() => {
    return () => {
      stopRef.current = true
    }
  }, [])

  //----------------------------------------------------------------------------------------------
  //  handleRun — analyses the game at the chosen depth (Analyse game / Re-analyse / Retry);
  //  rows already saved at that depth or deeper are kept
  //----------------------------------------------------------------------------------------------
  async function handleRun(): Promise<void> {
    if (gameId === null || gamePlies === null) return
    const runDepth = depth
    setResultMessage('')
    setErrorText('')
    if (isTooShort) {
      setResultMessage('This game is too short to analyse')
      return
    }
    if (progress.done >= progress.total) {
      setResultMessage(`Already analysed at depth ${runDepth}`)
      return
    }
    stopRef.current = false
    setIsRunning(true)
    setStatusText('')
    try {
      const ending = await runGameAnalysis({
        id: gameId,
        plies: gamePlies.plies,
        positionFens,
        firstPositionIndex,
        depth: runDepth,
        onRows: setGameEvalRows,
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
  //  handleSelectPly — a move tapped in the Moves tab: the board shows the position after it
  //  Params:  gev_ply — the move tapped
  //----------------------------------------------------------------------------------------------
  function handleSelectPly(gev_ply: number): void {
    goTo(gev_ply + 1)
  }

  //----------------------------------------------------------------------------------------------
  //  handleFlip — turns the board round
  //----------------------------------------------------------------------------------------------
  function handleFlip(): void {
    setIsFlipped(!isFlipped)
  }

  const positionFens = gamePlies === null ? [] : gamePositionFens(gamePlies)
  //
  //  Analysis starts at the position before White's ANALYSIS_FROM_MOVE-th move (S3); a game
  //  needs at least one move from there (two positions) to analyse
  //
  const firstPositionIndex = (ANALYSIS_FROM_MOVE - 1) * 2
  const isTooShort = positionFens.length < firstPositionIndex + 2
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
  const countText = `   Move ${positionIndex} of ${lastIndex < 0 ? 0 : lastIndex}`
  const isBackDisabled = positionIndex <= 0
  const isForwardDisabled = positionIndex >= lastIndex
  const showHeader = headerTexts !== null
  const showBoard = fen !== null
  const showMessage = message !== ''
  const allPlyReviews = gamePlies === null ? [] : buildPlyReviews(gamePlies.plies, gameEvalRows)
  const plyReviews = allPlyReviews.filter(plyReview => plyReview.ply.gev_ply >= firstPositionIndex)
  const counts = classificationCounts(plyReviews)
  //
  //  A run's rows: from the move into its first position (gev_ply firstPositionIndex − 1) to the
  //  last move — one per position it searches
  //
  const heldRows = gameEvalRows.filter(row => row.gev_ply >= firstPositionIndex - 1 && row.gev_depth !== null)
  const hasResults = heldRows.length > 0
  const runRowCount = Math.max(0, positionFens.length - firstPositionIndex)
  const progress = {
    done: heldRows.filter(row => (row.gev_depth ?? 0) >= depth).length,
    total: runRowCount
  }
  const savedDepthText = savedDepthLine(heldRows, runRowCount)
  const showPanel = showBoard && gameId !== null
  const showMovesTab = showBoard && gameTab === 'moves'
  const showAnalysisTab = showPanel && gameTab === 'analysis'
  const screenStyle = [styles.screen, { paddingBottom: SCREEN_PADDING + insets.bottom }]

  return (
    <View style={screenStyle}>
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
        <View style={styles.controls}>
          <View style={styles.buttons}>
            <AppButton label='⏮' onPress={() => goTo(0)} disabled={isBackDisabled} />
            <AppButton label='◀' onPress={() => goTo(positionIndex - 1)} disabled={isBackDisabled} />
            <AppButton label='▶' onPress={() => goTo(positionIndex + 1)} disabled={isForwardDisabled} />
            <AppButton label='⏭' onPress={() => goTo(lastIndex)} disabled={isForwardDisabled} />
            <AppButton label='Flip' onPress={handleFlip} />
          </View>
          <Text style={styles.move}>
            {moveText}
            <Text style={styles.note}>{countText}</Text>
          </Text>
          <ChoiceButtons choices={GAME_TABS} chosen={gameTab} onChoose={setGameTab} />
        </View>
      )}

      {showMovesTab && (
        <MoveTable plyReviews={allPlyReviews} firstAnalysedPly={firstPositionIndex} currentPly={positionIndex - 1} onSelectPly={handleSelectPly} />
      )}

      {showAnalysisTab && (
        <ScrollView style={styles.tabBox}>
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
        </ScrollView>
      )}
    </View>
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
//  savedDepthLine — "Saved at depth" for the rows held (A3)
//  Params:  heldRows — the rows held for the moves a run covers (each with a gev_depth)
//           rowCount — the rows a run covers (one per position from ANALYSIS_FROM_MOVE)
//  Returns: 'Saved at depth 16' (the lowest depth held), with '(40 of 61 positions)' when some
//           are missing; null when none is held
//----------------------------------------------------------------------------------------------
function savedDepthLine(heldRows: table_GameEvals[], rowCount: number): string | null {
  if (heldRows.length === 0) return null
  const lowestDepth = Math.min(...heldRows.map(row => row.gev_depth ?? 0))
  const partText = heldRows.length < rowCount ? ` (${heldRows.length} of ${rowCount} positions)` : ''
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
  move: { fontFamily: APP_FONTS.bold, fontSize: 18, color: '#000000' },
  screen: { flex: 1, padding: SCREEN_PADDING, gap: 8 },
  board: { width: '100%', aspectRatio: 1 },
  controls: { gap: 8 },
  buttons: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  tabBox: { flex: 1 }
})

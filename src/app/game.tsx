//==============================================================================================
//  1) DESCRIPTION
//    GameReviewScreen — "Game review": one game from the Games list on the react-native-chessboardjs
//    board, in one of three layouts by device (useIsTablet, PLAN_phone-test-1-0-11), each made of
//    GameBoardColumn (bars, board), MoveTable and GameTabs:
//      phone          — full-width board; no controls or move line (moves are tapped in the Moves
//                       table) and no Flip; tabs Moves / Analysis / Position; the opening and
//                       game info lines top the Analysis tab
//      tablet upright — rs7-chess's analysis board column (PLAN_analysis-board): opening line,
//                       bars, board (at most GAME_BOARD_SIZE, as rs7-chess), eval line, info
//                       line, ⏮ ◀ ▶ ⏭ Flip, move line; the Moves table always on its right
//                       (as rs7-chess); the Analysis / Position tabs below
//      tablet sideways — that column, the Moves table, then the tabs, side by side
//
//    Parameters (route params, from the Games list):
//      username — the active player (lower case)
//      month    — the month file the game is in ('YYYY-MM')
//      url      — the game's chess.com url (its key in that file)
//
//  2) NOTES
//    The board is display only (no dragging, no hand-drawn arrows). It starts on the start
//    position, turned so the player's own side is at the bottom; on a tablet Flip turns it round
//    (and swaps the player bars). The move just played has its from / to squares coloured
//    LAST_MOVE_SQUARE_COLOR, its to-square in its badge colour when it is a blunder / mistake /
//    inaccuracy (as rs7-chess). The board column stays fixed; the tab's content scrolls in the
//    space left; sideways the board is sized to the height. Moves (MoveTable, tap a move to show
//    it), Analysis (GameAnalysisPanel: Depth and Threads, both remembered on the phone) and
//    Position (PositionAnalysisPanel: the position on the board with several engine lines).
//    Analysis is kept as rs7-chess's tgev_game_evals rows in analysis/<game id>.json (a v1.0.8
//    per-position file is converted on open); a run starts at ANALYSIS_FROM_MOVE and skips rows
//    saved at the chosen depth or deeper. A Position Analysis is saved into the row of the move
//    into that position when deeper. The game analysis and a Position Analysis never run
//    together. Leaving the screen stops a game run after the current position and a Position
//    Analysis at once; moving to another position stops a Position Analysis.
//    On a tablet the board follows a game run (each position as it is searched, so the Moves
//    table shows the move into it), and the eval line always shows the board position's eval
//    ('analysing…' while the run searches it); when the run ends the board stays put.
//
//  3) CHANGE HISTORY
//    2026-12-25 — new: game review proof of concept (PLAN_game-review)
//    2026-12-25 — Game Analysis panel: depth, Analyse / Stop, progress, saved depth, counts
//                 (PLAN_analysis-panel)
//    2026-12-26 — analysis starts at ANALYSIS_FROM_MOVE (move 5): counts, saved depth and
//                 progress cover only moves / positions from there; a too-short game says so;
//                 fixed top with Moves / Analysis tabs; analysis kept as tgev_game_evals rows
//                 (PLAN_analysis-start-move)
//    2026-12-26 — rs7-chess's board column (opening line, player bars, game info, badge colour
//                 on the to-square); remembered Depth (default 20) and Threads; saved depth as a
//                 range and rs7-chess's result wording; the Position tab (PLAN_analysis-board)
//    2026-12-26 — the board gets smaller on a short screen so the tab area always shows the
//                 heading and MOVE_TABLE_MIN_ROWS rows; player bars and info line keep the
//                 board's width (PLAN_phone-test-1-0-10)
//    2026-12-28 — three layouts by device (phone reduced, tablet upright / sideways full), split
//                 into GameBoardColumn and GameTabs; Flip only on a tablet
//                 (PLAN_phone-test-1-0-11)
//    2026-12-28 — the tablet board is never bigger than GAME_BOARD_SIZE (480, as rs7-chess); the
//                 upright tablet no longer shrinks it to keep MOVE_TABLE_MIN_ROWS rows
//                 (PLAN_phone-test-1-0-12)
//    2026-12-29 — tablet: the Moves table always beside the board, tabs Analysis / Position
//                 only; the board follows a game run; eval line under the board
//                 (PLAN_phone-test-1-0-12 R9, R10)
//==============================================================================================

import { useLocalSearchParams } from 'expo-router'
import { useEffect, useRef, useState } from 'react'
import { StyleSheet, Text, useWindowDimensions, View } from 'react-native'
import { type ChessboardOptions } from 'react-native-chessboardjs'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { write_logging } from 'rs7-shared-native/write_logging'

import { runGameAnalysis, runPositionAnalysis } from '@/analysisRun'
import { type ClassificationCounts } from '@/components/GameAnalysisPanel'
import GameBoardColumn, { type BarSide } from '@/components/GameBoardColumn'
import GameTabs, { GAME_TABS, TABLET_GAME_TABS, type GameTab } from '@/components/GameTabs'
import MoveTable from '@/components/MoveTable'
import {
  ANALYSIS_FROM_MOVE,
  ANALYSIS_THREADS,
  APP_FONTS,
  CLASSIFICATION_SQUARE_COLORS,
  EVAL_NEGATIVE_COLOR,
  EVAL_POSITIVE_COLOR,
  GAME_BOARD_SIZE,
  LAST_MOVE_SQUARE_COLOR,
  STOCKFISH_DEEP_ANALYSIS_DEPTH,
  STOCKFISH_DEEP_ANALYSIS_MULTIPV,
  STOCKFISH_REANALYZE_DEFAULT_DEPTH
} from '@/constants'
import { useIsTablet } from '@/deviceLayout'
import { formatCp } from '@/formatCp'
import { applyPositionAnalysis, loadGameEvals } from '@/gameEvals'
import { gameIdFromUrl, gamePositionFens, readGamePlies, type GamePlies } from '@/gamePositions'
import { readAnalysisChoices, readMonth, writeAnalysisChoice } from '@/gameStore'
import { buildPlyReviews, type PlyReview } from '@/moveReview'
import { normalizeTermination, parsePgnHeaders } from '@/parsePgn'
import { saveGameEvals } from '@/resultStore'
import type { ChesscomGame, InfiniteAnalysisUpdate, table_GameEvals } from '@/types'

type RouteParams = {
  username: string
  month: string
  url: string
}

const SCREEN_PADDING = 16

//
//  A player bar before the game is read (not shown: showBars is false then)
//
const NO_BAR_SIDE: BarSide = { username: '', rating: 0, score: '' }

export default function GameReviewScreen() {
  const [game, setGame] = useState<ChesscomGame | null>(null)
  const [gamePlies, setGamePlies] = useState<GamePlies | null>(null)
  const [positionIndex, setPositionIndex] = useState(0)
  const [isFlipped, setIsFlipped] = useState(false)
  const [message, setMessage] = useState('')
  const [gameTab, setGameTab] = useState<GameTab>('moves')

  const [gameEvalRows, setGameEvalRows] = useState<table_GameEvals[]>([])
  const [depth, setDepth] = useState<number>(STOCKFISH_REANALYZE_DEFAULT_DEPTH)
  const [threads, setThreads] = useState<number>(ANALYSIS_THREADS)
  const [isRunning, setIsRunning] = useState(false)
  const [runPositionIndex, setRunPositionIndex] = useState<number | null>(null)
  const [statusText, setStatusText] = useState('')
  const [resultMessage, setResultMessage] = useState('')
  const [errorText, setErrorText] = useState('')

  const [positionDepth, setPositionDepth] = useState<number>(STOCKFISH_DEEP_ANALYSIS_DEPTH)
  const [positionLines, setPositionLines] = useState<number>(STOCKFISH_DEEP_ANALYSIS_MULTIPV)
  const [isAnalyzing, setIsAnalyzing] = useState(false)
  const [positionUpdate, setPositionUpdate] = useState<InfiniteAnalysisUpdate | null>(null)
  const [analyzedIndex, setAnalyzedIndex] = useState<number | null>(null)
  const [saveAnalysisMessage, setSaveAnalysisMessage] = useState('')
  const [positionErrorText, setPositionErrorText] = useState('')

  const stopRef = useRef(false)
  const stopPositionRef = useRef<(() => void) | null>(null)
  const isPositionStopRequestedRef = useRef(false)
  const insets = useSafeAreaInsets()
  const windowSize = useWindowDimensions()
  const isTablet = useIsTablet()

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
  //  The Depth and Threads last chosen (T1)
  //
  useEffect(() => {
    async function loadChoices() {
      const choices = await readAnalysisChoices()
      setDepth(choices.analysis_depth)
      setThreads(choices.analysis_threads)
    }
    loadChoices()
  }, [])

  //
  //  Leaving the screen stops a run after the position being searched (A8), and a Position
  //  Analysis at once; a later run carries on from the saved rows
  //
  useEffect(() => {
    return () => {
      stopRef.current = true
      stopPositionAnalysis()
    }
  }, [])

  //----------------------------------------------------------------------------------------------
  //  handleRun — analyses the game at the chosen depth (Analyse game / Re-analyse / Retry);
  //  rows already saved at that depth or deeper are kept
  //----------------------------------------------------------------------------------------------
  async function handleRun(): Promise<void> {
    if (gameId === null || gamePlies === null || isAnalyzing) return
    const runDepth = depth
    setResultMessage('')
    setErrorText('')
    if (isTooShort) {
      setResultMessage('This game is too short to analyse')
      return
    }
    if (progress.done >= progress.total) {
      setResultMessage(analysisResultLine('done', 0, progress.done))
      return
    }
    stopRef.current = false
    setIsRunning(true)
    setStatusText('')
    try {
      const runResult = await runGameAnalysis({
        id: gameId,
        plies: gamePlies.plies,
        positionFens,
        firstPositionIndex,
        depth: runDepth,
        onRows: setGameEvalRows,
        onStatus: setStatusText,
        onPosition: handleRunPosition,
        shouldStop: () => stopRef.current
      })
      setResultMessage(analysisResultLine(runResult.ending, runResult.updatedPlies, runResult.skippedPlies))
    } catch (error) {
      const text = (error as Error).message
      write_logging({
        lg_caller: 'game',
        lg_functionname: 'handleRun',
        lg_msg: 'Game analysis failed: ' + text,
        lg_severity: 'E'
      })
      setErrorText(text)
    } finally {
      setRunPositionIndex(null)
      setIsRunning(false)
    }
  }

  //----------------------------------------------------------------------------------------------
  //  handleRunPosition — the run is about to search a position: kept for the eval line, and on a
  //  tablet the board moves to it (R10; a game run and a Position Analysis never run together,
  //  so none needs stopping)
  //  Params:  index — the position index being searched
  //----------------------------------------------------------------------------------------------
  function handleRunPosition(index: number): void {
    setRunPositionIndex(index)
    if (isTablet) setPositionIndex(index)
  }

  //----------------------------------------------------------------------------------------------
  //  handleStop — ends the run after the position being searched
  //----------------------------------------------------------------------------------------------
  function handleStop(): void {
    stopRef.current = true
    setStatusText('Stopping after this position…')
  }

  //----------------------------------------------------------------------------------------------
  //  handleDepthChange — a Depth tapped: used and remembered (T1)
  //  Params:  analysis_depth — the depth
  //----------------------------------------------------------------------------------------------
  function handleDepthChange(analysis_depth: number): void {
    setDepth(analysis_depth)
    writeAnalysisChoice({ analysis_depth })
  }

  //----------------------------------------------------------------------------------------------
  //  handleThreadsChange — a Threads tapped: used by the next search and remembered (T1)
  //  Params:  analysis_threads — the Threads
  //----------------------------------------------------------------------------------------------
  function handleThreadsChange(analysis_threads: number): void {
    setThreads(analysis_threads)
    writeAnalysisChoice({ analysis_threads })
  }

  //----------------------------------------------------------------------------------------------
  //  handleAnalyzePosition — Analyze Position: the position on the board, several lines; when it
  //  ends (depth reached or Stop) the top line is saved into the move's row if deeper (P5a)
  //----------------------------------------------------------------------------------------------
  async function handleAnalyzePosition(): Promise<void> {
    if (gamePlies === null || isRunning || isAnalyzing) return
    const fen = positionFens[positionIndex]
    if (fen === undefined) return
    const runIndex = positionIndex
    const playedSan = gamePlies.plies[runIndex]?.gev_san ?? ''
    isPositionStopRequestedRef.current = false
    setIsAnalyzing(true)
    setAnalyzedIndex(runIndex)
    setPositionUpdate(null)
    setSaveAnalysisMessage('')
    setPositionErrorText('')
    try {
      const latest = await runPositionAnalysis({
        fen,
        depth: positionDepth,
        numLines: positionLines,
        playedSan,
        onUpdate: setPositionUpdate,
        registerStop: handleRegisterStop
      })
      const topLine = latest?.lines[0] ?? null
      if (latest !== null && topLine !== null && gameId !== null) {
        const applied = applyPositionAnalysis(gameEvalRows, runIndex, topLine.cp, latest.depth)
        if (applied.isUpdated) {
          await saveGameEvals(gameId, applied.rows)
          setGameEvalRows(applied.rows)
        }
        const updatedCount = applied.isUpdated ? 1 : 0
        setSaveAnalysisMessage(`Updated ${updatedCount} of 1 positions`)
      }
    } catch (error) {
      const text = (error as Error).message
      write_logging({
        lg_caller: 'game',
        lg_functionname: 'handleAnalyzePosition',
        lg_msg: 'Position analysis failed: ' + text,
        lg_severity: 'E'
      })
      setPositionErrorText(text)
    } finally {
      stopPositionRef.current = null
      setIsAnalyzing(false)
    }
  }

  //----------------------------------------------------------------------------------------------
  //  handleRegisterStop — keeps the running Position Analysis's stop function; a Stop asked for
  //  before the engine was ready is passed on at once
  //  Params:  stop — stops the search
  //----------------------------------------------------------------------------------------------
  function handleRegisterStop(stop: () => void): void {
    stopPositionRef.current = stop
    if (isPositionStopRequestedRef.current) stop()
  }

  //----------------------------------------------------------------------------------------------
  //  stopPositionAnalysis — Stop (also on leaving the screen or moving to another position): the
  //  engine ends the search at once; its lines so far are kept and saved
  //----------------------------------------------------------------------------------------------
  function stopPositionAnalysis(): void {
    isPositionStopRequestedRef.current = true
    stopPositionRef.current?.()
  }

  //----------------------------------------------------------------------------------------------
  //  goTo — shows one position, kept within the game; a Position Analysis running on another
  //  position is stopped
  //  Params:  index — the position index wanted (0 = start, n = after the n-th move)
  //----------------------------------------------------------------------------------------------
  function goTo(index: number): void {
    const lastPositionIndex = gamePlies === null ? 0 : gamePlies.plies.length
    const kept = Math.max(0, Math.min(lastPositionIndex, index))
    if (kept !== positionIndex && isAnalyzing) stopPositionAnalysis()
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
  //
  //  Flip is a tablet control only: on a phone the player's own side is always at the bottom
  //
  const isBoardFlipped = isTablet && isFlipped
  const boardOrientation = isBoardFlipped ? flippedOrientation : ownOrientation
  const allPlyReviews = gamePlies === null ? [] : buildPlyReviews(gamePlies.plies, gameEvalRows)
  const currentClassification = currentPly === null ? null : (allPlyReviews[currentPly.gev_ply]?.classification ?? null)
  const squareStyles = currentPly === null ? {} : lastMoveSquareStyles(currentPly.from, currentPly.to, currentClassification)
  const boardOptions: ChessboardOptions = {
    position: fen ?? 'start',
    boardOrientation,
    allowDragging: false,
    allowDrawingArrows: false,
    squareStyles
  }
  //
  //  rs7-chess's board column: the opening line, the two player bars (the player at the bottom
  //  unless flipped) and the game info line
  //
  const pgnHeaders = game === null ? null : parsePgnHeaders(game.pgn)
  const openingText = game === null || pgnHeaders === null ? '' : openingLine(pgnHeaders.openingName, pgnHeaders.eco, game.time_class)
  const barSides = game === null ? null : playerBarSides(game, isWhite)
  const topSide = barSides === null ? NO_BAR_SIDE : isBoardFlipped ? barSides.own : barSides.opponent
  const bottomSide = barSides === null ? NO_BAR_SIDE : isBoardFlipped ? barSides.opponent : barSides.own
  const finalRow = gameEvalRows.find(row => row.gev_ply === lastIndex - 1) ?? null
  const infoText = game === null ? '' : gameInfoLine(gameId, game.end_time, normalizeTermination(pgnHeaders?.termination), finalRow?.gev_cp ?? null)
  const moveText = currentPly === null ? 'Start position' : plyLabel(currentPly.gev_ply, currentPly.gev_san)
  const positionMoveLabel = currentPly === null ? 'Starting position' : plyLabel(currentPly.gev_ply, currentPly.gev_san)
  const countText = `   Move ${positionIndex} of ${lastIndex < 0 ? 0 : lastIndex}`
  const isBackDisabled = positionIndex <= 0
  const isForwardDisabled = positionIndex >= lastIndex
  const showBars = barSides !== null
  const positionFen = fen ?? ''
  const showBoard = fen !== null
  const showMessage = message !== ''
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
  //
  //  The Position tab shows a run's lines only on the position it analysed
  //
  const isAnalyzedPosition = analyzedIndex === positionIndex
  const shownPositionUpdate = isAnalyzedPosition ? positionUpdate : null
  const shownSaveMessage = isAnalyzedPosition ? saveAnalysisMessage : ''
  const shownPositionError = isAnalyzedPosition ? positionErrorText : ''
  const showPanel = showBoard && gameId !== null
  //
  //  The tablet's eval line (R10): always the board position's eval — the row of the move into
  //  it, as the Moves table's Eval — or 'Analysing…' while the run is searching it
  //
  const boardPlyReview = positionIndex === 0 ? null : (allPlyReviews[positionIndex - 1] ?? null)
  const boardCp = boardPlyReview?.gev_cp ?? null
  const isBoardBeingSearched = isRunning && runPositionIndex === positionIndex
  const evalText = boardEvalLine(boardCp, boardPlyReview?.gev_depth ?? null, isBoardBeingSearched, depth)
  const evalColor = boardCp !== null && boardCp < 0 && !isBoardBeingSearched ? EVAL_NEGATIVE_COLOR : EVAL_POSITIVE_COLOR
  //
  //  The layout (PLAN_phone-test-1-0-11): phone — full-width board, no controls, the opening /
  //  info lines at the top of the Analysis tab, the Moves table a tab; tablet upright —
  //  rs7-chess's full column with the Moves table always on its right, the Analysis / Position
  //  tabs below; tablet sideways — the board column (sized to the height), the Moves table, then
  //  the tabs (R9). On a tablet the board is never bigger than GAME_BOARD_SIZE (480, as
  //  rs7-chess, PLAN_phone-test-1-0-12 R7); the phone's board is full width
  //
  const isSideways = isTablet && windowSize.width > windowSize.height
  const isUprightTablet = isTablet && !isSideways
  const fullWidthSide = windowSize.width - SCREEN_PADDING * 2
  const deviceBoardSide = isSideways ? windowSize.height : fullWidthSide
  const maxBoardSide = isTablet ? Math.min(GAME_BOARD_SIZE, deviceBoardSide) : deviceBoardSide
  const showGameLinesInTab = !isTablet
  const showBoardRow = isUprightTablet
  const showBoardColumnAlone = !isUprightTablet
  const showMovesAlone = isSideways
  const gameTabs = isTablet ? TABLET_GAME_TABS : GAME_TABS
  //
  //  The tablet has no Moves tab: it opens on (and keeps) the first of its own tabs
  //
  const shownGameTab = isTablet && gameTab === 'moves' ? TABLET_GAME_TABS[0].value : gameTab
  const screenStyle = [styles.screen, { paddingBottom: SCREEN_PADDING + insets.bottom }]
  const bodyStyle = isSideways ? [styles.body, styles.sidewaysBody] : styles.body
  const moveTableProps = { plyReviews: allPlyReviews, firstAnalysedPly: firstPositionIndex, currentPly: positionIndex - 1, onSelectPly: handleSelectPly }
  const analysisProps = showPanel
    ? {
        counts,
        depth,
        onDepthChange: handleDepthChange,
        threads,
        onThreadsChange: handleThreadsChange,
        savedDepthText,
        hasResults,
        isRunning,
        progress,
        statusText,
        resultMessage,
        errorText,
        onRun: handleRun,
        onStop: handleStop,
        disableRun: isAnalyzing
      }
    : null
  const positionProps = {
    moveLabel: positionMoveLabel,
    fen: positionFen,
    positionPly: positionIndex,
    depth: positionDepth,
    onDepthChange: setPositionDepth,
    numLines: positionLines,
    onLinesChange: setPositionLines,
    isAnalyzing,
    isGameRunning: isRunning,
    update: shownPositionUpdate,
    saveMessage: shownSaveMessage,
    errorText: shownPositionError,
    onAnalyze: handleAnalyzePosition,
    onStop: stopPositionAnalysis
  }
  //
  //  The board column and the tablet's Moves table, placed by the layout below
  //
  const boardColumn = (
    <GameBoardColumn
      boardOptions={boardOptions}
      topSide={topSide}
      bottomSide={bottomSide}
      showBars={showBars}
      maxSide={maxBoardSide}
      fitHeight={isSideways}
      isFull={isTablet}
      openingText={openingText}
      infoText={infoText}
      moveText={moveText}
      countText={countText}
      evalText={evalText}
      evalColor={evalColor}
      isBackDisabled={isBackDisabled}
      isForwardDisabled={isForwardDisabled}
      onFirst={() => goTo(0)}
      onBack={() => goTo(positionIndex - 1)}
      onForward={() => goTo(positionIndex + 1)}
      onLast={() => goTo(lastIndex)}
      onFlip={handleFlip}
    />
  )
  const movesBox = (
    <View style={styles.movesBox}>
      <MoveTable {...moveTableProps} />
    </View>
  )

  return (
    <View style={screenStyle}>
      {showMessage && <Text style={styles.message}>{message}</Text>}

      {showBoard && (
        <View style={bodyStyle}>
          {showBoardRow && (
            <View style={styles.boardRow}>
              {boardColumn}
              {movesBox}
            </View>
          )}
          {showBoardColumnAlone && boardColumn}
          {showMovesAlone && movesBox}
          <GameTabs
            tabs={gameTabs}
            gameTab={shownGameTab}
            onTabChange={setGameTab}
            showGameLines={showGameLinesInTab}
            openingText={openingText}
            infoText={infoText}
            moveTableProps={moveTableProps}
            analysisProps={analysisProps}
            positionProps={positionProps}
          />
        </View>
      )}
    </View>
  )
}
//----------------------------------------------------------------------------------------------
//  lastMoveSquareStyles — the colours on the move just played's squares, as rs7-chess: the
//  to-square in its badge colour (blunder / mistake / inaccuracy), otherwise both squares yellow
//  Params:  from           — the square moved from
//           to             — the square moved to
//           classification — the move's badge, or null when not analysed
//  Returns: the board's squareStyles
//----------------------------------------------------------------------------------------------
function lastMoveSquareStyles(from: string, to: string, classification: PlyReview['classification']): Record<string, { backgroundColor: string }> {
  const badgeColor = classification === null || classification === 'good' ? null : (CLASSIFICATION_SQUARE_COLORS[classification] ?? null)
  const squareStyles = {
    [from]: { backgroundColor: LAST_MOVE_SQUARE_COLOR },
    [to]: { backgroundColor: badgeColor ?? LAST_MOVE_SQUARE_COLOR }
  }
  return squareStyles
}

//----------------------------------------------------------------------------------------------
//  boardEvalLine — the tablet's eval line under the board (R10), as the Moves table's Eval cell
//  Params:  gev_cp       — the board position's score (White's side), or null when none
//           gev_depth    — its depth, or null
//           isBeingSearched — the run is searching the board position now
//           runDepth     — the depth the run searches to
//  Returns: 'Eval: +0.35 (20)', 'Eval: analysing… (depth 20)', or '' when there is none
//----------------------------------------------------------------------------------------------
function boardEvalLine(gev_cp: number | null, gev_depth: number | null, isBeingSearched: boolean, runDepth: number): string {
  if (isBeingSearched) {
    const searchingLine = `Eval: analysing… (depth ${runDepth})`
    return searchingLine
  }
  if (gev_cp === null) return ''
  const depthText = gev_depth === null ? '' : ` (${gev_depth})`
  const line = `Eval: ${formatCp(gev_cp)}${depthText}`
  return line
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
//  savedDepthLine — rs7-chess's "Saved at depth: 16–20" for the rows held (G4)
//  Params:  heldRows — the rows held for the moves a run covers (each with a gev_depth)
//           rowCount — the rows a run covers (one per position from ANALYSIS_FROM_MOVE)
//  Returns: 'Saved at depth: 20', or a range ('16–20') when depths differ, with
//           '(40 of 61 positions)' when some are missing; null when none is held
//----------------------------------------------------------------------------------------------
function savedDepthLine(heldRows: table_GameEvals[], rowCount: number): string | null {
  if (heldRows.length === 0) return null
  const depths = heldRows.map(row => row.gev_depth ?? 0)
  const minDepth = Math.min(...depths)
  const maxDepth = Math.max(...depths)
  const depthRange = minDepth === maxDepth ? String(minDepth) : `${minDepth}–${maxDepth}`
  const partText = heldRows.length < rowCount ? ` (${heldRows.length} of ${rowCount} positions)` : ''
  const line = `Saved at depth: ${depthRange}${partText}`
  return line
}

//----------------------------------------------------------------------------------------------
//  analysisResultLine — rs7-chess's result message after a game run (G5)
//  Params:  ending       — 'done' or 'stopped'
//           updatedPlies — the rows the run built
//           skippedPlies — the rows kept (already held at depth or deeper)
//  Returns: 'Stopped — updated N plies', 'Updated N plies, kept M at deeper depth' or
//           'Updated N plies'
//----------------------------------------------------------------------------------------------
function analysisResultLine(ending: 'done' | 'stopped', updatedPlies: number, skippedPlies: number): string {
  const doneLine = skippedPlies > 0 ? `Updated ${updatedPlies} plies, kept ${skippedPlies} at deeper depth` : `Updated ${updatedPlies} plies`
  const line = ending === 'stopped' ? `Stopped — updated ${updatedPlies} plies` : doneLine
  return line
}

//----------------------------------------------------------------------------------------------
//  openingLine — rs7-chess's line above the board
//  Params:  openingName — from the PGN's ECOUrl ('' when none)
//           eco         — the ECO code ('' when none)
//           time_class  — chess.com's time class
//  Returns: 'Sicilian Defense (B20) blitz' ('Unknown' when there is no opening name)
//----------------------------------------------------------------------------------------------
function openingLine(openingName: string, eco: string, time_class: string): string {
  const nameText = openingName === '' ? 'Unknown' : openingName
  const ecoText = eco === '' ? '' : ` (${eco})`
  const line = `${nameText}${ecoText} ${time_class}`
  return line
}

//----------------------------------------------------------------------------------------------
//  playerBarSides — the two player bars' name, rating and score (rs7-chess: 1 / 0 / 1/2)
//  Params:  game    — the game
//           isWhite — whether the player had White
//  Returns: own (the player) and opponent
//----------------------------------------------------------------------------------------------
function playerBarSides(game: ChesscomGame, isWhite: boolean): { own: BarSide; opponent: BarSide } {
  const own = isWhite ? game.white : game.black
  const opponent = isWhite ? game.black : game.white
  const isWin = own.result === 'win'
  const isLoss = opponent.result === 'win'
  const ownScore = isWin ? '1' : isLoss ? '0' : '1/2'
  const opponentScore = isWin ? '0' : isLoss ? '1' : '1/2'
  const sides = {
    own: { username: own.username, rating: own.rating, score: ownScore },
    opponent: { username: opponent.username, rating: opponent.rating, score: opponentScore }
  }
  return sides
}

//----------------------------------------------------------------------------------------------
//  gameInfoLine — rs7-chess's game info line under the board (B6)
//  Params:  gameId      — the chess.com game number, or null
//           end_time    — the game's end (unix seconds)
//           termination — rs7-chess's short label ('Resignation'), or ''
//           finalCp     — the last move's gev_cp, or null when not analysed
//  Returns: 'Game #123 · 21/12/26 · Resignation · Final eval: +2.89'
//----------------------------------------------------------------------------------------------
function gameInfoLine(gameId: number | null, end_time: number, termination: string, finalCp: number | null): string {
  const parts = [
    gameId === null ? '' : `Game #${gameId}`,
    formatGameDate(end_time),
    termination,
    `Final eval: ${finalCp === null ? '—' : formatCp(finalCp)}`
  ]
  const line = parts.filter(part => part !== '').join(' · ')
  return line
}

//----------------------------------------------------------------------------------------------
//  formatGameDate — unix epoch seconds -> dd/mm/yy (rs7-chess formatGameDate)
//  Params:  endTime — the game's end time, in unix seconds
//  Returns: the date text
//----------------------------------------------------------------------------------------------
function formatGameDate(endTime: number): string {
  const date = new Date(endTime * 1000)
  const dd = String(date.getDate()).padStart(2, '0')
  const mm = String(date.getMonth() + 1).padStart(2, '0')
  const yy = String(date.getFullYear()).slice(2)
  const dateText = `${dd}/${mm}/${yy}`
  return dateText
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
  message: { fontFamily: APP_FONTS.bold, fontSize: 14, color: '#b91c1c' },
  screen: { flex: 1, padding: SCREEN_PADDING, gap: 6 },
  body: { flex: 1, gap: 6 },
  sidewaysBody: { flexDirection: 'row', gap: SCREEN_PADDING },
  boardRow: { flexDirection: 'row', gap: SCREEN_PADDING },
  movesBox: { flex: 1 }
})

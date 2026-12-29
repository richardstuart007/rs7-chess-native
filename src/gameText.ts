//==============================================================================================
//  1) DESCRIPTION
//    gameText — how a chess.com game's result and time control are shown, shared by the Games
//    list and Game review (moved unchanged from app/index.tsx, PLAN_game-review).
//
//    Exports:
//      timeControlText — chess.com's time_control in the usual minutes + increment form
//      resultBadge     — the player's own result as a Win / Draw / Loss badge
//
//  2) NOTES
//    Badge rule: 'win' → Win; a DRAW_RESULTS code → Draw; any other → Loss.
//
//  3) CHANGE HISTORY
//    2026-12-25 — new: moved from app/index.tsx for Game review (PLAN_game-review)
//==============================================================================================

import type { MyListRowResult } from 'rs7-shared-native/MyListRow'

import { SCORE_COLOR_FAIR, SCORE_COLOR_GOOD, SCORE_COLOR_POOR } from '@/constants'

//
//  chess.com's own result codes (a side's `result`) that mean the game was drawn
//
const DRAW_RESULTS = ['agreed', 'repetition', 'stalemate', 'insufficient', '50move', 'timevsinsufficient']

const SECONDS_PER_MINUTE = 60
const SECONDS_PER_DAY = 86400

//----------------------------------------------------------------------------------
//  timeControlText — chess.com's time_control in the usual minutes + increment form
//  Params:  time_control — e.g. '180', '180+2', '30' or (daily) '1/86400'
//  Returns: e.g. '3+0', '3+2', '30s+0' or '1 day'
//----------------------------------------------------------------------------------
export function timeControlText(time_control: string): string {
  if (time_control.includes('/')) {
    const days = Math.round(Number(time_control.split('/')[1]) / SECONDS_PER_DAY)
    const dailyText = days === 1 ? '1 day' : `${days} days`
    return dailyText
  }
  const [base, increment = '0'] = time_control.split('+')
  const baseSeconds = Number(base)
  const baseText = baseSeconds >= SECONDS_PER_MINUTE ? String(baseSeconds / SECONDS_PER_MINUTE) : `${baseSeconds}s`
  const text = `${baseText}+${increment}`
  return text
}

//----------------------------------------------------------------------------------
//  resultBadge — the player's own result as a Win / Draw / Loss badge
//  Params:  result — chess.com's result code for the player's side
//  Returns: the badge text and colour
//----------------------------------------------------------------------------------
export function resultBadge(result: string): MyListRowResult {
  let badge: MyListRowResult
  if (result === 'win') badge = { text: 'Win', color: SCORE_COLOR_GOOD }
  else if (DRAW_RESULTS.includes(result)) badge = { text: 'Draw', color: SCORE_COLOR_FAIR }
  else badge = { text: 'Loss', color: SCORE_COLOR_POOR }
  return badge
}

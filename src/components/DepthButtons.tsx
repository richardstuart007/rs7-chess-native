//==============================================================================================
//  1) DESCRIPTION
//    DepthButtons — the analysis depth choice: one button per ANALYSIS_DEPTH_CHOICES value
//    (12 / 16 / 20 / 24), the chosen one shown grey (PLAN_analysis-panel A2).
//
//    Parameters:
//      depth         — the depth chosen
//      onDepthChange — called with the depth tapped
//      choices       — optional; the depths offered (default ANALYSIS_DEPTH_CHOICES)
//
//  2) NOTES
//    A ChoiceButtons row labelled 'Depth' (PLAN_analysis-start-move L2).
//
//  3) CHANGE HISTORY
//    2026-12-25 — new: Game review analysis panel (PLAN_analysis-panel)
//    2026-12-26 — built on the shared ChoiceButtons (same look and behaviour)
//==============================================================================================

import ChoiceButtons, { type Choice } from '@/components/ChoiceButtons'
import { ANALYSIS_DEPTH_CHOICES } from '@/constants'

type Props = {
  depth: number
  onDepthChange: (depth: number) => void
  choices?: readonly number[]
}

export default function DepthButtons(props: Props) {
  const { depth, onDepthChange, choices = ANALYSIS_DEPTH_CHOICES } = props

  const depthChoices: Choice<number>[] = choices.map(choice => ({ value: choice, text: String(choice) }))

  return <ChoiceButtons label='Depth' choices={depthChoices} chosen={depth} onChoose={onDepthChange} />
}

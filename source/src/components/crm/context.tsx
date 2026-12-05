import { createContext, useContext } from 'react';
import type { CrmConfig } from '../../content/schema';
import type { CrmState } from '../../engine/crm';

export interface QuickAddPreset {
  accountId?: string;
  stage?: string;
}

export interface MoveFlow {
  dealId: string;
  /** Null while the person is still choosing a stage. */
  stageId: string | null;
  /** Opened from the "Move to..." menu rather than by a drop or the stage select. */
  fromMenu: boolean;
}

export interface CrmUi {
  state: CrmState;
  crm: CrmConfig;
  now: Date;
  activeDealId: string | null;
  openDeal: (id: string) => void;
  closeDeal: () => void;
  quickAdd: QuickAddPreset | null;
  openQuickAdd: (preset?: QuickAddPreset) => void;
  closeQuickAdd: () => void;
  moveFlow: MoveFlow | null;
  openMoveMenu: (dealId: string) => void;
  /** A drop or stage select: open stages move at once; won and lost ask first. */
  requestMove: (dealId: string, stageId: string) => void;
  chooseMoveStage: (stageId: string | null) => void;
  closeMoveFlow: () => void;
  /** Applies the move and reports it. Returns whether the deal ended up in that stage. */
  commitMove: (dealId: string, stageId: string, lostReason?: string) => boolean;
}

export const Ctx = createContext<CrmUi | null>(null);

export function useCrm(): CrmUi {
  const value = useContext(Ctx);
  if (!value) throw new Error('useCrm must be used inside CrmProvider');
  return value;
}

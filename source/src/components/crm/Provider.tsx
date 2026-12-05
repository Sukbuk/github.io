import { useCallback, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { content } from '../../content';
import { stageOf } from '../../engine/crm';
import { resolveMove } from '../../engine/crm/ui';
import { crmStore, dispatch, undoCrm } from '../../engine/react/crmStore';
import { useStore } from '../../engine/react/useStore';
import { toast } from '../ui/Toast';
import { Ctx, type CrmUi, type MoveFlow, type QuickAddPreset } from './context';
import { useNow } from './hooks';

const DEAL_PARAM = 'deal';

export function CrmProvider({ children }: { children: ReactNode }) {
  const state = useStore(crmStore);
  const now = useNow();
  const location = useLocation();
  const navigate = useNavigate();
  const crm = content.crm;

  const activeDealId = new URLSearchParams(location.search).get(DEAL_PARAM);
  const [quickAdd, setQuickAdd] = useState<QuickAddPreset | null>(null);
  const [moveFlow, setMoveFlow] = useState<MoveFlow | null>(null);

  // Toast actions and dialog callbacks outlive the render that created them; they must see the current route.
  const here = useRef(location);
  const closing = useRef(false);
  useLayoutEffect(() => {
    here.current = location;
  });
  useLayoutEffect(() => {
    closing.current = false;
  }, [location.key]);

  const withDeal = useCallback((id: string | null) => {
    const { pathname, search } = here.current;
    const params = new URLSearchParams(search);
    if (id === null) params.delete(DEAL_PARAM);
    else params.set(DEAL_PARAM, id);
    const next = params.toString();
    return { pathname, search: next ? `?${next}` : '' };
  }, []);

  const openDeal = useCallback((id: string) => navigate(withDeal(id), { state: { drawer: true } }), [navigate, withDeal]);

  // Idempotent: the dialog reports every close, including the ones this URL change causes, and a history
  // step back lands on a later tick, so a second call before the route changes must not step back again.
  const closeDeal = useCallback(() => {
    const { search, state: routeState } = here.current;
    if (closing.current || !new URLSearchParams(search).has(DEAL_PARAM)) return;
    closing.current = true;
    if ((routeState as { drawer?: boolean } | null)?.drawer) navigate(-1);
    else navigate(withDeal(null), { replace: true });
  }, [navigate, withDeal]);

  const commitMove = useCallback(
    (dealId: string, stageId: string, lostReason?: string) => {
      const before = crmStore.get().deals.find((d) => d.id === dealId);
      const stage = stageOf(crm, stageId);
      if (!before || !stage) return false;
      const next = dispatch({ type: 'deal/move', id: dealId, stage: stageId, ...(lostReason ? { lostReason } : {}) });
      if (next.deals.find((d) => d.id === dealId)?.stage !== stageId) {
        toast('That move was not applied. Check the stage and try again.', { tone: 'error' });
        return false;
      }
      toast(`${before.title} moved to ${stage.label}`, { tone: 'success', action: { label: 'Undo', run: undoCrm } });
      return true;
    },
    [crm],
  );

  const requestMove = useCallback(
    (dealId: string, stageId: string) => {
      const deal = crmStore.get().deals.find((d) => d.id === dealId);
      if (!deal) return;
      const outcome = resolveMove(crm, deal, stageId);
      if (outcome.kind === 'none') return;
      if (outcome.kind === 'move') commitMove(dealId, stageId);
      else setMoveFlow({ dealId, stageId, fromMenu: false });
    },
    [crm, commitMove],
  );

  const openMoveMenu = useCallback((dealId: string) => setMoveFlow({ dealId, stageId: null, fromMenu: true }), []);

  const chooseMoveStage = useCallback(
    (stageId: string | null) => {
      if (!moveFlow) return;
      if (stageId === null) {
        setMoveFlow({ ...moveFlow, stageId: null });
        return;
      }
      const deal = crmStore.get().deals.find((d) => d.id === moveFlow.dealId);
      const outcome = deal ? resolveMove(crm, deal, stageId) : { kind: 'none' as const };
      if (outcome.kind === 'move') commitMove(moveFlow.dealId, stageId);
      if (outcome.kind === 'move' || outcome.kind === 'none') setMoveFlow(null);
      else setMoveFlow({ ...moveFlow, stageId });
    },
    [moveFlow, crm, commitMove],
  );

  const value = useMemo<CrmUi>(
    () => ({
      state,
      crm,
      now,
      activeDealId,
      openDeal,
      closeDeal,
      quickAdd,
      openQuickAdd: (preset = {}) => setQuickAdd(preset),
      closeQuickAdd: () => setQuickAdd(null),
      moveFlow,
      openMoveMenu,
      requestMove,
      chooseMoveStage,
      closeMoveFlow: () => setMoveFlow(null),
      commitMove,
    }),
    [state, crm, now, activeDealId, openDeal, closeDeal, quickAdd, moveFlow, openMoveMenu, requestMove, chooseMoveStage, commitMove],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

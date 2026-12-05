import { content } from '../../content';
import {
  canRedo, canUndo, commit, createHistory, emptyState, materializeSeed, readState, redo, reduce, serialize, undo,
  type CrmAction, type CrmContext, type CrmState, type History,
} from '../crm';
import { defaultNewId } from '../leads';
import type { Lead } from '../leads';
import { memoryStorage } from '../runtime/storage';
import { createStore, jsonCodec, type Codec } from '../runtime/store';
import { features, local } from './instances';

/**
 * The CRM console's data, kept in this browser. State is the pure engine's `CrmState`; this module adds
 * persistence, an undo stack and the one entry point public pages use to drop a lead into the inbox.
 */

const codec: Codec<CrmState> = {
  encode: serialize,
  decode: (text) => {
    const result = readState(text, content.crm);
    return result.ok ? result.state : null;
  },
};

const initial = () => {
  const now = new Date();
  return features.demoLoop ? materializeSeed(content.crm, now) : emptyState(now);
};

export const crmStore = createStore<CrmState>({ key: 'sk:crm', storage: local, initial, codec });

const context = (): CrmContext => ({
  now: new Date(),
  newId: defaultNewId,
  crm: content.crm,
  trackOfPackage: (id) => {
    const pkg = content.packageById(id);
    return pkg ? content.trackOfPackage(pkg).id : undefined;
  },
});

let history: History<CrmState> = createHistory(crmStore.get());

export interface HistoryFlags {
  canUndo: boolean;
  canRedo: boolean;
}

/** Whether undo/redo are available. In memory only: history does not survive a reload. */
export const historyStore = createStore<HistoryFlags>({
  key: 'sk:crm-history',
  storage: memoryStorage(),
  initial: () => ({ canUndo: false, canRedo: false }),
  codec: jsonCodec<HistoryFlags>(1),
});

const syncFlags = () => historyStore.set({ canUndo: canUndo(history), canRedo: canRedo(history) });

/** Applies one action. Every console edit goes through here, so every edit is undoable. */
export function dispatch(action: CrmAction): CrmState {
  const next = reduce(crmStore.get(), action, context());
  history = commit(history, next);
  crmStore.set(next);
  syncFlags();
  return next;
}

export function undoCrm() {
  history = undo(history);
  crmStore.set(history.present);
  syncFlags();
}

export function redoCrm() {
  history = redo(history);
  crmStore.set(history.present);
  syncFlags();
}

/**
 * Adds a lead to the inbox. Used by public forms, so it clears the undo stack instead of recording an
 * entry: undoing past an arrival would silently delete someone's enquiry.
 */
export function ingestLocalLead(lead: Lead) {
  const next = reduce(crmStore.get(), { type: 'lead/ingest', lead }, context());
  history = createHistory(next);
  crmStore.set(next);
  syncFlags();
}

/** Another tab changed the data: take its version and drop our undo stack, which no longer matches. */
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (e.key !== crmStore.key) return;
    crmStore.reload();
    history = createHistory(crmStore.get());
    syncFlags();
  });
}

import { useState, type ChangeEvent, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { content } from '../../content';
import { activitiesToCsv, dealsToCsv, emptyState, exportJson, importJson, type CrmState } from '../../engine/crm';
import { crmStore, dispatch, undoCrm } from '../../engine/react/crmStore';
import { features } from '../../engine/react/instances';
import {
  checkImportFile,
  csvForDownload,
  describeTransport,
  downloadText,
  exportFilename,
  formatBytes,
  formatStamp,
  localStorageAvailable,
  plural,
  relativeTime,
  stateCounts,
  storageSize,
  CRM_PATHS,
  type ExportKind,
} from '../../engine/crm/ui';
import { Button } from '../../components/Button';
import { Icon, type IconName } from '../../components/Icon';
import { toast } from '../../components/ui/Toast';
import { Callout, Card, Figure, PageTitle } from '../../components/crm/bits';
import { ConfirmDialog } from '../../components/crm/ConfirmDialog';
import { useCrm } from '../../components/crm/context';

const STORAGE_KEY = 'sk:crm';

type Confirm = 'reset' | 'clear' | 'delete';

interface PendingImport {
  name: string;
  state: CrmState;
}

export default function Settings() {
  const { state, crm, now } = useCrm();
  const [persisted] = useState(localStorageAvailable);
  const [includeArchived, setIncludeArchived] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);
  const [pending, setPending] = useState<PendingImport | null>(null);
  const [confirm, setConfirm] = useState<Confirm | null>(null);
  const [exported, setExported] = useState('');

  const counts = stateCounts(state);
  const size = formatBytes(storageSize(state));

  const download = (kind: ExportKind) => {
    const at = new Date();
    if (kind === 'backup') downloadText(exportFilename(kind, at), exportJson(state), 'application/json');
    else if (kind === 'deals') downloadText(exportFilename(kind, at), csvForDownload(dealsToCsv(state, crm, { includeArchived })), 'text/csv');
    else downloadText(exportFilename(kind, at), csvForDownload(activitiesToCsv(state)), 'text/csv');
    const name = exportFilename(kind, at);
    setExported(`Downloaded ${name}.`);
    toast(`Downloaded ${name}`, { tone: 'success' });
  };

  const onFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setImportError(null);
    const refusal = checkImportFile(file);
    if (refusal) {
      setImportError(refusal);
      return;
    }
    let text: string;
    try {
      text = await file.text();
    } catch {
      setImportError(`Could not read ${file.name}.`);
      return;
    }
    const result = importJson(text, crm);
    if (!result.ok) {
      setImportError(`${file.name} was not imported. ${result.error}`);
      return;
    }
    setPending({ name: file.name, state: result.state });
  };

  const commitImport = () => {
    if (!pending) return;
    const before = crmStore.get();
    const next = dispatch({ type: 'state/replace', state: pending.state });
    setPending(null);
    if (next === before) {
      setImportError(`${pending.name} could not be applied.`);
      return;
    }
    toast(`Imported ${pending.name}`, { tone: 'success', action: { label: 'Undo', run: undoCrm } });
  };

  const commitConfirm = () => {
    const kind = confirm;
    setConfirm(null);
    if (kind === 'reset') {
      dispatch({ type: 'demo/reset' });
      toast('Demo data restored to its original state.', { action: { label: 'Undo', run: undoCrm } });
    } else if (kind === 'clear') {
      dispatch({ type: 'demo/clear' });
      toast('Demo data cleared.', { action: { label: 'Undo', run: undoCrm } });
    } else if (kind === 'delete') {
      dispatch({ type: 'state/replace', state: emptyState(new Date()) });
      toast('All CRM data deleted from this browser.', { action: { label: 'Undo', run: undoCrm } });
    }
  };

  const incoming = pending ? stateCounts(pending.state) : null;

  return (
    <>
      <PageTitle title="Settings" description="Where this console keeps its data, how to back it up, and how it could become a shared system." />

      <div className="grid gap-4 xl:grid-cols-2 xl:items-start">
        <Card title="Where your data lives" subtitle="Local-first: nothing is sent to a server.">
          <div className="space-y-4">
            <p className="text-sm">
              Everything in this console is stored in <strong className="font-semibold">this browser only</strong>, under the key{' '}
              <code className="rounded-sm border border-rule bg-panel-alt px-1 py-0.5 font-mono text-xs">{STORAGE_KEY}</code>. There is no server and no account. It does not
              sync to other browsers or devices, and clearing site data for this site deletes it.
            </p>
            {!persisted && (
              <Callout tone="warn" title="This browser is not saving data">
                Local storage is blocked or unavailable, so the console keeps data for this tab only. Export a backup before you close it.
              </Callout>
            )}
            <dl className="grid grid-cols-2 gap-4 sm:grid-cols-3">
              <Figure label="Mode">{state.demo ? 'Demo data' : 'Live (your data)'}</Figure>
              <Figure label="Stored size">{size}</Figure>
              <Figure label="Last changed">
                <time dateTime={state.updatedAt} title={formatStamp(state.updatedAt)}>
                  {relativeTime(state.updatedAt, now)}
                </time>
              </Figure>
              <Figure label="Deals">{counts.deals}</Figure>
              <Figure label="Accounts">{counts.accounts}</Figure>
              <Figure label="Contacts">{counts.contacts}</Figure>
              <Figure label="Activities">{counts.activities}</Figure>
              <Figure label="Tasks">{counts.tasks}</Figure>
              <Figure label="Inbox leads">{counts.inbox}</Figure>
            </dl>
            <p className="text-sm text-ink-muted">
              A lead submitted by a visitor is saved in the <em>visitor&rsquo;s</em> browser, not in this one. It reaches you through the delivery methods listed under
              &ldquo;How this becomes production&rdquo;, and you add it from the{' '}
              <Link to={CRM_PATHS.inbox} className="text-accent-ink underline underline-offset-2">
                Inbox
              </Link>
              .
            </p>
          </div>
        </Card>

        <Card title="Export" subtitle="Your data is yours to take. Back it up regularly.">
          <div className="space-y-4">
            <div className="flex flex-wrap gap-2">
              <Button icon="download" onClick={() => download('backup')}>
                Export JSON backup
              </Button>
              <Button variant="secondary" icon="table" onClick={() => download('deals')}>
                Export deals CSV
              </Button>
              <Button variant="secondary" icon="table" onClick={() => download('activities')}>
                Export activities CSV
              </Button>
            </div>
            <label className="flex min-h-11 cursor-pointer items-center gap-2 text-sm">
              <input type="checkbox" checked={includeArchived} onChange={(e) => setIncludeArchived(e.target.checked)} className="size-5 accent-accent" />
              Include archived deals in the deals CSV
            </label>
            <p className="text-sm text-ink-muted">
              The JSON backup holds everything and can be imported again here. CSV files open in a spreadsheet and cannot be imported.
            </p>
            <p role="status" aria-live="polite" className="min-h-5 text-sm text-success-ink">
              {exported}
            </p>
          </div>
        </Card>

        <Card title="Import a backup" subtitle="Replaces everything in this browser with the file&rsquo;s contents.">
          <div className="space-y-4">
            <div>
              <label htmlFor="crm-import" className="mb-1.5 block text-sm font-medium">
                JSON backup file
              </label>
              <input
                id="crm-import"
                type="file"
                accept="application/json,.json"
                onChange={onFile}
                className="block w-full cursor-pointer rounded-sm border border-rule-strong bg-panel text-sm file:mr-3 file:min-h-11 file:cursor-pointer file:border-0 file:border-r file:border-rule-strong file:bg-panel-alt file:px-4 file:font-medium file:text-ink hover:file:bg-rule"
              />
              <p className="mt-1.5 text-sm text-ink-muted">Only files exported from this console are accepted. The file is checked in full before anything changes.</p>
            </div>
            <div role="alert">{importError && <Callout tone="error" title="Import failed">{importError}</Callout>}</div>
          </div>
        </Card>

        <Card title="Reset and clear" subtitle="Each of these asks you to confirm and can be undone until you leave the console.">
          <ul className="space-y-4">
            {features.demoLoop && (
              <Control
                icon="reset"
                title="Reset demo"
                text="Replaces the deals, accounts and tasks with the fictional demo set. New leads in your inbox are kept."
                action={
                  <Button variant="secondary" onClick={() => setConfirm('reset')}>
                    Reset demo
                  </Button>
                }
              />
            )}
            {state.demo && (
              <Control
                icon="trash"
                title="Clear demo data"
                text="Removes the demo records and leaves an empty console ready for your own leads."
                action={
                  <Button variant="secondary" onClick={() => setConfirm('clear')}>
                    Clear demo data
                  </Button>
                }
              />
            )}
            <Control
              icon="warning"
              title="Delete all data"
              text="Permanently removes every deal, account, contact, task and inbox lead from this browser. Export a backup first."
              action={
                <Button variant="secondary" onClick={() => setConfirm('delete')} className="border-error-ink text-error-ink">
                  Delete all data
                </Button>
              }
            />
          </ul>
        </Card>

        <Card title="How this becomes production" subtitle="What is built today, and what a shared system would change." className="xl:col-span-2">
          <div className="grid gap-6 lg:grid-cols-2">
            <div className="space-y-3 text-sm">
              <h3 className="text-sm font-semibold">Delivery configured for this site</h3>
              <ul className="space-y-3">
                {content.engine.leads.transports.map((t, i) => {
                  const d = describeTransport(t.type);
                  return (
                    <li key={`${t.type}-${i}`} className="flex items-start gap-2">
                      <Icon name={TRANSPORT_ICON[t.type]} className="mt-0.5 shrink-0 text-icon" />
                      <div>
                        <p className="font-semibold">{d.label}</p>
                        <p className="text-ink-muted">{d.detail}</p>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>
            <div className="space-y-3 text-sm">
              <h3 className="text-sm font-semibold">Going further</h3>
              <ul className="list-disc space-y-2 pl-5 text-ink-muted marker:text-icon">
                <li>
                  <span className="text-ink">Receive leads for real.</span> Add a webhook transport (Formspree, Web3Forms, n8n, Zapier or your own function) or a GitHub
                  issue transport to the site configuration. Pages need no code changes.
                </li>
                <li>
                  <span className="text-ink">Share one CRM across people and devices.</span> Replace the browser storage adapter that this console reads and writes with a
                  server-backed one. The reducer, selectors and import and export stay the same.
                </li>
                <li>
                  <span className="text-ink">Not built into this template:</span> user accounts, a shared database and automatic delivery into this console. The steps are in{' '}
                  <code className="rounded-sm border border-rule bg-panel-alt px-1 py-0.5 font-mono text-xs">docs/engine/ENGINE.md</code> under Production path.
                </li>
              </ul>
            </div>
          </div>
        </Card>
      </div>

      <ConfirmDialog
        open={pending !== null}
        title="Replace all data with this backup?"
        confirmLabel="Replace data"
        danger
        onConfirm={commitImport}
        onCancel={() => setPending(null)}
      >
        {pending && incoming && (
          <>
            <p>
              <strong className="font-semibold">{pending.name}</strong> contains {plural(incoming.deals, 'deal')}, {plural(incoming.accounts, 'account')},{' '}
              {plural(incoming.contacts, 'contact')}, {plural(incoming.tasks, 'task')} and {plural(incoming.inbox, 'inbox lead')}.
            </p>
            <p>
              This browser currently holds {plural(counts.deals, 'deal')} and {plural(counts.accounts, 'account')}. They will be replaced. You can undo this until you leave
              the console.
            </p>
          </>
        )}
      </ConfirmDialog>

      <ConfirmDialog
        open={confirm !== null}
        title={CONFIRM_TEXT[confirm ?? 'reset'].title}
        confirmLabel={CONFIRM_TEXT[confirm ?? 'reset'].confirm}
        danger={confirm === 'delete'}
        onConfirm={commitConfirm}
        onCancel={() => setConfirm(null)}
      >
        <p>{CONFIRM_TEXT[confirm ?? 'reset'].body}</p>
      </ConfirmDialog>
    </>
  );
}

const TRANSPORT_ICON: Record<string, IconName> = { local: 'database', mailto: 'mail', webhook: 'globe', 'github-issue': 'git-branch' };

const CONFIRM_TEXT: Record<Confirm, { title: string; confirm: string; body: string }> = {
  reset: {
    title: 'Reset the demo data?',
    confirm: 'Reset demo',
    body: 'Current deals, accounts, contacts, activities and tasks are replaced by the fictional demo set. New leads in your inbox are kept.',
  },
  clear: {
    title: 'Clear the demo data?',
    confirm: 'Clear demo data',
    body: 'The fictional demo records are removed and the console is left empty. New leads in your inbox are kept.',
  },
  delete: {
    title: 'Delete all data?',
    confirm: 'Delete everything',
    body: 'Every deal, account, contact, task and inbox lead is removed from this browser. There is no server copy. Export a backup first if you might need it.',
  },
};

function Control({ icon, title, text, action }: { icon: IconName; title: string; text: string; action: ReactNode }) {
  return (
    <li className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
      <div className="flex min-w-0 flex-1 basis-60 items-start gap-2">
        <Icon name={icon} className="mt-0.5 shrink-0 text-icon" />
        <div className="text-sm">
          <p className="font-semibold">{title}</p>
          <p className="text-ink-muted">{text}</p>
        </div>
      </div>
      {action}
    </li>
  );
}

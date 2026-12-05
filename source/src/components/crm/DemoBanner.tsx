import { dispatch, undoCrm } from '../../engine/react/crmStore';
import { CRM_PATHS } from '../../engine/crm/ui';
import { Link } from 'react-router-dom';
import { Button } from '../Button';
import { Icon } from '../Icon';
import { toast } from '../ui/Toast';
import { useCrm } from './context';

export function DemoBanner() {
  const { state } = useCrm();

  if (!state.demo) {
    return (
      <p className="flex items-start gap-2 rounded-sm border border-rule bg-panel-alt px-3 py-2 text-sm text-ink-muted">
        <Icon name="lock" className="mt-0.5 shrink-0 text-icon" />
        <span>
          Local-first: everything here is stored in this browser only and there is no server. Export a backup from{' '}
          <Link to={CRM_PATHS.settings} className="text-accent-ink underline underline-offset-2">
            Settings
          </Link>{' '}
          before clearing site data or switching device.
        </span>
      </p>
    );
  }

  const clear = () => {
    dispatch({ type: 'demo/clear' });
    toast('Demo data cleared. The console is now empty.', { action: { label: 'Undo', run: undoCrm } });
  };
  const reset = () => {
    dispatch({ type: 'demo/reset' });
    toast('Demo data restored to its original state.', { action: { label: 'Undo', run: undoCrm } });
  };

  return (
    <section aria-label="Demo data" className="rounded-sm border border-warn-ink bg-warn/10 p-3 sm:px-4">
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <p className="flex min-w-0 flex-1 basis-80 items-start gap-2 text-sm">
          <Icon name="info" className="mt-0.5 shrink-0 text-warn-ink" />
          <span>
            <strong className="font-semibold">Demo data.</strong> These deals, accounts and contacts are fictional (every email ends in .example). Nothing leaves
            this browser; there is no server. Clear it to start with your own leads.
          </span>
        </p>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" icon="reset" onClick={reset}>
            Reset demo
          </Button>
          <Button variant="secondary" icon="trash" onClick={clear}>
            Clear demo data
          </Button>
        </div>
      </div>
    </section>
  );
}

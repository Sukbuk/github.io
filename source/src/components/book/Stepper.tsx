import { Icon } from '../Icon';
import { cx } from '../../lib/cx';

export interface StepperStep {
  label: string;
  /** Element id to scroll to; only offered once the step is done. */
  target?: string;
}

interface StepperProps {
  steps: readonly StepperStep[];
  /** Index of the step the visitor is on. Earlier steps are done. */
  current: number;
  onJump: (target: string) => void;
}

export function Stepper({ steps, current, onJump }: StepperProps) {
  return (
    <nav aria-label="Request progress">
      <ol className="grid grid-cols-4 gap-2 sm:gap-4">
        {steps.map((step, i) => {
          const done = i < current;
          const active = i === current;
          const body = (
            <>
              <span className="flex items-center gap-1.5 font-mono text-xs text-ink-muted">
                {done ? <Icon name="check" size={16} className="text-success-ink" /> : String(i + 1).padStart(2, '0')}
              </span>
              <span className={cx('mt-0.5 block text-sm', active ? 'font-semibold text-ink' : done ? 'text-ink' : 'text-ink-muted')}>
                {step.label}
              </span>
            </>
          );
          return (
            <li
              key={step.label}
              aria-current={active ? 'step' : undefined}
              className={cx('border-t-2 pt-2', done || active ? 'border-accent' : 'border-rule')}
            >
              {done && step.target ? (
                <button
                  type="button"
                  onClick={() => onJump(step.target as string)}
                  className="-my-2 block min-h-11 w-full py-2 text-left"
                >
                  {body}
                  <span className="sr-only"> (completed, go back to this step)</span>
                </button>
              ) : (
                body
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

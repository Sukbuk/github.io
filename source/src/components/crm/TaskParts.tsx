import { useRef, useState, type FormEvent } from 'react';
import { cx } from '../../lib/cx';
import { isoDay, shiftDays, type Task, type TaskPriority } from '../../engine/crm';
import { crmStore, dispatch, undoCrm } from '../../engine/react/crmStore';
import { dueLabel, parseTask, type TaskInput } from '../../engine/crm/ui';
import { Button } from '../Button';
import { Field } from '../Field';
import { toast } from '../ui/Toast';
import { SelectField, IconButton, Flag } from './bits';
import { useCrm } from './context';
import { useFocusFirstInvalid } from './hooks';

const PRIORITIES: { value: TaskPriority; label: string }[] = [
  { value: 'low', label: 'Low' },
  { value: 'normal', label: 'Normal' },
  { value: 'high', label: 'High' },
];

const NONE = '';

interface TaskAddFormProps {
  /** Fixes the deal; otherwise the form offers an optional deal select. */
  dealId?: string;
  deals?: readonly { id: string; title: string }[];
}

export function TaskAddForm({ dealId, deals }: TaskAddFormProps) {
  const { now } = useCrm();
  const [title, setTitle] = useState('');
  const [due, setDue] = useState(() => isoDay(shiftDays(now, 1)));
  const [priority, setPriority] = useState<TaskPriority>('normal');
  const [pickedDeal, setPickedDeal] = useState(NONE);
  const [errors, setErrors] = useState<Partial<Record<keyof TaskInput, string>>>({});
  const [attempt, setAttempt] = useState(0);
  const formRef = useRef<HTMLFormElement>(null);
  useFocusFirstInvalid(formRef, attempt);

  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const target = dealId ?? (pickedDeal === NONE ? undefined : pickedDeal);
    const parsed = parseTask({ title, due, priority }, target);
    if (!parsed.ok) {
      setErrors(parsed.errors);
      setAttempt((n) => n + 1);
      return;
    }
    const count = crmStore.get().tasks.length;
    const next = dispatch({ type: 'task/add', task: parsed.value });
    if (next.tasks.length === count) {
      toast('The task could not be added.', { tone: 'error' });
      return;
    }
    setTitle('');
    setErrors({});
    toast('Task added', { tone: 'success', action: { label: 'Undo', run: undoCrm } });
  };

  return (
    <form ref={formRef} onSubmit={submit} noValidate className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_10rem] lg:grid-cols-[minmax(0,1fr)_10rem_9rem_auto]">
      <Field
        className="sm:col-span-2 lg:col-span-1"
        label="New task"
        required
        value={title}
        onChange={(e) => {
          setTitle(e.target.value);
          if (errors.title) setErrors((x) => ({ ...x, title: undefined }));
        }}
        error={errors.title}
        placeholder="Send the revised scope"
        autoComplete="off"
      />
      <Field
        label="Due"
        type="date"
        required
        value={due}
        onChange={(e) => {
          setDue(e.target.value);
          if (errors.due) setErrors((x) => ({ ...x, due: undefined }));
        }}
        error={errors.due}
      />
      <SelectField label="Priority" value={priority} onChange={(v) => setPriority(v as TaskPriority)} options={PRIORITIES} />
      {dealId === undefined && deals && (
        <SelectField
          className="sm:col-span-2 lg:col-span-3"
          label="Deal (optional)"
          value={pickedDeal}
          onChange={setPickedDeal}
          options={[{ value: NONE, label: 'Not linked to a deal' }, ...deals.map((d) => ({ value: d.id, label: d.title }))]}
        />
      )}
      <div className="flex items-end sm:col-span-2 lg:col-span-1">
        <Button type="submit" icon="plus" className="w-full sm:w-auto">
          Add task
        </Button>
      </div>
    </form>
  );
}

interface TaskRowProps {
  task: Task;
  now: Date;
  /** Shown as a link to the deal when the row is outside the deal's own drawer. */
  dealTitle?: string;
  onOpenDeal?: (id: string) => void;
}

export function TaskRow({ task, now, dealTitle, onOpenDeal }: TaskRowProps) {
  const due = dueLabel(task.due, now);
  const dueTone = task.done ? 'text-ink-muted' : due.tone === 'overdue' ? 'text-error-ink' : due.tone === 'today' ? 'text-warn-ink' : 'text-ink-muted';

  const remove = () => {
    dispatch({ type: 'task/delete', id: task.id });
    toast('Task deleted', { action: { label: 'Undo', run: undoCrm } });
  };

  return (
    <li className="flex items-start gap-1 border-b border-rule py-0.5 last:border-b-0">
      <label className="inline-flex size-11 shrink-0 cursor-pointer items-center justify-center">
        <input
          type="checkbox"
          checked={task.done}
          onChange={() => dispatch({ type: 'task/toggle', id: task.id })}
          aria-label={`${task.done ? 'Reopen' : 'Mark done'}: ${task.title}`}
          className="size-5 cursor-pointer accent-accent"
        />
      </label>
      <div className="min-w-0 flex-1 py-2.5">
        <p className={cx('text-sm leading-snug', task.done && 'text-ink-muted line-through')}>{task.title}</p>
        <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
          <span className={cx('font-mono font-medium', dueTone)}>{task.done ? `Due ${task.due}` : due.text}</span>
          {task.priority === 'high' && !task.done && (
            <Flag tone="warn" icon="flag">
              High
            </Flag>
          )}
          {dealTitle && onOpenDeal && task.dealId && (
            <button type="button" onClick={() => onOpenDeal(task.dealId!)} className="min-h-6 text-left text-accent-ink underline underline-offset-2 hover:text-accent-hover">
              {dealTitle}
            </button>
          )}
        </p>
      </div>
      <IconButton icon="trash" label={`Delete task: ${task.title}`} onClick={remove} />
    </li>
  );
}

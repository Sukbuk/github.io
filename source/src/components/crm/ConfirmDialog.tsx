import type { ReactNode } from 'react';
import { Button } from '../Button';
import { Dialog } from '../ui/Dialog';

export function ConfirmDialog({
  open,
  title,
  children,
  confirmLabel,
  danger = false,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  children: ReactNode;
  confirmLabel: string;
  danger?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return (
    <Dialog open={open} onClose={onCancel} title={title} className="w-[min(92vw,28rem)]">
      <div className="space-y-5 p-5">
        <div className="space-y-2 text-sm leading-relaxed">{children}</div>
        <div className="flex flex-wrap justify-end gap-2">
          <Button variant="secondary" onClick={onCancel}>
            Cancel
          </Button>
          <Button
            variant={danger ? 'secondary' : 'primary'}
            className={danger ? 'border-error-ink text-error-ink hover:border-error-ink' : undefined}
            icon={danger ? 'trash' : undefined}
            onClick={onConfirm}
          >
            {confirmLabel}
          </Button>
        </div>
      </div>
    </Dialog>
  );
}

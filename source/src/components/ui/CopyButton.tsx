import { useState } from 'react';
import { Button } from '../Button';
import { toast } from './Toast';

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // Older browsers and non-secure contexts: fall back to a transient textarea.
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    return ok;
  }
}

export function CopyButton({
  text,
  label = 'Copy',
  done = 'Copied to clipboard',
  variant = 'secondary',
  size = 'sm',
}: {
  text: string | (() => string);
  label?: string;
  done?: string;
  variant?: 'primary' | 'secondary' | 'ghost';
  size?: 'sm' | 'md';
}) {
  const [copied, setCopied] = useState(false);
  return (
    <Button
      variant={variant}
      size={size}
      icon={copied ? 'check' : 'copy'}
      onClick={async () => {
        const ok = await copyText(typeof text === 'function' ? text() : text);
        toast(ok ? done : 'Copy failed. Select the text and copy it manually.', { tone: ok ? 'success' : 'error' });
        if (ok) {
          setCopied(true);
          setTimeout(() => setCopied(false), 1800);
        }
      }}
    >
      {copied ? 'Copied' : label}
    </Button>
  );
}

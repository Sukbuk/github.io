import { useMemo, useState } from 'react';
import { behaviorStore } from '../engine/react/instances';
import { useStore } from '../engine/react/useStore';
import { lastUsedLabel } from '../engine/learn/ui';
import { Icon, type IconName } from '../components/Icon';
import { Reveal } from '../components/Reveal';
import { ToolCard } from '../components/toolkit/ToolCard';
import { toolkitTools } from '../components/toolkit/tools';
import { CtaBand } from '../components/ui/CtaBand';
import { PageHero } from '../components/ui/PageHero';

const PRINCIPLES: { icon: IconName; title: string; body: string }[] = [
  { icon: 'lock', title: 'No email to see the answer', body: 'Every result appears on the page. Asking for a copy is always optional.' },
  { icon: 'eye', title: 'Your numbers stay in your browser', body: 'Inputs are kept on this device and in the page address so you can share a result. Nothing is sent unless you choose to.' },
  { icon: 'scale', title: 'Honest about what they are', body: 'These are working estimates and self-assessments, not audits or guarantees.' },
];

export default function Toolkit() {
  const behavior = useStore(behaviorStore);
  const tools = useMemo(() => toolkitTools().filter((t) => t.enabled), []);
  const [now] = useState(() => new Date());

  return (
    <>
      <PageHero
        eyebrow="Toolkit"
        title="Free tools that give a real answer"
        lede="Work out whether a project pays back, see where your team stands, or price a piece of work. Each one gives you a result on the page without asking for an email."
      />

      <section aria-labelledby="tools-heading" className="container-base py-12 md:py-16">
        <h2 id="tools-heading" className="sr-only">
          Tools
        </h2>
        <ul className="grid gap-5 md:grid-cols-2">
          {tools.map((tool, i) => (
            <li key={tool.id} className={i === 0 && tools.length % 2 === 1 ? 'md:col-span-2' : undefined}>
              <Reveal className="h-full">
                <ToolCard tool={tool} lastUsed={lastUsedLabel(behavior, tool.signal, now)} className="h-full" />
              </Reveal>
            </li>
          ))}
        </ul>
        <p className="mt-6 text-sm text-ink-muted">
          A "Used" badge means you have used that tool in this browser before. It is remembered on your device only.
        </p>
      </section>

      <section aria-labelledby="principles-heading" className="border-t border-rule bg-panel">
        <div className="container-base py-12 md:py-14">
          <h2 id="principles-heading" className="text-2xl">
            How the toolkit works
          </h2>
          <ul className="mt-8 grid gap-px overflow-hidden rounded-lg border border-rule-strong bg-rule-strong md:grid-cols-3">
            {PRINCIPLES.map((p) => (
              <li key={p.title} className="bg-panel p-6">
                <Icon name={p.icon} size={24} className="text-accent-ink" />
                <h3 className="mt-4 text-lg">{p.title}</h3>
                <p className="mt-2 text-ink-muted">{p.body}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <CtaBand />
    </>
  );
}

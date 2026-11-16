// Dev-only living style guide (route /__kit, excluded from production builds).
import { useState } from 'react';
import { Button } from '../components/Button';
import { Chip } from '../components/Chip';
import { Field } from '../components/Field';
import { Icon, type IconName } from '../components/Icon';
import { Panel } from '../components/Panel';
import { SpecList, SpecRow } from '../components/SpecRow';
import { Tabs } from '../components/Tabs';
import { tabPanelProps } from '../lib/tabs';
import { useTheme } from '../hooks/useTheme';

const ICONS: IconName[] = ['sun', 'moon', 'menu', 'x', 'check', 'plus', 'chevron-down', 'arrow-right', 'arrow-up-right', 'mail', 'phone', 'map-pin', 'linkedin', 'download', 'sliders', 'reset', 'alert'];
const TABS = [{ id: 'one', label: 'Overview' }, { id: 'two', label: 'Architecture' }, { id: 'three', label: 'Delivery' }];

export default function Kit() {
  const { isDark, toggleTheme } = useTheme();
  const [tab, setTab] = useState('one');
  const [busy, setBusy] = useState(false);

  return (
    <div className="container-base space-y-12 py-12">
      <header className="flex items-center justify-between gap-4">
        <h1>Kit</h1>
        <Button variant="secondary" icon={isDark ? 'sun' : 'moon'} onClick={toggleTheme}>
          {isDark ? 'Light' : 'Dark'} theme
        </Button>
      </header>

      <section aria-labelledby="k-btn" className="space-y-4">
        <h2 id="k-btn">Buttons</h2>
        {(['primary', 'secondary', 'ghost'] as const).map((v) => (
          <div key={v} className="flex flex-wrap items-center gap-3">
            <span className="spec-label w-24">{v}</span>
            <Button variant={v} size="sm">Small</Button>
            <Button variant={v}>Default</Button>
            <Button variant={v} size="lg" iconRight="arrow-right">Large</Button>
            <Button variant={v} icon="download">With icon</Button>
            <Button variant={v} disabled>Disabled</Button>
            <Button variant={v} loading={busy} onClick={() => { setBusy(true); setTimeout(() => setBusy(false), 1500); }}>Loading</Button>
            <Button variant={v} to="/">Route link</Button>
          </div>
        ))}
      </section>

      <section aria-labelledby="k-panel" className="space-y-4">
        <h2 id="k-panel">Panels, chips, specs</h2>
        <div className="grid gap-4 md:grid-cols-3">
          <Panel><h3>Base</h3><p className="text-ink-muted">Sits on the canvas.</p></Panel>
          <Panel interactive><h3>Interactive</h3><p className="text-ink-muted">Hover for the halo.</p></Panel>
          <Panel tone="alt"><h3>Alt</h3><p className="text-ink-muted">Recessed well.</p></Panel>
        </div>
        <div className="flex flex-wrap gap-2">
          <Chip>Neutral</Chip><Chip variant="accent">Accent</Chip><Chip variant="muted">Muted</Chip>
          {['Revit API', 'C#', '.NET', 'Autodesk APS', 'React', 'Python'].map((t) => <Chip key={t} swatch={t}>{t}</Chip>)}
        </div>
        <Panel>
          <SpecList>
            <SpecRow label="Client">Amazon / AWS</SpecRow>
            <SpecRow label="Platform">Revit API · C# · .NET Framework</SpecRow>
            <SpecRow label="Outcome">80% reduction in design time across 100+ locations.</SpecRow>
          </SpecList>
        </Panel>
      </section>

      <section aria-labelledby="k-tabs" className="space-y-4">
        <h2 id="k-tabs">Tabs</h2>
        <Tabs tabs={TABS} value={tab} onChange={setTab} label="Example sections" idPrefix="kit" />
        <div {...tabPanelProps('kit', tab)} className="rounded-sm p-4 text-ink-muted">Panel for “{TABS.find((t) => t.id === tab)?.label}”.</div>
      </section>

      <section aria-labelledby="k-field" className="grid gap-6 md:grid-cols-2">
        <h2 id="k-field" className="md:col-span-2">Fields</h2>
        <Field label="Name" placeholder="Ada Lovelace" required />
        <Field label="Email" type="email" hint="We only use this to reply." placeholder="you@company.com" />
        <Field label="Company" error="Company is required." defaultValue="" />
        <Field label="Disabled" disabled defaultValue="Read only" />
        <Field label="Message" multiline className="md:col-span-2" />
      </section>

      <section aria-labelledby="k-icons" className="space-y-4">
        <h2 id="k-icons">Icons</h2>
        <div className="flex flex-wrap gap-6">
          {ICONS.map((n) => (
            <figure key={n} className="flex w-24 flex-col items-center gap-2 text-ink">
              <Icon name={n} size={24} />
              <Icon name={n} size={16} />
              <figcaption className="spec-label">{n}</figcaption>
            </figure>
          ))}
        </div>
      </section>
    </div>
  );
}

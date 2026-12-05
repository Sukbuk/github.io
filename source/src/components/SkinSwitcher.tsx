import { useState } from 'react';
import { useStore } from '../engine/react/useStore';
import { features, prefsStore, setSkin } from '../engine/react/instances';
import { content } from '../content';
import { Segmented } from './ui/Segmented';

const PRESETS = content.engine.skins.presets;

/** Colour skin picker. Skins only re-tint the accent family, so every one keeps the contrast the CI checks. */
export function SkinSwitcher({ className }: { className?: string }) {
  const prefs = useStore(prefsStore);
  // A local mirror keeps the control responsive even if storage is blocked and the store cannot persist.
  const [value, setValue] = useState(prefs.skin);
  if (!features.skins) return null;
  return (
    <Segmented
      label="Colour skin"
      className={className}
      value={prefs.skin === value ? value : prefs.skin}
      onChange={(id) => {
        setValue(id);
        setSkin(id);
      }}
      options={PRESETS.map((p) => ({ value: p.id, label: p.label }))}
      wrap
    />
  );
}

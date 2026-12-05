import { useId, useState } from 'react';
import { resolveZoneInput, zoneOption, type ZoneOption } from '../../engine/scheduling/ui';
import { Button } from '../Button';

interface TimeZonePickerProps {
  options: readonly ZoneOption[];
  value: string;
  businessTz: string;
  detected: string | null;
  now: Date;
  onChange: (zone: string) => void;
}

/** A searchable zone field: type a city or IANA name, or pick from the suggestions. Unknown zones are rejected, never guessed. */
export function TimeZonePicker({ options, value, businessTz, detected, now, onChange }: TimeZonePickerProps) {
  const uid = useId();
  const [draft, setDraft] = useState<string | null>(null);
  const [invalid, setInvalid] = useState(false);
  const current = zoneOption(value, now);
  const business = zoneOption(businessTz, now);

  return (
    <div>
      <label htmlFor={`${uid}-zone`} className="spec-label mb-2 block">
        Your time zone
      </label>
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start">
        <div className="min-w-0 flex-1">
          <input
            id={`${uid}-zone`}
            list={`${uid}-zones`}
            value={draft ?? current.label}
            autoComplete="off"
            spellCheck={false}
            aria-invalid={invalid || undefined}
            aria-describedby={`${uid}-help`}
            onFocus={(e) => e.currentTarget.select()}
            onChange={(e) => {
              const text = e.target.value;
              setDraft(text);
              const zone = resolveZoneInput(text, options);
              setInvalid(false);
              if (zone) onChange(zone);
            }}
            onBlur={() => {
              if (draft !== null && !resolveZoneInput(draft, options)) setInvalid(true);
              setDraft(null);
            }}
            className="block min-h-11 w-full rounded-sm border border-rule-strong bg-panel px-3 py-2 text-[0.9375rem] text-ink focus:border-accent-ink aria-[invalid=true]:border-error-ink"
          />
          <datalist id={`${uid}-zones`}>
            {options.map((o) => (
              <option key={o.id} value={o.label} />
            ))}
          </datalist>
        </div>
        {detected && detected !== value && (
          <Button variant="secondary" icon="globe" onClick={() => onChange(detected)}>
            Use {zoneOption(detected, now).city}
          </Button>
        )}
      </div>
      <p id={`${uid}-help`} className="mt-2 text-sm text-ink-muted">
        {invalid ? (
          <span role="alert" className="text-error-ink">
            That time zone was not recognised, so {current.label} is still in use. Try a city such as Chicago, or a name such as Europe/Paris.
          </span>
        ) : (
          <>
            Times show in your zone and in the business zone, {business.label}.
          </>
        )}
      </p>
    </div>
  );
}

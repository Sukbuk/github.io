import { useCallback, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { content } from '../../content';
import { generateSlots, isoDay, wallParts, type SchedulingConfig, type Slot } from '../../engine/scheduling';
import {
  buildBookingSearch,
  buildDayStrip,
  detectTimeZone,
  firstAvailableDay,
  parseBookingParams,
  resolveSlot,
  slotView,
  zoneOptions,
  type BookingParams,
  type DayCell,
  type SlotView,
  type ZoneOption,
} from '../../engine/scheduling/ui';

export type MeetingType = SchedulingConfig['meetingTypes'][number];

export interface BookingFlow {
  cfg: SchedulingConfig;
  now: Date;
  businessTz: string;
  visitorTz: string;
  detected: string | null;
  zones: ZoneOption[];
  meeting: MeetingType | undefined;
  pkgId: string | undefined;
  cells: DayCell[];
  /** The day shown in the time grid: the chosen day, else the first with any times. */
  dayCell: DayCell | undefined;
  views: SlotView[];
  slot: Slot | undefined;
  view: SlotView | undefined;
  chooseMeeting: (id: string) => void;
  chooseZone: (zone: string) => void;
  chooseDay: (day: string) => void;
  chooseSlot: (slot: Slot) => void;
  restart: () => void;
}

const PACKAGE_IDS = content.packages.map((p) => p.id);

/**
 * All booking state lives in the address (`?type=&pkg=&tz=&day=&slot=`), so a half-finished request survives a
 * refresh and can be shared. Everything else is derived from it.
 */
export function useBookingFlow(): BookingFlow {
  const cfg = content.engine.scheduling;
  const [params, setParams] = useSearchParams();
  const [now] = useState(() => new Date());
  const [detected] = useState(detectTimeZone);

  const state = useMemo(() => parseBookingParams(params, cfg, PACKAGE_IDS), [params, cfg]);
  const businessTz = cfg.timezone;
  const visitorTz = state.tz ?? detected ?? businessTz;
  const zones = useMemo(() => zoneOptions(detected, businessTz, now), [detected, businessTz, now]);

  const meeting = cfg.meetingTypes.find((m) => m.id === state.type);
  const slots = useMemo(() => (meeting ? generateSlots(cfg, { now, minutes: meeting.minutes }) : []), [cfg, meeting, now]);
  const cells = useMemo(() => buildDayStrip(slots, cfg, visitorTz, now), [slots, cfg, visitorTz, now]);

  const slot = resolveSlot(slots, state.slot);
  const slotDay = slot ? isoDay(wallParts(new Date(slot.start), visitorTz)) : undefined;
  const wanted = slotDay ?? state.day;
  const dayCell = cells.find((c) => c.day === wanted && c.available) ?? firstAvailableDay(cells);

  const views = useMemo(
    () => (dayCell?.slots ?? []).map((s) => slotView(s, visitorTz, businessTz)),
    [dayCell, visitorTz, businessTz],
  );
  const view = useMemo(() => (slot ? slotView(slot, visitorTz, businessTz) : undefined), [slot, visitorTz, businessTz]);

  const write = useCallback(
    (next: BookingParams) => setParams(buildBookingSearch(next).replace(/^\?/, ''), { replace: true }),
    [setParams],
  );

  const chooseMeeting = useCallback(
    (id: string) => write({ type: id, pkg: state.pkg, tz: state.tz }),
    [write, state.pkg, state.tz],
  );
  const chooseZone = useCallback(
    (zone: string) => write({ ...state, tz: zone, day: slot ? undefined : state.day }),
    [write, state, slot],
  );
  const chooseDay = useCallback((day: string) => write({ ...state, day, slot: undefined }), [write, state]);
  const chooseSlot = useCallback(
    (next: Slot) => write({ ...state, day: dayCell?.day ?? state.day, slot: next.start }),
    [write, state, dayCell],
  );
  const restart = useCallback(() => write({ pkg: state.pkg, tz: state.tz }), [write, state.pkg, state.tz]);

  return {
    cfg,
    now,
    businessTz,
    visitorTz,
    detected,
    zones,
    meeting,
    pkgId: state.pkg,
    cells,
    dayCell,
    views,
    slot,
    view,
    chooseMeeting,
    chooseZone,
    chooseDay,
    chooseSlot,
    restart,
  };
}

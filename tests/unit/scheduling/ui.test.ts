import { content } from '../../../source/src/content';
import type { EngineManifest } from '../../../source/src/content/schema';
import {
  generateSlots,
  isoDay,
  wallParts,
  type Slot,
} from '../../../source/src/engine/scheduling';
import {
  COMMON_ZONES,
  buildBookingSearch,
  buildDayStrip,
  fallbackMailto,
  firstAvailableDay,
  groupByPart,
  makeBooking,
  parseBookingParams,
  partOfDay,
  requestMessage,
  resolveSlot,
  resolveZoneInput,
  slotView,
  stepAvailableDay,
  zoneCity,
  zoneOptions,
} from '../../../source/src/engine/scheduling/ui';

type Config = EngineManifest['scheduling'];

const NY = 'America/New_York';
const cfg: Config = {
  provider: 'native',
  timezone: NY,
  weekdays: [1, 2, 3, 4, 5],
  startHour: 10,
  endHour: 16,
  leadHours: 24,
  horizonDays: 28,
  blackout: ['2027-01-18'],
  meetingTypes: [
    { id: 'intro', label: 'Intro call', minutes: 30, summary: 'Say hello.' },
    { id: 'scoping', label: 'Scoping session', minutes: 60, summary: 'Go deep.' },
  ],
};

// Monday 10:00 in New York.
const NOW = new Date('2027-01-04T15:00:00Z');
const slots = generateSlots(cfg, { now: NOW, minutes: 30 });

describe('time zone options', () => {
  it('lists the detected zone first, then the business zone, with no duplicates', () => {
    const options = zoneOptions('Africa/Accra', NY, NOW);
    expect(options[0].id).toBe('Africa/Accra');
    expect(options[1].id).toBe(NY);
    const ids = options.map((o) => o.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids).toHaveLength(COMMON_ZONES.length + 1);
    expect(zoneOptions('Asia/Tokyo', NY, NOW)).toHaveLength(COMMON_ZONES.length);
  });

  it('drops zones the runtime does not know', () => {
    const ids = zoneOptions('Mars/Olympus_Mons', NY, NOW).map((o) => o.id);
    expect(ids).not.toContain('Mars/Olympus_Mons');
    expect(zoneOptions(null, NY, NOW)[0].id).toBe(NY);
  });

  it('labels a zone with its city and abbreviation', () => {
    expect(zoneCity('America/Argentina/Buenos_Aires')).toBe('Buenos Aires');
    expect(zoneCity('UTC')).toBe('UTC');
    expect(zoneOptions(null, NY, NOW)[0]).toMatchObject({ city: 'New York', abbr: 'EST', label: 'New York (EST)' });
  });

  it('resolves typed input by id, city or label in any case, or any valid IANA name', () => {
    const options = zoneOptions(null, NY, NOW);
    expect(resolveZoneInput('america/new_york', options)).toBe(NY);
    expect(resolveZoneInput('  new york ', options)).toBe(NY);
    expect(resolveZoneInput('New York (EST)', options)).toBe(NY);
    expect(resolveZoneInput('Africa/Accra', options)).toBe('Africa/Accra');
    expect(resolveZoneInput('Atlantis', options)).toBeNull();
    expect(resolveZoneInput('   ', options)).toBeNull();
  });
});

describe('day strip', () => {
  it('runs through every calendar day from the visitor today to the end of the horizon', () => {
    const cells = buildDayStrip(slots, cfg, NY, NOW);
    expect(cells[0].day).toBe('2027-01-04');
    expect(cells.at(-1)!.day).toBe('2027-02-01');
    const days = cells.map((c) => c.day);
    expect(new Set(days).size).toBe(days.length);
    expect(cells).toHaveLength(29);
  });

  it('cannot select weekends, blackout dates or days inside the lead time', () => {
    const cells = buildDayStrip(slots, cfg, NY, NOW);
    const byDay = new Map(cells.map((c) => [c.day, c]));
    expect(byDay.get('2027-01-04')!.available).toBe(false);
    expect(byDay.get('2027-01-09')!.available).toBe(false);
    expect(byDay.get('2027-01-10')!.available).toBe(false);
    expect(byDay.get('2027-01-18')!.available).toBe(false);
    expect(byDay.get('2027-01-19')!.available).toBe(true);
    expect(firstAvailableDay(cells)!.day).toBe('2027-01-05');
    for (const cell of cells) expect(cell.available).toBe(cell.slots.length > 0);
  });

  it('files every slot under its day in the visitor zone, exactly once', () => {
    for (const zone of [NY, 'Pacific/Auckland', 'America/Los_Angeles', 'Asia/Kolkata']) {
      const cells = buildDayStrip(slots, cfg, zone, NOW);
      expect(cells.flatMap((c) => c.slots)).toHaveLength(slots.length);
      for (const cell of cells) {
        for (const slot of cell.slots) expect(isoDay(wallParts(new Date(slot.start), zone))).toBe(cell.day);
      }
    }
  });

  it('steps to the nearest selectable day and stops at the ends', () => {
    const cells = buildDayStrip(slots, cfg, NY, NOW);
    expect(stepAvailableDay(cells, null, 1)).toBe('2027-01-05');
    expect(stepAvailableDay(cells, '2027-01-08', 1)).toBe('2027-01-11');
    expect(stepAvailableDay(cells, '2027-01-11', -1)).toBe('2027-01-08');
    expect(stepAvailableDay(cells, '2027-01-05', -1)).toBe('2027-01-05');
    expect(stepAvailableDay(cells, '2027-01-09', 1)).toBe('2027-01-11');
    expect(stepAvailableDay([], null, 1)).toBeNull();
  });
});

describe('slot view', () => {
  const first = slots[0];

  it('shows one time when both zones read the same', () => {
    const view = slotView(first, NY, NY);
    expect(view.sameClock).toBe(true);
    expect(view.text).toBe('10:00 AM EST');
    expect(view.part).toBe('morning');
  });

  it('shows both zones when they differ', () => {
    const view = slotView(first, 'Europe/London', NY);
    expect(view.sameClock).toBe(false);
    expect(view.businessTime).toBe('10:00 AM');
    expect(view.visitorTime).toBe('3:00 PM');
    expect(view.text).toBe('10:00 AM EST / 3:00 PM your time');
    expect(view.aria).toContain('3:00 PM');
    expect(view.aria).toContain('10:00 AM');
  });

  it('names the business weekday when the visitor is on a different day', () => {
    const late = slots.find((s) => new Date(s.start).toISOString() === '2027-01-05T20:00:00.000Z')!;
    const view = slotView(late, 'Pacific/Auckland', NY);
    expect(view.businessDayDiffers).toBe(true);
    expect(view.text.startsWith('Tue 3:00 PM EST')).toBe(true);
  });

  it('buckets by the visitor local hour', () => {
    expect([4, 5, 11, 12, 16, 17, 20, 21, 0].map(partOfDay)).toEqual([
      'night', 'morning', 'morning', 'afternoon', 'afternoon', 'evening', 'evening', 'night', 'night',
    ]);
    const views = slots.slice(0, 12).map((s) => slotView(s, NY, NY));
    const groups = groupByPart(views);
    expect(groups.map((g) => g.part)).toEqual(['morning', 'afternoon']);
    expect(groups.flatMap((g) => g.views)).toHaveLength(views.length);
  });

  it('finds a slot only by its exact start', () => {
    expect(resolveSlot(slots, first.start)).toBe(first);
    expect(resolveSlot(slots, '2027-01-05T15:01:00.000Z')).toBeUndefined();
    expect(resolveSlot(slots, null)).toBeUndefined();
  });
});

describe('booking URL state', () => {
  it('reads valid parameters and drops invalid ones', () => {
    expect(parseBookingParams('?type=scoping&pkg=adoption-sprint&tz=Europe/Paris&day=2027-01-12&slot=2027-01-12T15:00:00.000Z', cfg))
      .toEqual({ type: 'scoping', pkg: 'adoption-sprint', tz: 'Europe/Paris', day: '2027-01-12', slot: '2027-01-12T15:00:00.000Z' });
    expect(parseBookingParams('?type=nope&pkg=a b&tz=Mars/Base&day=tomorrow&slot=later', cfg)).toEqual({});
    expect(parseBookingParams('?pkg=ghost', cfg, ['adoption-sprint'])).toEqual({});
    expect(parseBookingParams(new URLSearchParams('type=intro'), cfg)).toEqual({ type: 'intro' });
  });

  it('writes a stable query string and round-trips', () => {
    const state = { slot: '2027-01-12T15:00:00.000Z', type: 'intro', tz: 'Europe/Paris', pkg: 'adoption-sprint', day: '2027-01-12' };
    const search = buildBookingSearch(state);
    expect(search.startsWith('?type=intro&pkg=adoption-sprint&tz=Europe%2FParis&day=2027-01-12&slot=')).toBe(true);
    expect(parseBookingParams(search, cfg)).toEqual(state);
    expect(buildBookingSearch({})).toBe('');
  });
});

describe('booking text', () => {
  const slot: Slot = slots[0];
  const booking = makeBooking({
    id: 'req-1',
    slot,
    meeting: cfg.meetingTypes[0],
    siteName: content.site.name,
    organizerEmail: content.site.email,
    visitorEmail: 'sam@example.com',
  });

  it('describes the call as a request, not a confirmed meeting', () => {
    expect(booking.title).toContain('(requested)');
    expect(booking.description).toMatch(/request until/);
    expect(booking.start).toBe(slot.start);
    expect(booking.organizerEmail).toBe(content.site.email);
    expect(booking.attendeeEmail).toBe('sam@example.com');
  });

  it('states the time in both zones and appends the visitor notes', () => {
    const text = requestMessage(booking, 'Europe/London', NY, '  We use Revit 2025.  ');
    expect(text).toContain('Europe/London');
    expect(text).toContain(NY);
    expect(text).toContain('Reply to: sam@example.com');
    expect(text.endsWith('Notes from the visitor:\nWe use Revit 2025.')).toBe(true);
    expect(requestMessage(booking, NY, NY, '   ')).not.toContain('Notes from the visitor');
  });

  it('encodes the fallback mailto', () => {
    expect(fallbackMailto('a@b.co', 'Call & chat', 'Hi there')).toBe('mailto:a@b.co?subject=Call%20%26%20chat&body=Hi%20there');
    expect(fallbackMailto('a@b.co', 'Hi')).toBe('mailto:a@b.co?subject=Hi');
  });
});

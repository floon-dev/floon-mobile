// What the app counts of itself, without saying whose phone it is: that it
// was installed, and that it was opened for the first time in a day, a week
// and a month. floon counts the same way and reports to the same server
// (`../floon/docs/design/stats.md`); both test the same example.

/** What is kept between starts. */
export interface Counted {
  /** The user turned counting off. */
  off: boolean;
  /** Since when something may be sent, in milliseconds since 1970; none until the user was told. */
  sendsFrom?: number;
  /** This install was reported, or is from before the app counted. */
  installed: boolean;
  /** The last day reported as opened, in days since 1970. */
  opened?: number;
}

export const NOTHING_COUNTED: Counted = { off: false, installed: false };

interface Event {
  name: 'installed' | 'opened';
  value?: 'day' | 'week' | 'month';
  count: number;
}

export interface Report {
  app: 'android';
  version: string;
  os: 'android';
  source: 'apk';
  events: Event[];
}

const DAY = 24 * 60 * 60 * 1000;

/** The day of `now`, in UTC: the same for every app and the server. */
export function dayOf(now: number): number {
  return Math.floor(now / DAY);
}

/** The first day of its week, a Monday: 1970 began on a Thursday. */
function weekOf(day: number): number {
  return day - ((day + 3) % 7);
}

function monthOf(day: number): number {
  return day - (new Date(day * DAY).getUTCDate() - 1);
}

/** What is to be reported at `now`, if anything may be. */
export function due(counted: Counted, now: number): Event[] {
  if (counted.off || counted.sendsFrom === undefined || now < counted.sendsFrom) return [];
  const today = dayOf(now);
  const last = counted.opened;
  const first = (of: (day: number) => number) => last === undefined || of(last) < of(today);
  const events: Event[] = [];
  if (!counted.installed) events.push({ name: 'installed', count: 1 });
  if (first((day) => day)) events.push({ name: 'opened', value: 'day', count: 1 });
  if (first(weekOf)) events.push({ name: 'opened', value: 'week', count: 1 });
  if (first(monthOf)) events.push({ name: 'opened', value: 'month', count: 1 });
  return events;
}

export function report(version: string, events: Event[]): Report {
  return { app: 'android', version, os: 'android', source: 'apk', events };
}

/** Reads what was kept; what does not fit is as if nothing was. */
export function readCounted(stored: string | null): Counted {
  try {
    const read = JSON.parse(stored ?? '') as Partial<Counted>;
    const number = (value: unknown) => (typeof value === 'number' ? value : undefined);
    return {
      off: read.off === true,
      installed: read.installed === true,
      sendsFrom: number(read.sendsFrom),
      opened: number(read.opened),
    };
  } catch {
    return NOTHING_COUNTED;
  }
}

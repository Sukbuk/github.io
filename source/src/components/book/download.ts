import { buildIcs, type Booking } from '../../engine/scheduling';

/** Saves a calendar file for the booking. The object URL is created for the click and revoked straight after. */
export function downloadIcs(booking: Booking, now: Date = new Date()): void {
  const blob = new Blob([buildIcs(booking, now)], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${booking.id || 'call-request'}.ics`;
  link.rel = 'noopener';
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 0);
}

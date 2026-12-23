import type { EventItem } from './api';

const DURATION_MS = 2 * 60 * 60 * 1000;

const stamp = (date: Date) => date.toISOString().replace(/[-:]|\.\d{3}/g, '');
const escape = (text: string) => text.replace(/[\\;,]/g, '\\$&').replace(/\r?\n/g, '\\n');

/** Fichier agenda (.ics) avec une alerte une heure avant. */
export function eventToIcs(event: EventItem, pageUrl: string): string {
  const start = new Date(event.startsAt);
  const place =
    event.kind === 'online_live'
      ? 'En ligne, sur Amani'
      : [event.venueAddress, event.city].filter(Boolean).join(', ');
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Amani//Evenements//FR',
    'BEGIN:VEVENT',
    `UID:${event.id}@amani`,
    `DTSTAMP:${stamp(new Date())}`,
    `DTSTART:${stamp(start)}`,
    `DTEND:${stamp(new Date(start.getTime() + DURATION_MS))}`,
    `SUMMARY:${escape(event.title)}`,
    `LOCATION:${escape(place)}`,
    `DESCRIPTION:${escape(`Avec ${event.organizer.fullName}\n${pageUrl}`)}`,
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    `DESCRIPTION:${escape(event.title)}`,
    'TRIGGER:-PT1H',
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
    '',
  ].join('\r\n');
}

export function downloadEventIcs(event: EventItem) {
  const ics = eventToIcs(event, `${window.location.origin}/evenements`);
  const url = URL.createObjectURL(new Blob([ics], { type: 'text/calendar;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'evenement-amani.ics';
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

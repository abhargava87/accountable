import { format } from 'date-fns';

// The value a datetime-local input uses: local time, to the minute. The server takes it as local time.
export function nowInputValue(now: Date = new Date()): string {
  return format(now, "yyyy-MM-dd'T'HH:mm");
}

export function toInputValue(iso: string): string {
  return iso.slice(0, 16);
}

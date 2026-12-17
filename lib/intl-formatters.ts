/**
 * Cached Intl.DateTimeFormat instances.
 *
 * Construction is far more expensive than formatting, and the app has only a
 * handful of option combos. Callers pass a stable key for their combo.
 */
const formatters = new Map<string, Intl.DateTimeFormat>();

export function getDateTimeFormat(
  key: string,
  locale: string,
  options: Intl.DateTimeFormatOptions,
  timeZone?: string,
): Intl.DateTimeFormat {
  let formatter = formatters.get(key);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat(
      locale,
      timeZone === undefined ? options : { ...options, timeZone },
    );
    formatters.set(key, formatter);
  }
  return formatter;
}

const hourInSaoPaulo = new Intl.DateTimeFormat('en-GB', { timeZone: 'America/Sao_Paulo', hour: '2-digit', hourCycle: 'h23' });
/** `?hora=noite` or `?hora=dia` in the address forces the look, to preview or test it at any time. */
const forced = typeof location === 'undefined' ? null : new URLSearchParams(location.search).get('hora');
export function isNightInSaoPaulo(date = new Date()): boolean {
  if (forced === 'noite') return true;
  if (forced === 'dia') return false;
  const hour = Number(hourInSaoPaulo.format(date));
  return hour < 6 || hour >= 18;
}

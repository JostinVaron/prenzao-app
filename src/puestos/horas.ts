/** «18:00» → «6 pm», «23:45» → «11:45 pm» */
export const h12 = (s: string) => {
  const [h, m] = s.split(':').map(Number);
  return `${h % 12 || 12}${m ? `:${String(m).padStart(2, '0')}` : ''} ${h < 12 ? 'am' : 'pm'}`;
};

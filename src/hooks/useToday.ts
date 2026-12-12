import { useSyncExternalStore } from 'react';
import { utcDay } from '@/domain/format';

const noSubscription = () => () => {};
const today = () => utcDay(new Date());

/**
 * Today's ISO date on the client. The server render (prerendered at build time) uses "",
 * which treats every dated station as future; the client then shows what is open today.
 */
export function useToday(): string {
  return useSyncExternalStore(noSubscription, today, () => '');
}

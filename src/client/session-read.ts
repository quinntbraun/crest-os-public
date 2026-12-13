import type { Proof } from './authentication';

// Observe an existing foreground session check. A background status panel
// must never refresh an idle session or replace a form's CSRF token.
type Observer = (proof: Proof | null) => void;
const observers = new Set<Observer>();
export function onSessionRead(read: Observer) {
  observers.add(read);
  return () => {
    observers.delete(read);
  };
}
export function sessionChecked(proof: Proof | null) {
  for (const observe of observers) observe(proof);
}

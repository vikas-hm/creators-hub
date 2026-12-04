import { useSyncExternalStore } from 'react';

// One sound setting for every video in the app.
// It starts off on every page load, because browsers do not allow sound before a tap.
let on = false;
const listeners = new Set();

const subscribe = (listener) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

const getSnapshot = () => on;

export function setSoundOn(value) {
  const next = !!value;
  if (next === on) return;
  on = next;
  listeners.forEach((listener) => listener());
}

export function useSoundOn() {
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}
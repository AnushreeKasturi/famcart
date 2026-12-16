import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useAuth } from '@/context/AuthContext';
import { useMyCircles } from '@/lib/db';
import type { Circle } from '@/lib/types';

type CircleState = {
  circles: Circle[];
  /** The circle shown on the home screen; null when you aren't in any. */
  current: Circle | null;
  loading: boolean;
  error: string | null;
  selectCircle: (circleId: string) => void;
};

const CircleContext = createContext<CircleState | null>(null);

const storageKey = (uid: string) => `currentCircle:${uid}`;

export function CircleProvider({ children }: { children: ReactNode }) {
  const uid = useAuth().user?.uid ?? null;
  const circles = useMyCircles(uid);
  // Tagged with the uid so one account's choice is never applied to another.
  const [choice, setChoice] = useState<{ uid: string; circleId: string | null } | null>(null);

  useEffect(() => {
    if (!uid) return;
    let active = true;
    const restore = (circleId: string | null) => {
      if (active) setChoice((c) => (c?.uid === uid ? c : { uid, circleId }));
    };
    AsyncStorage.getItem(storageKey(uid)).then(restore, () => restore(null));
    return () => {
      active = false;
    };
  }, [uid]);

  function selectCircle(circleId: string) {
    if (!uid) return;
    setChoice({ uid, circleId });
    AsyncStorage.setItem(storageKey(uid), circleId).catch(() => {});
  }

  const restored = choice != null && choice.uid === uid;
  // Falls back to the first circle if the chosen one was deleted or left.
  const current =
    circles.data.find((c) => restored && c.id === choice.circleId) ?? circles.data[0] ?? null;

  return (
    <CircleContext.Provider
      value={{
        circles: circles.data,
        current,
        loading: circles.loading || !restored,
        error: circles.error,
        selectCircle,
      }}
    >
      {children}
    </CircleContext.Provider>
  );
}

export function useCircles() {
  const value = useContext(CircleContext);
  if (!value) throw new Error('useCircles() used outside CircleProvider');
  return value;
}

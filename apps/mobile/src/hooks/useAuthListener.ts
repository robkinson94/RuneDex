import { useEffect } from 'react';
import { subscribeToAuth } from '@/services/authService';
import { useAuthStore } from '@/store/authStore';

/** Mount once at the root to keep the auth store in sync with Firebase Auth. */
export function useAuthListener(): void {
  const setUser = useAuthStore((state) => state.setUser);
  useEffect(() => subscribeToAuth(setUser), [setUser]);
}

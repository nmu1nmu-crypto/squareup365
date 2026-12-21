import AsyncStorage from '@react-native-async-storage/async-storage';
import type { StateStorage } from 'zustand/middleware';

const memory = new Map<string, string>();

/** AsyncStorage, falling back to memory where storage is blocked (some embedded web views). */
export const storage: StateStorage = {
  async getItem(k) {
    try {
      return (await AsyncStorage.getItem(k)) ?? memory.get(k) ?? null;
    } catch {
      return memory.get(k) ?? null;
    }
  },
  async setItem(k, v) {
    memory.set(k, v);
    try {
      await AsyncStorage.setItem(k, v);
    } catch {
      // Kept in memory for this session.
    }
  },
  async removeItem(k) {
    memory.delete(k);
    try {
      await AsyncStorage.removeItem(k);
    } catch {
      // Nothing stored.
    }
  },
};

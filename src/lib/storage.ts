import type { AuthSession, GymDatabaseState } from '../types/gym';
import { createSeedDatabase } from './seedData';

const DB_STORAGE_KEY = 'elevate_gym_db_v1';
const SESSION_STORAGE_KEY = 'elevate_gym_session_v1';

const LEGACY_KEYS = [
  'ironpulse_gym_db_v1',
  'ironpulse_gym_session_v1',
  'ironpulse_gym_db_v2',
  'ironpulse_gym_session_v2',
  'ironpulse_gym_db_v3',
  'ironpulse_gym_session_v3',
];

export async function loadDatabase(): Promise<GymDatabaseState> {
  try {
    for (const key of LEGACY_KEYS) {
      localStorage.removeItem(key);
    }
    const raw = localStorage.getItem(DB_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as GymDatabaseState;
      if (parsed && Array.isArray(parsed.students) && Array.isArray(parsed.plans) && Array.isArray(parsed.users)) {
        return parsed;
      }
    }
  } catch {
    // Fall back to fresh clean database if storage is corrupted
  }
  const cleanDb = await createSeedDatabase();
  saveDatabase(cleanDb);
  return cleanDb;
}

export function saveDatabase(db: GymDatabaseState): void {
  try {
    localStorage.setItem(DB_STORAGE_KEY, JSON.stringify(db));
  } catch (err) {
    console.error('Failed to persist gym database:', err);
  }
}

export function loadSession(): AuthSession | null {
  try {
    const raw = localStorage.getItem(SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as AuthSession;
    if (parsed && parsed.userId && parsed.role) return parsed;
    return null;
  } catch {
    return null;
  }
}

export function saveSession(session: AuthSession | null): void {
  try {
    if (session) {
      localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
    } else {
      localStorage.removeItem(SESSION_STORAGE_KEY);
    }
  } catch {
    // Ignore storage quota issues for session
  }
}

export function triggerCsvDownload(filename: string, csvContent: string): void {
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

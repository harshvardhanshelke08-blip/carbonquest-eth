/**
 * CarbonQuest Local Activity Storage Service
 * Milestone 5 - Offline Cache, Photo Mapping, and Safe Activity Migration
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import { DashboardActivity } from '@/types/dashboard';

const ACTIVITIES_STORAGE_KEY = '@carbonquest_activities_v1';
const LOCAL_PHOTOS_STORAGE_KEY = '@carbonquest_local_photos_v1';

/**
 * Loads activities from AsyncStorage cache.
 * Falls back to default demonstration activities if storage is empty.
 */
export async function getStoredActivities(): Promise<DashboardActivity[]> {
  try {
    const rawData = await AsyncStorage.getItem(ACTIVITIES_STORAGE_KEY);
    if (!rawData) {
      return [];
    }
    const parsed: DashboardActivity[] = JSON.parse(rawData);
    return Array.isArray(parsed) ? parsed : [];
  } catch (error) {
    console.error('[ActivityStorage] Failed to read activities from AsyncStorage:', error);
    return [];
  }
}

/**
 * Overwrites the stored activities cache (e.g. after fresh backend fetch)
 */
export async function saveActivitiesListToStorage(
  activities: DashboardActivity[]
): Promise<void> {
  try {
    await AsyncStorage.setItem(ACTIVITIES_STORAGE_KEY, JSON.stringify(activities));
  } catch (error) {
    console.error('[ActivityStorage] Failed to save activities list:', error);
  }
}

/**
 * Saves a single activity to AsyncStorage cache.
 */
export async function saveActivityToStorage(
  newActivity: DashboardActivity
): Promise<DashboardActivity[]> {
  try {
    const existing = await getStoredActivities();
    const updated = [newActivity, ...existing.filter((item) => item.id !== newActivity.id)];
    await AsyncStorage.setItem(ACTIVITIES_STORAGE_KEY, JSON.stringify(updated));
    return updated;
  } catch (error) {
    console.error('[ActivityStorage] Failed to persist activity to AsyncStorage:', error);
    throw error;
  }
}

/**
 * Stores a local photo URI on device for a given activity ID.
 * Keeps device-specific file paths locally without corrupting PostgreSQL URLs.
 */
export async function saveLocalPhotoMapping(
  activityId: string,
  localPhotoUri: string
): Promise<void> {
  try {
    const raw = await AsyncStorage.getItem(LOCAL_PHOTOS_STORAGE_KEY);
    const map: Record<string, string> = raw ? JSON.parse(raw) : {};
    map[activityId] = localPhotoUri;
    await AsyncStorage.setItem(LOCAL_PHOTOS_STORAGE_KEY, JSON.stringify(map));
  } catch (error) {
    console.error('[ActivityStorage] Failed to store local photo mapping:', error);
  }
}

/**
 * Retrieves the local photo URI map for all activities on this device.
 */
export async function getLocalPhotoMap(): Promise<Record<string, string>> {
  try {
    const raw = await AsyncStorage.getItem(LOCAL_PHOTOS_STORAGE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

/**
 * Identifies un-migrated local activities (from Milestone 3 before backend was connected).
 * These have IDs prefixed with 'act-local-' or flagged as isLocalOnly.
 */
export async function getUnsyncedLocalActivities(): Promise<DashboardActivity[]> {
  try {
    const activities = await getStoredActivities();
    return activities.filter(
      (act) => act.id.startsWith('act-local-') || act.isLocalOnly === true
    );
  } catch {
    return [];
  }
}

/**
 * Replaces a local-only activity in storage with its newly assigned backend record.
 * Preserves the local photo mapping for the new backend ID.
 */
export async function markActivityMigrated(
  oldLocalId: string,
  newBackendActivity: DashboardActivity,
  localPhotoUri?: string
): Promise<void> {
  try {
    if (localPhotoUri) {
      await saveLocalPhotoMapping(newBackendActivity.id, localPhotoUri);
    }
    const existing = await getStoredActivities();
    const updated = existing
      .filter((item) => item.id !== oldLocalId)
      .concat(newBackendActivity);
    await saveActivitiesListToStorage(updated);
  } catch (error) {
    console.error('[ActivityStorage] Error migrating local activity:', error);
  }
}

/**
 * Clears stored activities (useful for testing or cache reset).
 */
export async function clearStoredActivities(): Promise<void> {
  try {
    await AsyncStorage.removeItem(ACTIVITIES_STORAGE_KEY);
    await AsyncStorage.removeItem(LOCAL_PHOTOS_STORAGE_KEY);
  } catch (error) {
    console.error('[ActivityStorage] Failed to clear activities from AsyncStorage:', error);
  }
}

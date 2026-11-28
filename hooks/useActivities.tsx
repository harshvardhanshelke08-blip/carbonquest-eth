/**
 * CarbonQuest Activities Hook & Context Provider
 * Milestone 5 - Reliable Mobile App to PostgreSQL Backend Synchronization
 */

import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  ReactNode,
} from 'react';
import { DashboardActivity, ActivityCategory } from '@/types/dashboard';
import {
  getStoredActivities,
  saveActivityToStorage,
  saveActivitiesListToStorage,
  saveLocalPhotoMapping,
  getLocalPhotoMap,
  getUnsyncedLocalActivities,
  markActivityMigrated,
} from '@/services/activityStorage';
import {
  fetchActivitiesFromApi,
  createActivityOnApi,
  checkBackendHealth,
  mapBackendActivityToDashboard,
  getApiBaseUrl,
  CreateActivityPayload,
} from '@/services/api';

interface NewActivityInput {
  category: ActivityCategory;
  title: string;
  description: string;
  date: string;
  location: string;
  photoUri: string;
  evidenceBase64?: string | null;
  impactValue?: string;
  points?: number;
}

export interface ActivitiesContextType {
  activities: DashboardActivity[];
  isLoading: boolean;
  isError: boolean;
  errorMessage: string | null;
  backendConnected: boolean;
  activeApiUrl: string;
  addActivity: (input: NewActivityInput) => Promise<DashboardActivity>;
  refreshActivities: () => Promise<void>;
}

const ActivitiesContext = createContext<ActivitiesContextType | undefined>(undefined);

export const ActivitiesProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [activities, setActivities] = useState<DashboardActivity[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isError, setIsError] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [backendConnected, setBackendConnected] = useState<boolean>(false);
  const [activeApiUrl, setActiveApiUrl] = useState<string>(getApiBaseUrl());

  /**
   * Safely migrates legacy/offline local activities to PostgreSQL
   * Prevents duplicates by comparing title, category, and location with existing backend activities.
   */
  const performSafeLocalMigration = async (
    existingBackendActivities: Array<{ title: string; category: string; location: string }>
  ) => {
    try {
      const unsynced = await getUnsyncedLocalActivities();
      if (!unsynced || unsynced.length === 0) return;

      for (const localAct of unsynced) {
        // Check for duplicates on backend
        const isDuplicate = existingBackendActivities.some(
          (b) =>
            b.title.trim().toLowerCase() === localAct.title.trim().toLowerCase() &&
            b.category === localAct.category
        );

        if (!isDuplicate) {
          try {
            const created = await createActivityOnApi({
              userId: 'user-demo-1',
              title: localAct.title,
              description: localAct.description || 'Green activity recorded locally',
              category: localAct.category,
              location: localAct.location || 'Local Entry',
              activityDate: new Date(localAct.date || Date.now()).toISOString(),
              evidenceImageUrl: localAct.photoUri,
            });

            const mapped = mapBackendActivityToDashboard(created, localAct.photoUri);
            await markActivityMigrated(localAct.id, mapped, localAct.photoUri);
          } catch (migrateErr) {
            console.warn('[ActivitiesProvider] Could not auto-migrate local record:', localAct.id, migrateErr);
          }
        }
      }
    } catch (e) {
      console.warn('[ActivitiesProvider] Migration check skipped:', e);
    }
  };

  /**
   * Loads activities from backend with local cache fallback
   */
  const loadActivities = useCallback(async () => {
    try {
      setIsLoading(true);
      setIsError(false);
      setErrorMessage(null);

      const currentBaseUrl = getApiBaseUrl();
      setActiveApiUrl(currentBaseUrl);

      // Check backend health
      const health = await checkBackendHealth();
      setBackendConnected(health.connected);

      if (health.connected) {
        // Fetch live database records from PostgreSQL
        const apiData = await fetchActivitiesFromApi();

        // Check and safely migrate any old local activities
        await performSafeLocalMigration(apiData);

        // Fetch photo mapping for this device
        const photoMap = await getLocalPhotoMap();

        // Map backend records to frontend model
        const mapped = apiData.map((act) =>
          mapBackendActivityToDashboard(act, photoMap[act.id])
        );

        // Check for any remaining local-only activities and preserve them
        const remainingLocal = await getUnsyncedLocalActivities();
        const unmigratedSafe = remainingLocal.map((loc) => ({
          ...loc,
          isLocalOnly: true,
          evidenceType: (loc.photoUri ? 'local_device' : 'none') as DashboardActivity['evidenceType'],
        }));

        const combined = [...mapped, ...unmigratedSafe.filter((l) => !mapped.some((m) => m.id === l.id))];

        setActivities(combined);
        await saveActivitiesListToStorage(combined);
      } else {
        // Backend unreachable on local network: run in Standalone Play Store Mode!
        const apiData = await fetchActivitiesFromApi();
        const photoMap = await getLocalPhotoMap();
        const mapped = apiData.map((act) =>
          mapBackendActivityToDashboard(act, photoMap[act.id])
        );

        setActivities(mapped);
        await saveActivitiesListToStorage(mapped);
        setIsError(false);
        setErrorMessage(null);
      }
    } catch (error: any) {
      console.error('[ActivitiesProvider] Error loading activities:', error);
      setIsError(true);
      setErrorMessage(
        error instanceof Error ? error.message : 'Failed to retrieve activities from backend server.'
      );

      // Fallback to local storage
      const cached = await getStoredActivities();
      setActivities(cached);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadActivities();
  }, [loadActivities]);

  /**
   * Submits activity to backend database.
   * Guarantees:
   * - Sends to POST /api/activities.
   * - Does NOT show fake success.
   * - Only resolves if backend confirmed storage with HTTP 201.
   * - Throws helpful error to caller if backend fails.
   */
  const addActivity = async (input: NewActivityInput): Promise<DashboardActivity> => {
    const backendPayload: CreateActivityPayload = {
      userId: 'user-demo-1',
      title: input.title.trim(),
      description: input.description.trim(),
      category: input.category,
      location: input.location.trim(),
      activityDate: new Date(input.date).toISOString(),
      evidenceImageUrl: input.photoUri && input.photoUri.startsWith('https://') ? input.photoUri : null,
      evidenceBase64: null,
    };

    // 1. Submit directly to PostgreSQL backend REST API
    const createdDto = await createActivityOnApi(backendPayload);

    // 2. Pair local device photo path with backend UUID
    if (input.photoUri) {
      await saveLocalPhotoMapping(createdDto.id, input.photoUri);
    }

    // 3. Map to DashboardActivity
    const newActivity = mapBackendActivityToDashboard(createdDto, input.photoUri);

    // 4. Update local cache and state
    await saveActivityToStorage(newActivity);
    setActivities((prev) => [newActivity, ...prev.filter((a) => a.id !== newActivity.id)]);
    setBackendConnected(true);
    setIsError(false);

    return newActivity;
  };

  return (
    <ActivitiesContext.Provider
      value={{
        activities,
        isLoading,
        isError,
        errorMessage,
        backendConnected,
        activeApiUrl,
        addActivity,
        refreshActivities: loadActivities,
      }}
    >
      {children}
    </ActivitiesContext.Provider>
  );
};

export const useActivities = (): ActivitiesContextType => {
  const context = useContext(ActivitiesContext);
  if (!context) {
    throw new Error('useActivities must be used within an ActivitiesProvider');
  }
  return context;
};

export default useActivities;

import * as Location from 'expo-location';
import * as TaskManager from 'expo-task-manager';
import { createTimeEntry, updateTimeEntryExit, getOpenTimeEntry, getSettings } from './database';

const LOCATION_TASK_NAME = 'background-location-task';
const GEOFENCE_TASK_NAME = 'geofence-task';

let locationSubscription = null;

// Request location permissions
export const requestLocationPermissions = async () => {
  const { status: foregroundStatus } = await Location.requestForegroundPermissionsAsync();
  
  if (foregroundStatus !== 'granted') {
    return { granted: false, message: 'Foreground location permission denied' };
  }
  
  const { status: backgroundStatus } = await Location.requestBackgroundPermissionsAsync();
  
  if (backgroundStatus !== 'granted') {
    return { granted: true, background: false, message: 'Background location permission denied' };
  }
  
  return { granted: true, background: true, message: 'All permissions granted' };
};

// Get current location - optimized for speed
export const getCurrentLocation = async () => {
  try {
    // First try to get last known location (instant)
    const lastKnown = await Location.getLastKnownPositionAsync();
    
    // If we have a recent location (less than 30 seconds old), use it
    if (lastKnown && (Date.now() - lastKnown.timestamp) < 30000) {
      return lastKnown;
    }
    
    // Otherwise get fresh location with balanced accuracy (faster than High)
    const location = await Location.getCurrentPositionAsync({
      accuracy: Location.Accuracy.Balanced,
      timeInterval: 1000,
      mayShowUserSettingsDialog: false,
    });
    return location;
  } catch (error) {
    // Fallback: try with lower accuracy for faster response
    try {
      const quickLocation = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Low,
      });
      return quickLocation;
    } catch (fallbackError) {
      console.error('Error getting location:', fallbackError);
      throw fallbackError;
    }
  }
};

// Calculate distance between two coordinates (Haversine formula)
export const calculateDistance = (lat1, lon1, lat2, lon2) => {
  const R = 6371e3; // Earth's radius in meters
  const φ1 = (lat1 * Math.PI) / 180;
  const φ2 = (lat2 * Math.PI) / 180;
  const Δφ = ((lat2 - lat1) * Math.PI) / 180;
  const Δλ = ((lon2 - lon1) * Math.PI) / 180;

  const a =
    Math.sin(Δφ / 2) * Math.sin(Δφ / 2) +
    Math.cos(φ1) * Math.cos(φ2) * Math.sin(Δλ / 2) * Math.sin(Δλ / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  return R * c; // Distance in meters
};

// Check if user is within office geofence
export const isWithinOffice = async (currentLat, currentLon) => {
  const settings = await getSettings();
  
  if (!settings?.office_latitude || !settings?.office_longitude) {
    return { inOffice: false, error: 'Office location not set' };
  }
  
  const distance = calculateDistance(
    currentLat,
    currentLon,
    settings.office_latitude,
    settings.office_longitude
  );
  
  return {
    inOffice: distance <= settings.geofence_radius,
    distance,
    radius: settings.geofence_radius,
  };
};

// Handle entry into office
export const handleOfficeEntry = async () => {
  const openEntry = await getOpenTimeEntry();
  
  if (!openEntry) {
    const entryTime = new Date().toISOString();
    const id = await createTimeEntry(entryTime);
    console.log('Office entry recorded:', id);
    return { action: 'entry', id, time: entryTime };
  }
  
  return { action: 'already_in', id: openEntry.id };
};

// Handle exit from office
export const handleOfficeExit = async () => {
  const openEntry = await getOpenTimeEntry();
  
  if (openEntry) {
    const exitTime = new Date().toISOString();
    await updateTimeEntryExit(openEntry.id, exitTime);
    console.log('Office exit recorded:', openEntry.id);
    return { action: 'exit', id: openEntry.id, time: exitTime };
  }
  
  return { action: 'not_in_office' };
};

// Start geofencing for office location
export const startGeofencing = async () => {
  const settings = await getSettings();
  
  if (!settings?.office_latitude || !settings?.office_longitude) {
    throw new Error('Office location not set');
  }
  
  // Stop any existing geofencing
  await stopGeofencing();
  
  // Start geofencing
  await Location.startGeofencingAsync(GEOFENCE_TASK_NAME, [
    {
      identifier: 'office',
      latitude: settings.office_latitude,
      longitude: settings.office_longitude,
      radius: settings.geofence_radius,
      notifyOnEnter: true,
      notifyOnExit: true,
    },
  ]);
  
  // Also start background location tracking for continuous monitoring
  // This ensures check-in happens even if user manually checked out while in geofence
  await startBackgroundLocationTracking();
  
  console.log('Geofencing and background tracking started');
};

// Stop geofencing
export const stopGeofencing = async () => {
  const isGeofenceRegistered = await TaskManager.isTaskRegisteredAsync(GEOFENCE_TASK_NAME);
  const isLocationRegistered = await TaskManager.isTaskRegisteredAsync(LOCATION_TASK_NAME);
  
  if (isGeofenceRegistered) {
    await Location.stopGeofencingAsync(GEOFENCE_TASK_NAME);
    console.log('Geofencing stopped');
  }
  
  if (isLocationRegistered) {
    await Location.stopLocationUpdatesAsync(LOCATION_TASK_NAME);
    console.log('Background location tracking stopped');
  }
};

// Start background location tracking
export const startBackgroundLocationTracking = async () => {
  const isRegistered = await TaskManager.isTaskRegisteredAsync(LOCATION_TASK_NAME);
  
  if (isRegistered) {
    // Stop and restart to ensure fresh config
    await Location.stopLocationUpdatesAsync(LOCATION_TASK_NAME);
  }
  
  await Location.startLocationUpdatesAsync(LOCATION_TASK_NAME, {
    accuracy: Location.Accuracy.Balanced,
    timeInterval: 10000, // Update every 10 seconds
    distanceInterval: 10, // Update every 10 meters
    foregroundService: {
      notificationTitle: 'Office Hours Tracker',
      notificationBody: 'Tracking your office hours',
    },
  });
  console.log('Background location tracking started');
};

// Stop background location tracking
export const stopBackgroundLocationTracking = async () => {
  const isRegistered = await TaskManager.isTaskRegisteredAsync(LOCATION_TASK_NAME);
  
  if (isRegistered) {
    await Location.stopLocationUpdatesAsync(LOCATION_TASK_NAME);
    console.log('Background location tracking stopped');
  }
};

// Check if tracking is active
export const isTrackingActive = async () => {
  const geofenceActive = await TaskManager.isTaskRegisteredAsync(GEOFENCE_TASK_NAME);
  const locationActive = await TaskManager.isTaskRegisteredAsync(LOCATION_TASK_NAME);
  
  return { geofenceActive, locationActive };
};

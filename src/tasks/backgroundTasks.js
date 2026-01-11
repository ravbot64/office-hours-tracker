import * as TaskManager from 'expo-task-manager';
import * as Location from 'expo-location';
import { initDatabase, getSettings, createTimeEntry, updateTimeEntryExit, getOpenTimeEntry, setExitDetectedAt, clearExitDetectedAt } from '../services/database';
import { calculateDistance } from '../services/location';

const GEOFENCE_TASK_NAME = 'geofence-task';
const LOCATION_TASK_NAME = 'background-location-task';

// Define geofence task
TaskManager.defineTask(GEOFENCE_TASK_NAME, async ({ data: { eventType, region }, error }) => {
  if (error) {
    console.error('Geofence task error:', error);
    return;
  }

  try {
    await initDatabase();
    const settings = await getSettings();
    const graceMinutes = settings?.checkout_grace_minutes || 5;
    
    if (eventType === Location.GeofencingEventType.Enter) {
      console.log('Entered office geofence');
      // Clear any pending exit timer
      await clearExitDetectedAt();
      
      const openEntry = await getOpenTimeEntry();
      if (!openEntry) {
        const entryTime = new Date().toISOString();
        await createTimeEntry(entryTime);
        console.log('Office entry recorded');
      }
    } else if (eventType === Location.GeofencingEventType.Exit) {
      console.log('Exited office geofence - starting grace period');
      const settings = await getSettings();
      
      // If no exit detected yet, record the time
      if (!settings?.exit_detected_at) {
        await setExitDetectedAt(new Date().toISOString());
        console.log(`Grace period started: ${graceMinutes} minutes`);
      }
    }
  } catch (err) {
    console.error('Error in geofence task:', err);
  }
});

// Define background location task
TaskManager.defineTask(LOCATION_TASK_NAME, async ({ data, error }) => {
  if (error) {
    console.error('Background location task error:', error);
    return;
  }

  if (data) {
    const { locations } = data;
    const location = locations[0];
    
    if (location) {
      try {
        await initDatabase();
        const settings = await getSettings();
        
        if (settings?.office_latitude && settings?.office_longitude) {
          const distance = calculateDistance(
            location.coords.latitude,
            location.coords.longitude,
            settings.office_latitude,
            settings.office_longitude
          );
          
          const isInOffice = distance <= settings.geofence_radius;
          const openEntry = await getOpenTimeEntry();
          const graceMinutes = settings?.checkout_grace_minutes || 5;
          
          if (isInOffice) {
            // User is in office
            await clearExitDetectedAt(); // Clear any pending exit
            
            if (!openEntry) {
              const entryTime = new Date().toISOString();
              await createTimeEntry(entryTime);
              console.log('Background: Office entry recorded');
            }
          } else {
            // User is outside office
            if (openEntry) {
              if (!settings.exit_detected_at) {
                // First time detecting exit, start grace period
                await setExitDetectedAt(new Date().toISOString());
                console.log(`Background: Grace period started (${graceMinutes} min)`);
              } else {
                // Check if grace period has elapsed
                const exitTime = new Date(settings.exit_detected_at);
                const now = new Date();
                const minutesOutside = (now - exitTime) / (1000 * 60);
                
                if (minutesOutside >= graceMinutes) {
                  // Grace period elapsed, check out
                  await updateTimeEntryExit(openEntry.id, settings.exit_detected_at);
                  await clearExitDetectedAt();
                  console.log(`Background: Checked out after ${graceMinutes} min grace period`);
                } else {
                  console.log(`Background: ${Math.round(graceMinutes - minutesOutside)} min remaining in grace period`);
                }
              }
            }
          }
        }
      } catch (err) {
        console.error('Error in background location task:', err);
      }
    }
  }
});

export { GEOFENCE_TASK_NAME, LOCATION_TASK_NAME };

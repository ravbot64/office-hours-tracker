import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Alert,
  TextInput,
  Switch,
  ScrollView,
} from 'react-native';
import {
  getSettings,
  updateOfficeLocation,
} from '../services/database';
import {
  requestLocationPermissions,
  getCurrentLocation,
  startGeofencing,
  stopGeofencing,
  startBackgroundLocationTracking,
  stopBackgroundLocationTracking,
  isTrackingActive,
} from '../services/location';

const SettingsScreen = () => {
  const [latitude, setLatitude] = useState('');
  const [longitude, setLongitude] = useState('');
  const [radius, setRadius] = useState('100');
  const [isGeofenceEnabled, setIsGeofenceEnabled] = useState(false);
  const [isBackgroundEnabled, setIsBackgroundEnabled] = useState(false);
  const [permissionStatus, setPermissionStatus] = useState(null);

  useEffect(() => {
    loadSettings();
    checkTrackingStatus();
  }, []);

  const loadSettings = async () => {
    const settings = await getSettings();
    if (settings) {
      if (settings.office_latitude) {
        setLatitude(settings.office_latitude.toString());
      }
      if (settings.office_longitude) {
        setLongitude(settings.office_longitude.toString());
      }
      if (settings.geofence_radius) {
        setRadius(settings.geofence_radius.toString());
      }
    }
  };

  const checkTrackingStatus = async () => {
    const status = await isTrackingActive();
    setIsGeofenceEnabled(status.geofenceActive);
    setIsBackgroundEnabled(status.locationActive);
  };

  const handleRequestPermissions = async () => {
    const result = await requestLocationPermissions();
    setPermissionStatus(result);
    Alert.alert('Permissions', result.message);
  };

  const handleUseCurrentLocation = async () => {
    try {
      const permissions = await requestLocationPermissions();
      if (!permissions.granted) {
        Alert.alert('Permission Required', 'Location permission is required to get your current location.');
        return;
      }

      const location = await getCurrentLocation();
      setLatitude(location.coords.latitude.toString());
      setLongitude(location.coords.longitude.toString());
      
      Alert.alert('Location Set', 'Your current location has been set as the office location.');
    } catch (error) {
      Alert.alert('Error', 'Failed to get current location. Make sure location services are enabled.');
    }
  };

  const handleSaveLocation = async () => {
    const lat = parseFloat(latitude);
    const lon = parseFloat(longitude);
    const rad = parseFloat(radius);

    if (isNaN(lat) || isNaN(lon)) {
      Alert.alert('Invalid Input', 'Please enter valid latitude and longitude values.');
      return;
    }

    if (lat < -90 || lat > 90) {
      Alert.alert('Invalid Latitude', 'Latitude must be between -90 and 90.');
      return;
    }

    if (lon < -180 || lon > 180) {
      Alert.alert('Invalid Longitude', 'Longitude must be between -180 and 180.');
      return;
    }

    await updateOfficeLocation(lat, lon, rad || 100);
    Alert.alert('Saved', 'Office location has been saved.');

    // Restart geofencing if it was enabled
    if (isGeofenceEnabled) {
      await startGeofencing();
    }
  };

  const handleToggleGeofence = async (value) => {
    try {
      if (value) {
        const permissions = await requestLocationPermissions();
        if (!permissions.granted || !permissions.background) {
          Alert.alert('Permission Required', 'Background location permission is required for geofencing.');
          return;
        }

        const settings = await getSettings();
        if (!settings?.office_latitude || !settings?.office_longitude) {
          Alert.alert('Office Location Required', 'Please set your office location first.');
          return;
        }

        await startGeofencing();
        Alert.alert('Geofencing Enabled', 'You will be automatically tracked when entering or leaving the office.');
      } else {
        await stopGeofencing();
        Alert.alert('Geofencing Disabled', 'Automatic tracking has been disabled.');
      }
      setIsGeofenceEnabled(value);
    } catch (error) {
      Alert.alert('Error', error.message || 'Failed to toggle geofencing.');
    }
  };

  const handleToggleBackground = async (value) => {
    try {
      if (value) {
        const permissions = await requestLocationPermissions();
        if (!permissions.granted || !permissions.background) {
          Alert.alert('Permission Required', 'Background location permission is required.');
          return;
        }

        await startBackgroundLocationTracking();
        Alert.alert('Background Tracking Enabled', 'Your location will be tracked in the background.');
      } else {
        await stopBackgroundLocationTracking();
        Alert.alert('Background Tracking Disabled', 'Background tracking has been disabled.');
      }
      setIsBackgroundEnabled(value);
    } catch (error) {
      Alert.alert('Error', 'Failed to toggle background tracking.');
    }
  };

  return (
    <ScrollView style={styles.container}>
      <Text style={styles.header}>Settings</Text>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Permissions</Text>
        <TouchableOpacity style={styles.button} onPress={handleRequestPermissions}>
          <Text style={styles.buttonText}>Request Location Permissions</Text>
        </TouchableOpacity>
        {permissionStatus && (
          <Text style={styles.statusText}>
            Foreground: {permissionStatus.granted ? '✓' : '✗'} | 
            Background: {permissionStatus.background ? '✓' : '✗'}
          </Text>
        )}
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Office Location</Text>
        
        <TouchableOpacity style={styles.locationButton} onPress={handleUseCurrentLocation}>
          <Text style={styles.locationButtonText}>📍 Use Current Location</Text>
        </TouchableOpacity>

        <Text style={styles.label}>Latitude</Text>
        <TextInput
          style={styles.input}
          value={latitude}
          onChangeText={setLatitude}
          placeholder="e.g., 37.7749"
          keyboardType="numeric"
        />

        <Text style={styles.label}>Longitude</Text>
        <TextInput
          style={styles.input}
          value={longitude}
          onChangeText={setLongitude}
          placeholder="e.g., -122.4194"
          keyboardType="numeric"
        />

        <Text style={styles.label}>Geofence Radius (meters)</Text>
        <TextInput
          style={styles.input}
          value={radius}
          onChangeText={setRadius}
          placeholder="100"
          keyboardType="numeric"
        />

        <TouchableOpacity style={styles.saveButton} onPress={handleSaveLocation}>
          <Text style={styles.saveButtonText}>Save Location</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Tracking Options</Text>
        
        <View style={styles.switchRow}>
          <View style={styles.switchInfo}>
            <Text style={styles.switchLabel}>Geofencing</Text>
            <Text style={styles.switchDescription}>
              Automatically track when you enter/exit office
            </Text>
          </View>
          <Switch
            value={isGeofenceEnabled}
            onValueChange={handleToggleGeofence}
            trackColor={{ false: '#ddd', true: '#34C759' }}
          />
        </View>

        <View style={styles.switchRow}>
          <View style={styles.switchInfo}>
            <Text style={styles.switchLabel}>Background Location</Text>
            <Text style={styles.switchDescription}>
              Track location even when app is closed
            </Text>
          </View>
          <Switch
            value={isBackgroundEnabled}
            onValueChange={handleToggleBackground}
            trackColor={{ false: '#ddd', true: '#34C759' }}
          />
        </View>
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
    padding: 16,
  },
  header: {
    fontSize: 32,
    fontWeight: '700',
    color: '#333',
    marginBottom: 16,
    marginTop: 40,
  },
  section: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#333',
    marginBottom: 12,
  },
  label: {
    fontSize: 14,
    color: '#666',
    marginBottom: 4,
    marginTop: 12,
  },
  input: {
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
    backgroundColor: '#fafafa',
  },
  button: {
    backgroundColor: '#007AFF',
    padding: 14,
    borderRadius: 8,
    alignItems: 'center',
  },
  buttonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  statusText: {
    marginTop: 8,
    textAlign: 'center',
    color: '#666',
  },
  locationButton: {
    backgroundColor: '#f0f0f0',
    padding: 14,
    borderRadius: 8,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#007AFF',
    borderStyle: 'dashed',
  },
  locationButtonText: {
    color: '#007AFF',
    fontSize: 16,
    fontWeight: '600',
  },
  saveButton: {
    backgroundColor: '#34C759',
    padding: 14,
    borderRadius: 8,
    alignItems: 'center',
    marginTop: 16,
  },
  saveButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '700',
  },
  switchRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  switchInfo: {
    flex: 1,
    marginRight: 16,
  },
  switchLabel: {
    fontSize: 16,
    fontWeight: '400',
    color: '#333',
  },
  switchDescription: {
    fontSize: 12,
    color: '#888',
    marginTop: 2,
  },
});

export default SettingsScreen;

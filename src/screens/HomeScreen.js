import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  Alert,
} from 'react-native';
import {
  getTodayEntries,
  getDailyHours,
  getWeeklyHours,
  getMonthlyHours,
  deleteTimeEntry,
  getOpenTimeEntry,
  getSettings,
} from '../services/database';
import {
  getCurrentLocation,
  isWithinOffice,
  handleOfficeEntry,
  handleOfficeExit,
  isTrackingActive,
} from '../services/location';
import HoursSummaryCard from '../components/HoursSummaryCard';
import TimeEntryItem from '../components/TimeEntryItem';
import StatusIndicator from '../components/StatusIndicator';

const HomeScreen = ({ navigation }) => {
  const [entries, setEntries] = useState([]);
  const [dailyMinutes, setDailyMinutes] = useState(0);
  const [weeklyMinutes, setWeeklyMinutes] = useState(0);
  const [monthlyMinutes, setMonthlyMinutes] = useState(0);
  const [isInOffice, setIsInOffice] = useState(false);
  const [distance, setDistance] = useState(null);
  const [isTracking, setIsTracking] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [hasOfficeLocation, setHasOfficeLocation] = useState(false);

  const loadData = useCallback(async () => {
    try {
      const todayEntries = await getTodayEntries();
      setEntries(todayEntries);

      const daily = await getDailyHours(new Date().toISOString().split('T')[0]);
      const weekly = await getWeeklyHours();
      const monthly = await getMonthlyHours();

      setDailyMinutes(daily);
      setWeeklyMinutes(weekly);
      setMonthlyMinutes(monthly);

      const settings = await getSettings();
      setHasOfficeLocation(!!settings?.office_latitude);

      const trackingStatus = await isTrackingActive();
      setIsTracking(trackingStatus.geofenceActive || trackingStatus.locationActive);

      // Check current location status
      if (settings?.office_latitude) {
        try {
          const location = await getCurrentLocation();
          const status = await isWithinOffice(
            location.coords.latitude,
            location.coords.longitude
          );
          setIsInOffice(status.inOffice);
          setDistance(status.distance);
        } catch (err) {
          console.log('Could not get current location');
        }
      }
    } catch (error) {
      console.error('Error loading data:', error);
    }
  }, []);

  useEffect(() => {
    loadData();
    
    const unsubscribe = navigation?.addListener?.('focus', () => {
      loadData();
    });

    return () => unsubscribe?.();
  }, [loadData, navigation]);

  const onRefresh = async () => {
    setRefreshing(true);
    await loadData();
    setRefreshing(false);
  };

  const handleManualCheckIn = async () => {
    try {
      const result = await handleOfficeEntry();
      if (result.action === 'entry') {
        Alert.alert('Checked In', 'You have been checked in to the office.');
        await loadData();
      } else {
        Alert.alert('Already In', 'You are already checked in.');
      }
    } catch (error) {
      Alert.alert('Error', 'Failed to check in.');
    }
  };

  const handleManualCheckOut = async () => {
    try {
      const result = await handleOfficeExit();
      if (result.action === 'exit') {
        Alert.alert('Checked Out', 'You have been checked out of the office.');
        await loadData();
      } else {
        Alert.alert('Not In Office', 'You are not currently checked in.');
      }
    } catch (error) {
      Alert.alert('Error', 'Failed to check out.');
    }
  };

  const handleDeleteEntry = async (id) => {
    Alert.alert(
      'Delete Entry',
      'Are you sure you want to delete this entry?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            await deleteTimeEntry(id);
            await loadData();
          },
        },
      ]
    );
  };

  const openEntry = entries.find(e => !e.exit_time);

  return (
    <ScrollView
      style={styles.container}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
      }
    >
      <Text style={styles.header}>Office Hours</Text>

      <StatusIndicator
        isInOffice={isInOffice}
        isTracking={isTracking}
        distance={distance}
      />

      <View style={styles.summaryContainer}>
        <HoursSummaryCard title="Today" minutes={dailyMinutes} color="#007AFF" />
        <HoursSummaryCard title="This Week" minutes={weeklyMinutes} color="#34C759" />
        <HoursSummaryCard title="This Month" minutes={monthlyMinutes} color="#FF9500" />
      </View>

      {!hasOfficeLocation && (
        <TouchableOpacity
          style={styles.setupButton}
          onPress={() => navigation?.navigate?.('Settings')}
        >
          <Text style={styles.setupButtonText}>📍 Set Office Location</Text>
        </TouchableOpacity>
      )}

      <View style={styles.manualButtons}>
        <TouchableOpacity
          style={[styles.checkButton, styles.checkInButton, openEntry && styles.disabledButton]}
          onPress={handleManualCheckIn}
          disabled={!!openEntry}
        >
          <Text style={styles.checkButtonText}>Check In</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.checkButton, styles.checkOutButton, !openEntry && styles.disabledButton]}
          onPress={handleManualCheckOut}
          disabled={!openEntry}
        >
          <Text style={styles.checkButtonText}>Check Out</Text>
        </TouchableOpacity>
      </View>

      <Text style={styles.sectionTitle}>Today's Entries</Text>
      
      {entries.length === 0 ? (
        <Text style={styles.emptyText}>No entries for today</Text>
      ) : (
        entries.map((entry) => (
          <TimeEntryItem
            key={entry.id}
            entry={entry}
            onDelete={handleDeleteEntry}
          />
        ))
      )}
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
  summaryContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  setupButton: {
    backgroundColor: '#FF9500',
    padding: 16,
    borderRadius: 12,
    marginVertical: 8,
    alignItems: 'center',
  },
  setupButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '700',
  },
  manualButtons: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginVertical: 16,
  },
  checkButton: {
    flex: 1,
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
    marginHorizontal: 4,
  },
  checkInButton: {
    backgroundColor: '#34C759',
  },
  checkOutButton: {
    backgroundColor: '#FF3B30',
  },
  disabledButton: {
    opacity: 0.5,
  },
  checkButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '700',
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#333',
    marginTop: 16,
    marginBottom: 8,
  },
  emptyText: {
    textAlign: 'center',
    color: '#666',
    marginTop: 20,
    fontSize: 16,
  },
});

export default HomeScreen;

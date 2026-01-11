import React, { useEffect, useState, useCallback } from 'react';
import { StatusBar } from 'expo-status-bar';
import { Text, View, StyleSheet, ScrollView, TouchableOpacity, TextInput, Alert, RefreshControl, Platform } from 'react-native';
import { SafeAreaView, SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';

import { 
  initDatabase, 
  getSettings, 
  updateOfficeLocation,
  updateGraceMinutes,
  clearExitDetectedAt,
  getTodayEntries,
  getDailyHours,
  getWeeklyHours,
  getMonthlyHours,
  getOpenTimeEntry,
  createTimeEntry,
  updateTimeEntryExit,
  updateTimeEntryWorkMode,
  deleteTimeEntry,
  getEntriesByDateRange,
  getTotalHoursByDateRange,
} from './src/services/database';

import {
  requestLocationPermissions,
  getCurrentLocation,
  isWithinOffice,
  startGeofencing,
  stopGeofencing,
  isTrackingActive,
} from './src/services/location';

// Import background tasks to register them
import './src/tasks/backgroundTasks';

// Format duration helper
const formatDuration = (minutes) => {
  if (!minutes || minutes === 0) return '0h 0m';
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;
  return `${hours}h ${mins}m`;
};

const formatTime = (isoString) => {
  if (!isoString) return '--:--';
  const date = new Date(isoString);
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
};

const formatDate = (dateString) => {
  const date = new Date(dateString);
  return date.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' });
};

// Tab Bar Component with safe area handling
function TabBar({ currentTab, setCurrentTab }) {
  const insets = useSafeAreaInsets();
  
  return (
    <View style={[styles.tabBar, { paddingBottom: Math.max(insets.bottom, 10) }]}>
      <TouchableOpacity 
        style={[styles.tab, currentTab === 'home' && styles.activeTab]} 
        onPress={() => setCurrentTab('home')}
      >
        <Text style={styles.tabIcon}>🏠</Text>
        <Text style={[styles.tabLabel, currentTab === 'home' && styles.activeTabLabel]}>Home</Text>
      </TouchableOpacity>
      <TouchableOpacity 
        style={[styles.tab, currentTab === 'history' && styles.activeTab]} 
        onPress={() => setCurrentTab('history')}
      >
        <Text style={styles.tabIcon}>📊</Text>
        <Text style={[styles.tabLabel, currentTab === 'history' && styles.activeTabLabel]}>History</Text>
      </TouchableOpacity>
      <TouchableOpacity 
        style={[styles.tab, currentTab === 'settings' && styles.activeTab]} 
        onPress={() => setCurrentTab('settings')}
      >
        <Text style={styles.tabIcon}>⚙️</Text>
        <Text style={[styles.tabLabel, currentTab === 'settings' && styles.activeTabLabel]}>Settings</Text>
      </TouchableOpacity>
    </View>
  );
}

export default function App() {
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [currentTab, setCurrentTab] = useState('home');
  
  // Global location state - persists across tab switches
  const [locationState, setLocationState] = useState({
    isInOffice: false,
    distance: null,
    currentLocation: null,
    isChecking: true,
    isTracking: false,
  });
  
  // Trigger to refresh child components when data changes
  const [refreshTrigger, setRefreshTrigger] = useState(0);

  // Global location checker - also handles auto check-in/out when tracking is enabled
  const checkLocationStatus = useCallback(async (isInitial = false) => {
    try {
      if (isInitial) {
        setLocationState(prev => ({ ...prev, isChecking: true }));
      }
      
      const permissions = await requestLocationPermissions();
      if (!permissions.granted) {
        setLocationState(prev => ({ ...prev, isChecking: false }));
        return;
      }

      const location = await getCurrentLocation();
      const settings = await getSettings();
      const trackingStatus = await isTrackingActive();
      
      let inOffice = false;
      let dist = null;
      
      if (settings?.office_latitude && settings?.office_longitude) {
        const status = await isWithinOffice(
          location.coords.latitude,
          location.coords.longitude
        );
        inOffice = status.inOffice;
        dist = status.distance;
        
        // AUTO CHECK-IN/OUT when tracking is enabled (foreground polling)
        const isTrackingEnabled = trackingStatus.geofenceActive || trackingStatus.locationActive;
        if (isTrackingEnabled) {
          const openEntry = await getOpenTimeEntry();
          
          if (inOffice && !openEntry) {
            // In office but not checked in - auto check in (always as 'office' mode)
            console.log('Foreground: Auto check-in triggered');
            await createTimeEntry(new Date().toISOString(), 'office');
            // Trigger UI refresh
            setRefreshTrigger(prev => prev + 1);
          }
        }
      }

      setLocationState({
        isInOffice: inOffice,
        distance: dist,
        currentLocation: location.coords,
        isChecking: false,
        isTracking: trackingStatus.geofenceActive || trackingStatus.locationActive,
      });
    } catch (err) {
      console.log('Could not get location:', err.message);
      setLocationState(prev => ({ ...prev, isChecking: false }));
    }
  }, []);

  useEffect(() => {
    const initialize = async () => {
      try {
        await initDatabase();
        setIsLoading(false);
        // Check location immediately after init
        checkLocationStatus(true);
      } catch (err) {
        console.error('Failed to initialize database:', err);
        setError(err.message);
        setIsLoading(false);
      }
    };

    initialize();
  }, [checkLocationStatus]);

  // Global location polling - runs regardless of which tab is active
  useEffect(() => {
    if (isLoading) return;
    
    const interval = setInterval(() => {
      checkLocationStatus(false);
    }, 3000);

    return () => clearInterval(interval);
  }, [isLoading, checkLocationStatus]);

  if (isLoading) {
    return (
      <View style={styles.loadingContainer}>
        <Text style={styles.loadingText}>Loading...</Text>
      </View>
    );
  }

  if (error) {
    return (
      <View style={styles.errorContainer}>
        <Text style={styles.errorText}>Failed to initialize app</Text>
        <Text style={styles.errorDetail}>{error}</Text>
      </View>
    );
  }

  return (
    <SafeAreaProvider>
      <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
        <StatusBar style="auto" />
        
        {currentTab === 'home' && <HomeContent locationState={locationState} refreshTrigger={refreshTrigger} />}
        {currentTab === 'history' && <HistoryContent />}
        {currentTab === 'settings' && <SettingsContent onSettingsChanged={checkLocationStatus} />}
        
        <TabBar currentTab={currentTab} setCurrentTab={setCurrentTab} />
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

// HOME SCREEN
function HomeContent({ locationState, refreshTrigger }) {
  const [dailyMinutes, setDailyMinutes] = useState(0);
  const [weeklyMinutes, setWeeklyMinutes] = useState(0);
  const [monthlyMinutes, setMonthlyMinutes] = useState(0);
  const [liveMinutes, setLiveMinutes] = useState(0);
  const [entries, setEntries] = useState([]);
  const [hasOfficeLocation, setHasOfficeLocation] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [openEntry, setOpenEntry] = useState(null);
  const [selectedWorkMode, setSelectedWorkMode] = useState('office'); // 'office', 'home', 'other'

  // Use location state from props
  const { isInOffice, distance, currentLocation, isChecking: isCheckingLocation, isTracking } = locationState;

  const loadData = useCallback(async () => {
    try {
      // Load time data
      const today = new Date().toISOString().split('T')[0];
      const daily = await getDailyHours(today);
      const weekly = await getWeeklyHours();
      const monthly = await getMonthlyHours();
      const todayEntries = await getTodayEntries();
      const open = await getOpenTimeEntry();

      setDailyMinutes(daily);
      setWeeklyMinutes(weekly);
      setMonthlyMinutes(monthly);
      setEntries(todayEntries);
      setOpenEntry(open);

      // Calculate live minutes if checked in
      if (open) {
        const entryTime = new Date(open.entry_time);
        const now = new Date();
        const live = Math.floor((now - entryTime) / (1000 * 60));
        setLiveMinutes(live);
      } else {
        setLiveMinutes(0);
      }

      // Check settings
      const settings = await getSettings();
      setHasOfficeLocation(!!settings?.office_latitude);
    } catch (err) {
      console.error('Error loading data:', err);
    }
  }, []);

  // Update live time every second when checked in
  useEffect(() => {
    let liveInterval;
    if (openEntry) {
      liveInterval = setInterval(() => {
        const entryTime = new Date(openEntry.entry_time);
        const now = new Date();
        const live = Math.floor((now - entryTime) / (1000 * 60));
        setLiveMinutes(live);
      }, 1000);
    }
    return () => {
      if (liveInterval) clearInterval(liveInterval);
    };
  }, [openEntry]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Refresh when refreshTrigger changes (e.g., after auto check-in)
  useEffect(() => {
    if (refreshTrigger > 0) {
      loadData();
    }
  }, [refreshTrigger, loadData]);

  const onRefresh = async () => {
    setRefreshing(true);
    await loadData();
    setRefreshing(false);
  };

  const handleCheckIn = async (workMode = selectedWorkMode) => {
    try {
      if (openEntry) {
        Alert.alert('Already In', 'You are already checked in.');
        return;
      }
      const entryTime = new Date().toISOString();
      await createTimeEntry(entryTime, workMode);
      const modeLabels = { office: 'Office', home: 'Home', other: 'Other' };
      Alert.alert('Checked In', `You have been checked in (${modeLabels[workMode]}).`);
      await loadData();
    } catch (err) {
      Alert.alert('Error', 'Failed to check in.');
    }
  };

  const handleCheckOut = async () => {
    try {
      if (!openEntry) {
        Alert.alert('Not In', 'You are not checked in.');
        return;
      }
      const exitTime = new Date().toISOString();
      await updateTimeEntryExit(openEntry.id, exitTime);
      Alert.alert('Checked Out', 'You have been checked out.');
      await loadData();
    } catch (err) {
      Alert.alert('Error', 'Failed to check out.');
    }
  };

  const handleChangeWorkMode = (entryId, currentMode) => {
    const modeLabels = { office: 'Office', home: 'Home', other: 'Other' };
    const modes = ['office', 'home', 'other'];
    
    Alert.alert(
      'Change Work Mode',
      `Current: ${modeLabels[currentMode]}\n\nSelect new work mode:`,
      [
        ...modes.map(mode => ({
          text: `${mode === 'office' ? '🏢' : mode === 'home' ? '🏠' : '📍'} ${modeLabels[mode]}`,
          onPress: async () => {
            if (mode !== currentMode) {
              await updateTimeEntryWorkMode(entryId, mode);
              Alert.alert('Updated', `Work mode changed to ${modeLabels[mode]}`);
              await loadData();
            }
          },
        })),
        { text: 'Cancel', style: 'cancel' },
      ]
    );
  };
  const handleDeleteEntry = (id) => {
    Alert.alert('Delete Entry', 'Are you sure?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          await deleteTimeEntry(id);
          await loadData();
        },
      },
    ]);
  };

  return (
    <View style={styles.screenContainer}>
      <Text style={styles.header}>Office Hours</Text>
      
      {/* Fixed Content */}
      <View style={styles.fixedContent}>
        {/* Real-time Status */}
        <View style={styles.statusCard}>
          <View style={styles.statusRow}>
            <View style={[
              styles.statusDot, 
              isCheckingLocation ? styles.dotGray : (isInOffice ? styles.dotGreen : styles.dotOrange)
            ]} />
            <Text style={styles.statusText}>
              {isCheckingLocation ? 'Checking location...' : (isInOffice ? 'In Office' : 'Out of Office')}
            </Text>
          </View>
          {distance !== null && !isCheckingLocation && (
            <Text style={styles.distanceText}>
              {distance < 1000 
                ? `${Math.round(distance)}m from office`
                : `${(distance / 1000).toFixed(1)}km from office`
              }
            </Text>
          )}
          {currentLocation && (
            <Text style={styles.coordsText}>
              📍 {currentLocation.latitude.toFixed(5)}, {currentLocation.longitude.toFixed(5)}
            </Text>
          )}
          <View style={styles.trackingRow}>
            <View style={[styles.trackingDot, isTracking ? styles.dotGreen : styles.dotRed]} />
            <Text style={styles.trackingText}>
              {isTracking ? 'Auto-tracking ON' : 'Auto-tracking OFF'}
            </Text>
          </View>
        </View>

        {/* Hours Summary */}
        <View style={styles.summaryRow}>
          <View style={[styles.summaryCard, styles.cardBlue]}>
            <Text style={styles.summaryLabel}>Today</Text>
            <Text style={styles.summaryValue}>{formatDuration(dailyMinutes + liveMinutes)}</Text>
          </View>
          <View style={[styles.summaryCard, styles.cardGreen]}>
            <Text style={styles.summaryLabel}>Week</Text>
            <Text style={styles.summaryValue}>{formatDuration(weeklyMinutes + liveMinutes)}</Text>
          </View>
          <View style={[styles.summaryCard, styles.cardOrange]}>
            <Text style={styles.summaryLabel}>Month</Text>
            <Text style={styles.summaryValue}>{formatDuration(monthlyMinutes + liveMinutes)}</Text>
          </View>
        </View>

        {!hasOfficeLocation && (
          <View style={styles.warningCard}>
            <Text style={styles.warningText}>⚠️ Set your office location in Settings to enable automatic tracking</Text>
          </View>
        )}

        {/* Work Mode Selector */}
        <Text style={styles.sectionTitle}>Work Mode</Text>
        <View style={styles.workModeRow}>
          <TouchableOpacity 
            style={[styles.workModeBtn, selectedWorkMode === 'office' && styles.workModeBtnActive]}
            onPress={() => setSelectedWorkMode('office')}
          >
            <Text style={styles.workModeIcon}>🏢</Text>
            <Text style={[styles.workModeLabel, selectedWorkMode === 'office' && styles.workModeLabelActive]}>Office</Text>
          </TouchableOpacity>
          <TouchableOpacity 
            style={[styles.workModeBtn, selectedWorkMode === 'home' && styles.workModeBtnActiveHome]}
            onPress={() => setSelectedWorkMode('home')}
          >
            <Text style={styles.workModeIcon}>🏠</Text>
            <Text style={[styles.workModeLabel, selectedWorkMode === 'home' && styles.workModeLabelActive]}>Home</Text>
          </TouchableOpacity>
          <TouchableOpacity 
            style={[styles.workModeBtn, selectedWorkMode === 'other' && styles.workModeBtnActiveOther]}
            onPress={() => setSelectedWorkMode('other')}
          >
            <Text style={styles.workModeIcon}>📍</Text>
            <Text style={[styles.workModeLabel, selectedWorkMode === 'other' && styles.workModeLabelActive]}>Other</Text>
          </TouchableOpacity>
        </View>

        {/* Check In/Out Buttons */}
        <View style={styles.buttonRow}>
          <TouchableOpacity 
            style={[styles.checkButton, styles.checkInBtn, openEntry && styles.disabledBtn]} 
            onPress={() => handleCheckIn(selectedWorkMode)}
            disabled={!!openEntry}
          >
            <Text style={styles.checkButtonText}>Check In</Text>
          </TouchableOpacity>
          <TouchableOpacity 
            style={[styles.checkButton, styles.checkOutBtn, !openEntry && styles.disabledBtn]} 
            onPress={handleCheckOut}
            disabled={!openEntry}
          >
            <Text style={styles.checkButtonText}>Check Out</Text>
          </TouchableOpacity>
        </View>

        {/* Today's Entries Header */}
        <Text style={styles.sectionTitle}>Today's Entries</Text>
      </View>

      {/* Scrollable Entries List */}
      <ScrollView 
        style={styles.entriesScrollView}
        contentContainerStyle={styles.entriesScrollContent}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      >
        {entries.length === 0 ? (
          <Text style={styles.emptyText}>No entries for today</Text>
        ) : (
          entries.map((entry) => {
            const isActive = !entry.exit_time;
            const displayDuration = isActive ? liveMinutes : entry.duration_minutes;
            const workModeIcons = { office: '🏢', home: '🏠', other: '📍' };
            const workModeColors = { office: '#4A90D9', home: '#27AE60', other: '#F39C12' };
            const workMode = entry.work_mode || 'office';
            return (
              <View key={entry.id} style={[styles.entryCard, isActive && styles.activeEntry]}>
                <View style={styles.entryTimes}>
                  <View style={styles.entryHeaderRow}>
                    <TouchableOpacity onPress={() => handleChangeWorkMode(entry.id, workMode)}>
                      <View style={[styles.workModeBadge, styles.workModeBadgeTappable, { backgroundColor: workModeColors[workMode] + '20', borderColor: workModeColors[workMode] }]}>
                        <Text style={styles.workModeBadgeIcon}>{workModeIcons[workMode]}</Text>
                        <Text style={[styles.workModeBadgeText, { color: workModeColors[workMode] }]}>
                          {workMode.charAt(0).toUpperCase() + workMode.slice(1)}
                        </Text>
                        <Text style={[styles.workModeBadgeEdit, { color: workModeColors[workMode] }]}>✎</Text>
                      </View>
                    </TouchableOpacity>
                  </View>
                  <Text style={styles.entryLabel}>In: <Text style={styles.entryTime}>{formatTime(entry.entry_time)}</Text></Text>
                  <Text style={styles.entryLabel}>
                    Out: <Text style={[styles.entryTime, isActive && styles.activeText]}>
                      {entry.exit_time ? formatTime(entry.exit_time) : 'Active'}
                    </Text>
                  </Text>
                </View>
                <View style={styles.entryRight}>
                  {isActive ? (
                    <View style={styles.liveDurationContainer}>
                      <Text style={styles.liveDuration}>{formatDuration(displayDuration)}</Text>
                      <View style={styles.activeBadge}>
                        <Text style={styles.activeBadgeText}>LIVE</Text>
                      </View>
                    </View>
                  ) : (
                    <>
                      <Text style={styles.entryDuration}>{formatDuration(displayDuration)}</Text>
                      <TouchableOpacity onPress={() => handleDeleteEntry(entry.id)}>
                        <Text style={styles.deleteBtn}>✕</Text>
                      </TouchableOpacity>
                    </>
                  )}
                </View>
              </View>
            );
          })
        )}
      </ScrollView>
    </View>
  );
}

// HISTORY SCREEN
function HistoryContent() {
  const [entries, setEntries] = useState([]);
  const [totalMinutes, setTotalMinutes] = useState(0);
  const [selectedRange, setSelectedRange] = useState('week');
  const [refreshing, setRefreshing] = useState(false);
  const [liveMinutes, setLiveMinutes] = useState(0);
  const [openEntry, setOpenEntry] = useState(null);

  const getDateRange = (range) => {
    const today = new Date();
    let startDate;
    switch (range) {
      case 'today':
        startDate = today;
        break;
      case 'week':
        startDate = new Date(today);
        startDate.setDate(today.getDate() - 7);
        break;
      case 'month':
        startDate = new Date(today);
        startDate.setMonth(today.getMonth() - 1);
        break;
      default:
        startDate = new Date('2000-01-01');
    }
    return {
      startDate: startDate.toISOString().split('T')[0],
      endDate: today.toISOString().split('T')[0],
    };
  };

  const loadData = useCallback(async () => {
    const { startDate, endDate } = getDateRange(selectedRange);
    const data = await getEntriesByDateRange(startDate, endDate);
    const total = await getTotalHoursByDateRange(startDate, endDate);
    const open = await getOpenTimeEntry();
    
    setEntries(data);
    setTotalMinutes(total);
    setOpenEntry(open);
    
    // Calculate live minutes if checked in
    if (open) {
      const entryTime = new Date(open.entry_time);
      const now = new Date();
      const live = Math.floor((now - entryTime) / (1000 * 60));
      setLiveMinutes(live);
    } else {
      setLiveMinutes(0);
    }
  }, [selectedRange]);

  // Update live time every second when checked in
  useEffect(() => {
    let liveInterval;
    if (openEntry) {
      liveInterval = setInterval(() => {
        const entryTime = new Date(openEntry.entry_time);
        const now = new Date();
        const live = Math.floor((now - entryTime) / (1000 * 60));
        setLiveMinutes(live);
      }, 1000);
    }
    return () => {
      if (liveInterval) clearInterval(liveInterval);
    };
  }, [openEntry]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const onRefresh = async () => {
    setRefreshing(true);
    await loadData();
    setRefreshing(false);
  };

  // Group by date
  const grouped = entries.reduce((acc, entry) => {
    if (!acc[entry.date]) acc[entry.date] = [];
    acc[entry.date].push(entry);
    return acc;
  }, {});

  return (
    <View style={styles.screenContainer}>
      <Text style={styles.header}>History</Text>
      
      {/* Fixed Content */}
      <View style={styles.fixedContent}>
        <View style={styles.rangeSelector}>
          {['today', 'week', 'month', 'all'].map((range) => (
            <TouchableOpacity
              key={range}
              style={[styles.rangeBtn, selectedRange === range && styles.rangeBtnActive]}
              onPress={() => setSelectedRange(range)}
            >
              <Text style={[styles.rangeBtnText, selectedRange === range && styles.rangeBtnTextActive]}>
                {range.charAt(0).toUpperCase() + range.slice(1)}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <View style={styles.totalCard}>
          <Text style={styles.totalLabel}>Total Hours</Text>
          <Text style={styles.totalValue}>{formatDuration(totalMinutes + liveMinutes)}</Text>
          {openEntry && <Text style={styles.liveIndicator}>● LIVE</Text>}
        </View>
      </View>

      {/* Scrollable Entries List */}
      <ScrollView 
        style={styles.entriesScrollView}
        contentContainerStyle={styles.entriesScrollContent}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      >
        {Object.keys(grouped).length === 0 ? (
          <Text style={styles.emptyText}>No entries for this period</Text>
        ) : (
          Object.keys(grouped).sort((a, b) => new Date(b) - new Date(a)).map((date) => {
            const dayEntries = grouped[date];
            const dayTotal = dayEntries.reduce((sum, e) => {
              if (!e.exit_time && openEntry && e.id === openEntry.id) {
                return sum + liveMinutes;
              }
              return sum + (e.duration_minutes || 0);
            }, 0);
            return (
              <View key={date} style={styles.dayGroup}>
                <View style={styles.dayHeader}>
                  <Text style={styles.dayDate}>{formatDate(date)}</Text>
                  <Text style={styles.dayTotal}>{formatDuration(dayTotal)}</Text>
                </View>
                {dayEntries.map((entry) => {
                  const isActive = !entry.exit_time;
                  const duration = isActive ? liveMinutes : entry.duration_minutes;
                  const workModeIcons = { office: '🏢', home: '🏠', other: '📍' };
                  const workMode = entry.work_mode || 'office';
                  return (
                    <View key={entry.id} style={[styles.historyEntry, isActive && styles.historyEntryActive]}>
                      <View style={styles.historyLeft}>
                        <Text style={styles.historyModeIcon}>{workModeIcons[workMode]}</Text>
                        <Text style={styles.historyTime}>
                          {formatTime(entry.entry_time)} - {entry.exit_time ? formatTime(entry.exit_time) : 'Now'}
                        </Text>
                      </View>
                      <View style={styles.historyRight}>
                        <Text style={[styles.historyDuration, isActive && styles.historyDurationLive]}>
                          {formatDuration(duration)}
                        </Text>
                        {isActive && <Text style={styles.liveTag}>LIVE</Text>}
                      </View>
                    </View>
                  );
                })}
              </View>
            );
          })
        )}
      </ScrollView>
    </View>
  );
}

// SETTINGS SCREEN
function SettingsContent({ onSettingsChanged }) {
  const [latitude, setLatitude] = useState('');
  const [longitude, setLongitude] = useState('');
  const [radius, setRadius] = useState('100');
  const [graceMinutes, setGraceMinutes] = useState('5');
  const [isGeofenceEnabled, setIsGeofenceEnabled] = useState(false);
  const [currentCoords, setCurrentCoords] = useState(null);

  useEffect(() => {
    loadSettings();
    checkStatus();
  }, []);

  const loadSettings = async () => {
    const settings = await getSettings();
    if (settings) {
      if (settings.office_latitude) setLatitude(settings.office_latitude.toString());
      if (settings.office_longitude) setLongitude(settings.office_longitude.toString());
      if (settings.geofence_radius) setRadius(settings.geofence_radius.toString());
      if (settings.checkout_grace_minutes != null) setGraceMinutes(settings.checkout_grace_minutes.toString());
    }
  };

  const checkStatus = async () => {
    const status = await isTrackingActive();
    setIsGeofenceEnabled(status.geofenceActive);
  };

  const handleUseCurrentLocation = async () => {
    try {
      const permissions = await requestLocationPermissions();
      if (!permissions.granted) {
        Alert.alert('Permission Required', 'Location permission is needed.');
        return;
      }
      const location = await getCurrentLocation();
      const lat = location.coords.latitude.toFixed(6);
      const lon = location.coords.longitude.toFixed(6);
      setLatitude(lat);
      setLongitude(lon);
      setCurrentCoords(location.coords);
      Alert.alert('Location Captured', `Latitude: ${lat}\nLongitude: ${lon}\n\nTap "Save Location" to confirm.`);
    } catch (err) {
      Alert.alert('Error', 'Could not get location. Make sure GPS is enabled.');
    }
  };

  const handleSave = async () => {
    const lat = parseFloat(latitude);
    const lon = parseFloat(longitude);
    const rad = parseFloat(radius) || 100;

    if (isNaN(lat) || isNaN(lon)) {
      Alert.alert('Invalid', 'Please enter valid coordinates.');
      return;
    }

    await updateOfficeLocation(lat, lon, rad);
    Alert.alert('Saved', 'Office location saved successfully!');
    
    // Refresh location status with new settings
    if (onSettingsChanged) onSettingsChanged();

    if (isGeofenceEnabled) {
      await startGeofencing();
    }
  };

  const handleSaveGracePeriod = async () => {
    const minutes = parseInt(graceMinutes) || 5;
    if (minutes < 0 || minutes > 60) {
      Alert.alert('Invalid', 'Grace period must be between 0 and 60 minutes.');
      return;
    }
    await updateGraceMinutes(minutes);
    await clearExitDetectedAt(); // Clear any pending exit
    Alert.alert('Saved', `Grace period set to ${minutes} minutes.`);
  };

  const handleToggleGeofence = async () => {
    try {
      if (!isGeofenceEnabled) {
        const permissions = await requestLocationPermissions();
        if (!permissions.granted || !permissions.background) {
          Alert.alert('Permission Required', 'Background location permission is needed for auto-tracking.');
          return;
        }
        const settings = await getSettings();
        if (!settings?.office_latitude) {
          Alert.alert('Setup Required', 'Please set office location first.');
          return;
        }
        
        // Check if user is currently at office and has an open entry with different mode
        const openEntry = await getOpenTimeEntry();
        if (openEntry && openEntry.work_mode !== 'office') {
          // Check if user is at office location
          const location = await getCurrentLocation();
          const status = await isWithinOffice(location.coords.latitude, location.coords.longitude);
          
          if (status.inOffice) {
            // User is at office but checked in with different mode - ask what to do
            Alert.alert(
              'Work Mode Conflict',
              `You're currently checked in as "${openEntry.work_mode.charAt(0).toUpperCase() + openEntry.work_mode.slice(1)}" but you're at the office location.\n\nWould you like to change this entry to "Office"?`,
              [
                {
                  text: 'Keep as ' + openEntry.work_mode.charAt(0).toUpperCase() + openEntry.work_mode.slice(1),
                  style: 'cancel',
                  onPress: async () => {
                    await startGeofencing();
                    setIsGeofenceEnabled(true);
                    Alert.alert('Enabled', 'Auto-tracking is now ON. Current entry kept as ' + openEntry.work_mode + '.');
                  }
                },
                {
                  text: 'Change to Office',
                  onPress: async () => {
                    await updateTimeEntryWorkMode(openEntry.id, 'office');
                    await startGeofencing();
                    setIsGeofenceEnabled(true);
                    Alert.alert('Enabled', 'Auto-tracking is now ON. Entry changed to Office.');
                  }
                }
              ]
            );
            return;
          }
        }
        
        await startGeofencing();
        setIsGeofenceEnabled(true);
        Alert.alert('Enabled', 'Auto-tracking is now ON. You will be tracked when entering/leaving office.');
      } else {
        await stopGeofencing();
        setIsGeofenceEnabled(false);
        Alert.alert('Disabled', 'Auto-tracking is now OFF.');
      }
    } catch (err) {
      Alert.alert('Error', err.message);
    }
  };

  return (
    <View style={styles.screenContainer}>
      <Text style={styles.header}>Settings</Text>
      
      <ScrollView 
        style={styles.entriesScrollView}
        contentContainerStyle={styles.entriesScrollContent}
      >
        <View style={styles.settingsCard}>
          <Text style={styles.settingsTitle}>Office Location</Text>
          
          <TouchableOpacity style={styles.locationBtn} onPress={handleUseCurrentLocation}>
            <Text style={styles.locationBtnText}>📍 Use Current Location</Text>
          </TouchableOpacity>

          {currentCoords && (
            <Text style={styles.currentCoordsText}>
              Current: {currentCoords.latitude.toFixed(6)}, {currentCoords.longitude.toFixed(6)}
            </Text>
          )}

          <Text style={styles.inputLabel}>Latitude</Text>
          <TextInput
            style={styles.input}
            value={latitude}
            onChangeText={setLatitude}
            placeholder="e.g., 37.7749"
            keyboardType="numeric"
          />

          <Text style={styles.inputLabel}>Longitude</Text>
          <TextInput
            style={styles.input}
            value={longitude}
            onChangeText={setLongitude}
            placeholder="e.g., -122.4194"
            keyboardType="numeric"
          />

          <Text style={styles.inputLabel}>Geofence Radius (meters)</Text>
          <TextInput
            style={styles.input}
            value={radius}
            onChangeText={setRadius}
            placeholder="100"
            keyboardType="numeric"
          />

          <TouchableOpacity style={styles.saveBtn} onPress={handleSave}>
            <Text style={styles.saveBtnText}>Save Location</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.settingsCard}>
          <Text style={styles.settingsTitle}>Auto-Tracking</Text>
          
          <TouchableOpacity 
            style={[styles.toggleBtn, isGeofenceEnabled ? styles.toggleOn : styles.toggleOff]}
            onPress={handleToggleGeofence}
          >
            <Text style={styles.toggleBtnText}>
              {isGeofenceEnabled ? '✓ Auto-Tracking ON' : '○ Auto-Tracking OFF'}
            </Text>
          </TouchableOpacity>
          
          <Text style={styles.toggleDescription}>
            When enabled, the app will automatically track when you enter or leave your office area.
          </Text>
        </View>

        <View style={styles.settingsCard}>
          <Text style={styles.settingsTitle}>Checkout Grace Period</Text>
          <Text style={styles.graceDescription}>
            Wait this long before auto-checkout when you leave the office area. 
            This prevents accidental checkouts from brief GPS fluctuations or short trips.
          </Text>
          
          <View style={styles.graceInputRow}>
            <TextInput
              style={[styles.input, styles.graceInput]}
              value={graceMinutes}
              onChangeText={setGraceMinutes}
              placeholder="5"
              keyboardType="numeric"
              maxLength={2}
            />
            <Text style={styles.graceUnit}>minutes</Text>
          </View>
          
          <TouchableOpacity style={styles.saveBtn} onPress={handleSaveGracePeriod}>
            <Text style={styles.saveBtnText}>Save Grace Period</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.settingsCard}>
          <Text style={styles.settingsTitle}>Saved Office Location</Text>
          {latitude && longitude ? (
            <Text style={styles.savedLocation}>
              📍 {parseFloat(latitude).toFixed(6)}, {parseFloat(longitude).toFixed(6)}{'\n'}
              Radius: {radius}m
            </Text>
          ) : (
            <Text style={styles.noLocation}>No office location set</Text>
          )}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f5f5f5',
  },
  loadingText: {
    fontSize: 16,
    color: '#666',
  },
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f5f5f5',
    padding: 20,
  },
  errorText: {
    fontSize: 18,
    color: '#FF3B30',
    marginBottom: 8,
  },
  errorDetail: {
    fontSize: 14,
    color: '#666',
    textAlign: 'center',
  },
  screenContainer: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  fixedContent: {
    paddingHorizontal: 16,
  },
  entriesScrollView: {
    flex: 1,
  },
  entriesScrollContent: {
    padding: 16,
    paddingBottom: 100,
  },
  content: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 100,
  },
  screen: {
    padding: 16,
    paddingTop: 50,
    paddingBottom: 100,
  },
  header: {
    fontSize: 32,
    color: '#333',
    backgroundColor: '#f5f5f5',
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 10,
    marginBottom: 20,
  },
  
  // Status Card
  statusCard: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
    alignItems: 'center',
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  statusDot: {
    width: 16,
    height: 16,
    borderRadius: 8,
    marginRight: 8,
  },
  dotGreen: {
    backgroundColor: '#34C759',
  },
  dotOrange: {
    backgroundColor: '#FF9500',
  },
  dotRed: {
    backgroundColor: '#FF3B30',
  },
  dotGray: {
    backgroundColor: '#999',
  },
  statusText: {
    fontSize: 20,
    color: '#333',
  },
  distanceText: {
    fontSize: 14,
    color: '#666',
    marginBottom: 4,
  },
  coordsText: {
    fontSize: 12,
    color: '#999',
    marginBottom: 8,
  },
  trackingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 8,
  },
  trackingDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginRight: 6,
  },
  trackingText: {
    fontSize: 12,
    color: '#888',
  },

  // Summary Cards
  summaryRow: {
    flexDirection: 'row',
    marginBottom: 16,
  },
  summaryCard: {
    flex: 1,
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 12,
    marginHorizontal: 4,
    borderLeftWidth: 4,
  },
  cardBlue: {
    borderLeftColor: '#007AFF',
  },
  cardGreen: {
    borderLeftColor: '#34C759',
  },
  cardOrange: {
    borderLeftColor: '#FF9500',
  },
  summaryLabel: {
    fontSize: 12,
    color: '#666',
  },
  summaryValue: {
    fontSize: 18,
    color: '#333',
    marginTop: 4,
  },

  // Warning
  warningCard: {
    backgroundColor: '#FFF3CD',
    borderRadius: 8,
    padding: 12,
    marginBottom: 16,
  },
  warningText: {
    color: '#856404',
    fontSize: 14,
  },

  // Buttons
  buttonRow: {
    flexDirection: 'row',
    marginBottom: 20,
  },
  checkButton: {
    flex: 1,
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
    marginHorizontal: 4,
  },
  checkInBtn: {
    backgroundColor: '#34C759',
  },
  checkOutBtn: {
    backgroundColor: '#FF3B30',
  },
  disabledBtn: {
    opacity: 0.4,
  },
  checkButtonText: {
    color: '#fff',
    fontSize: 16,
  },

  // Entries
  sectionTitle: {
    fontSize: 18,
    color: '#333',
    marginBottom: 12,
  },
  emptyText: {
    textAlign: 'center',
    color: '#666',
    marginTop: 20,
  },
  entryCard: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 14,
    marginBottom: 8,
    flexDirection: 'row',
    alignItems: 'center',
  },
  activeEntry: {
    borderWidth: 2,
    borderColor: '#34C759',
  },
  entryTimes: {
    flex: 1,
  },
  entryLabel: {
    fontSize: 14,
    color: '#666',
  },
  entryTime: {
    color: '#333',
  },
  activeText: {
    color: '#34C759',
  },
  entryRight: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  entryDuration: {
    fontSize: 16,
    color: '#007AFF',
    marginRight: 12,
  },
  activeBadge: {
    backgroundColor: '#34C759',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  activeBadgeText: {
    color: '#fff',
    fontSize: 10,
  },
  liveDurationContainer: {
    alignItems: 'center',
  },
  liveDuration: {
    fontSize: 18,
    color: '#34C759',
  },
  deleteBtn: {
    color: '#FF3B30',
    fontSize: 18,
    padding: 8,
  },

  // Tab Bar
  tabBar: {
    flexDirection: 'row',
    backgroundColor: '#fff',
    borderTopWidth: 1,
    borderTopColor: '#eee',
    paddingTop: 10,
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
  },
  tab: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 8,
  },
  activeTab: {
    borderTopWidth: 2,
    borderTopColor: '#007AFF',
  },
  tabIcon: {
    fontSize: 24,
  },
  tabLabel: {
    fontSize: 12,
    color: '#666',
    marginTop: 4,
  },
  activeTabLabel: {
    color: '#007AFF',
  },

  // History
  rangeSelector: {
    flexDirection: 'row',
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 4,
    marginBottom: 16,
  },
  rangeBtn: {
    flex: 1,
    paddingVertical: 10,
    alignItems: 'center',
    borderRadius: 8,
  },
  rangeBtnActive: {
    backgroundColor: '#007AFF',
  },
  rangeBtnText: {
    fontSize: 14,
    color: '#666',
  },
  rangeBtnTextActive: {
    color: '#fff',
  },
  totalCard: {
    backgroundColor: '#007AFF',
    borderRadius: 12,
    padding: 20,
    alignItems: 'center',
    marginBottom: 16,
  },
  totalLabel: {
    color: '#fff',
    fontSize: 14,
    opacity: 0.9,
  },
  totalValue: {
    color: '#fff',
    fontSize: 32,
    marginTop: 4,
  },
  dayGroup: {
    marginBottom: 16,
  },
  dayHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  dayDate: {
    fontSize: 16,
    color: '#333',
  },
  dayTotal: {
    fontSize: 16,
    color: '#007AFF',
  },
  historyEntry: {
    backgroundColor: '#fff',
    borderRadius: 8,
    padding: 12,
    marginBottom: 4,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  historyEntryActive: {
    borderWidth: 1,
    borderColor: '#34C759',
  },
  historyLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  historyModeIcon: {
    fontSize: 16,
    marginRight: 8,
  },
  historyTime: {
    color: '#666',
  },
  historyRight: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  historyDuration: {
    color: '#007AFF',
  },
  historyDurationLive: {
    color: '#34C759',
  },
  liveTag: {
    backgroundColor: '#34C759',
    color: '#fff',
    fontSize: 10,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    marginLeft: 8,
  },
  liveIndicator: {
    color: '#34C759',
    fontSize: 12,
    marginTop: 4,
  },

  // Work Mode Selector
  workModeRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 16,
    gap: 10,
  },
  workModeBtn: {
    flex: 1,
    backgroundColor: '#f0f0f0',
    borderRadius: 12,
    padding: 12,
    alignItems: 'center',
    borderWidth: 2,
    borderColor: 'transparent',
  },
  workModeBtnActive: {
    backgroundColor: '#E3F2FD',
    borderColor: '#4A90D9',
  },
  workModeBtnActiveHome: {
    backgroundColor: '#E8F5E9',
    borderColor: '#27AE60',
  },
  workModeBtnActiveOther: {
    backgroundColor: '#FFF8E1',
    borderColor: '#F39C12',
  },
  workModeIcon: {
    fontSize: 24,
    marginBottom: 4,
  },
  workModeLabel: {
    fontSize: 13,
    color: '#666',
  },
  workModeLabelActive: {
    color: '#333',
    fontWeight: '600',
  },

  // Work Mode Badge in Entries
  entryHeaderRow: {
    flexDirection: 'row',
    marginBottom: 6,
  },
  workModeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 12,
    borderWidth: 1,
  },
  workModeBadgeTappable: {
    paddingRight: 6,
  },
  workModeBadgeIcon: {
    fontSize: 12,
    marginRight: 4,
  },
  workModeBadgeText: {
    fontSize: 11,
    fontWeight: '600',
  },
  workModeBadgeEdit: {
    fontSize: 10,
    marginLeft: 4,
    opacity: 0.7,
  },

  // Settings
  settingsCard: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
  },
  settingsTitle: {
    fontSize: 18,
    color: '#333',
    marginBottom: 12,
  },
  locationBtn: {
    backgroundColor: '#f0f0f0',
    padding: 14,
    borderRadius: 8,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#007AFF',
    borderStyle: 'dashed',
    marginBottom: 12,
  },
  locationBtnText: {
    color: '#007AFF',
    fontSize: 16,
  },
  currentCoordsText: {
    fontSize: 12,
    color: '#34C759',
    textAlign: 'center',
    marginBottom: 12,
  },
  inputLabel: {
    fontSize: 14,
    color: '#666',
    marginBottom: 4,
    marginTop: 8,
  },
  input: {
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
    backgroundColor: '#fafafa',
  },
  saveBtn: {
    backgroundColor: '#34C759',
    padding: 14,
    borderRadius: 8,
    alignItems: 'center',
    marginTop: 16,
  },
  saveBtnText: {
    color: '#fff',
    fontSize: 16,
  },
  toggleBtn: {
    padding: 16,
    borderRadius: 8,
    alignItems: 'center',
    marginBottom: 8,
  },
  toggleOn: {
    backgroundColor: '#34C759',
  },
  toggleOff: {
    backgroundColor: '#FF3B30',
  },
  toggleBtnText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  toggleDescription: {
    fontSize: 12,
    color: '#888',
    textAlign: 'center',
  },
  graceDescription: {
    fontSize: 13,
    color: '#666',
    marginBottom: 12,
    lineHeight: 18,
  },
  graceInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  graceInput: {
    width: 70,
    textAlign: 'center',
    marginRight: 10,
  },
  graceUnit: {
    fontSize: 16,
    color: '#666',
  },
  savedLocation: {
    fontSize: 14,
    color: '#333',
    lineHeight: 22,
  },
  noLocation: {
    fontSize: 14,
    color: '#999',
  },
});

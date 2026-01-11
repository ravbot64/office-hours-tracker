import React from 'react';
import { View, Text, StyleSheet } from 'react-native';

const StatusIndicator = ({ isInOffice, isTracking, distance }) => {
  return (
    <View style={styles.container}>
      <View style={styles.statusRow}>
        <View style={[styles.indicator, isInOffice ? styles.inOffice : styles.outOfOffice]} />
        <Text style={styles.statusText}>
          {isInOffice ? 'In Office' : 'Out of Office'}
        </Text>
      </View>
      
      {distance !== null && distance !== undefined && (
        <Text style={styles.distanceText}>
          {distance < 1000 
            ? `${Math.round(distance)}m from office`
            : `${(distance / 1000).toFixed(1)}km from office`
          }
        </Text>
      )}
      
      <View style={styles.trackingRow}>
        <View style={[styles.trackingIndicator, isTracking ? styles.trackingOn : styles.trackingOff]} />
        <Text style={styles.trackingText}>
          {isTracking ? 'Tracking Active' : 'Tracking Off'}
        </Text>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    marginVertical: 8,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  indicator: {
    width: 16,
    height: 16,
    borderRadius: 8,
    marginRight: 8,
  },
  inOffice: {
    backgroundColor: '#34C759',
  },
  outOfOffice: {
    backgroundColor: '#FF9500',
  },
  statusText: {
    fontSize: 18,
    fontWeight: '700',
    color: '#333',
  },
  distanceText: {
    fontSize: 14,
    color: '#666',
    marginBottom: 8,
  },
  trackingRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  trackingIndicator: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginRight: 6,
  },
  trackingOn: {
    backgroundColor: '#34C759',
  },
  trackingOff: {
    backgroundColor: '#FF3B30',
  },
  trackingText: {
    fontSize: 12,
    color: '#888',
  },
});

export default StatusIndicator;

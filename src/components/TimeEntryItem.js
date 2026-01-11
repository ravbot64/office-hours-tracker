import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { formatTime, formatDuration } from '../utils/timeUtils';

const TimeEntryItem = ({ entry, onDelete }) => {
  const isActive = !entry.exit_time;
  
  return (
    <View style={[styles.container, isActive && styles.activeContainer]}>
      <View style={styles.timeContainer}>
        <View style={styles.timeRow}>
          <Text style={styles.label}>In:</Text>
          <Text style={styles.time}>{formatTime(entry.entry_time)}</Text>
        </View>
        <View style={styles.timeRow}>
          <Text style={styles.label}>Out:</Text>
          <Text style={[styles.time, isActive && styles.activeText]}>
            {isActive ? 'Active' : formatTime(entry.exit_time)}
          </Text>
        </View>
      </View>
      
      <View style={styles.durationContainer}>
        {isActive ? (
          <View style={styles.activeBadge}>
            <Text style={styles.activeBadgeText}>In Office</Text>
          </View>
        ) : (
          <Text style={styles.duration}>{formatDuration(entry.duration_minutes)}</Text>
        )}
      </View>
      
      {onDelete && !isActive && (
        <TouchableOpacity onPress={() => onDelete(entry.id)} style={styles.deleteButton}>
          <Text style={styles.deleteText}>×</Text>
        </TouchableOpacity>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    marginVertical: 6,
    flexDirection: 'row',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  activeContainer: {
    borderWidth: 2,
    borderColor: '#34C759',
  },
  timeContainer: {
    flex: 1,
  },
  timeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: 2,
  },
  label: {
    fontSize: 14,
    color: '#666',
    width: 40,
  },
  time: {
    fontSize: 16,
    fontWeight: '400',
    color: '#333',
  },
  activeText: {
    color: '#34C759',
  },
  durationContainer: {
    alignItems: 'flex-end',
    marginRight: 8,
  },
  duration: {
    fontSize: 18,
    fontWeight: '700',
    color: '#007AFF',
  },
  activeBadge: {
    backgroundColor: '#34C759',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
  },
  activeBadgeText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '700',
  },
  deleteButton: {
    padding: 8,
  },
  deleteText: {
    fontSize: 24,
    color: '#FF3B30',
    fontWeight: '700',
  },
});

export default TimeEntryItem;

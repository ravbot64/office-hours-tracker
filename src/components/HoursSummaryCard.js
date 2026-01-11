import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { formatDuration } from '../utils/timeUtils';

const HoursSummaryCard = ({ title, minutes, color = '#007AFF' }) => {
  return (
    <View style={[styles.card, { borderLeftColor: color }]}>
      <Text style={styles.title}>{title}</Text>
      <Text style={[styles.hours, { color }]}>{formatDuration(minutes)}</Text>
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    marginVertical: 8,
    marginHorizontal: 4,
    flex: 1,
    borderLeftWidth: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  title: {
    fontSize: 14,
    color: '#666',
    marginBottom: 4,
  },
  hours: {
    fontSize: 24,
    fontWeight: '700',
  },
});

export default HoursSummaryCard;

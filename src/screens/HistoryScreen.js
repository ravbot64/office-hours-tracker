import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
} from 'react-native';
import { getEntriesByDateRange, getTotalHoursByDateRange } from '../services/database';
import TimeEntryItem from '../components/TimeEntryItem';
import { formatDate, formatDuration } from '../utils/timeUtils';

const HistoryScreen = () => {
  const [entries, setEntries] = useState([]);
  const [totalMinutes, setTotalMinutes] = useState(0);
  const [selectedRange, setSelectedRange] = useState('week');
  const [refreshing, setRefreshing] = useState(false);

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
      case 'all':
        startDate = new Date('2000-01-01');
        break;
      default:
        startDate = new Date(today);
        startDate.setDate(today.getDate() - 7);
    }

    return {
      startDate: startDate.toISOString().split('T')[0],
      endDate: today.toISOString().split('T')[0],
    };
  };

  const loadData = useCallback(async () => {
    const { startDate, endDate } = getDateRange(selectedRange);
    const entriesData = await getEntriesByDateRange(startDate, endDate);
    const total = await getTotalHoursByDateRange(startDate, endDate);
    
    setEntries(entriesData);
    setTotalMinutes(total);
  }, [selectedRange]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const onRefresh = async () => {
    setRefreshing(true);
    await loadData();
    setRefreshing(false);
  };

  // Group entries by date
  const groupedEntries = entries.reduce((groups, entry) => {
    const date = entry.date;
    if (!groups[date]) {
      groups[date] = [];
    }
    groups[date].push(entry);
    return groups;
  }, {});

  const rangeOptions = [
    { key: 'today', label: 'Today' },
    { key: 'week', label: 'Week' },
    { key: 'month', label: 'Month' },
    { key: 'all', label: 'All' },
  ];

  return (
    <ScrollView
      style={styles.container}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
      }
    >
      <Text style={styles.header}>History</Text>

      <View style={styles.rangeSelector}>
        {rangeOptions.map((option) => (
          <TouchableOpacity
            key={option.key}
            style={[
              styles.rangeButton,
              selectedRange === option.key && styles.rangeButtonActive,
            ]}
            onPress={() => setSelectedRange(option.key)}
          >
            <Text
              style={[
                styles.rangeButtonText,
                selectedRange === option.key && styles.rangeButtonTextActive,
              ]}
            >
              {option.label}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      <View style={styles.totalCard}>
        <Text style={styles.totalLabel}>Total Hours</Text>
        <Text style={styles.totalValue}>{formatDuration(totalMinutes)}</Text>
      </View>

      {Object.keys(groupedEntries).length === 0 ? (
        <Text style={styles.emptyText}>No entries for this period</Text>
      ) : (
        Object.keys(groupedEntries)
          .sort((a, b) => new Date(b) - new Date(a))
          .map((date) => {
            const dayEntries = groupedEntries[date];
            const dayTotal = dayEntries.reduce(
              (sum, entry) => sum + (entry.duration_minutes || 0),
              0
            );

            return (
              <View key={date} style={styles.dayGroup}>
                <View style={styles.dayHeader}>
                  <Text style={styles.dayDate}>{formatDate(date)}</Text>
                  <Text style={styles.dayTotal}>{formatDuration(dayTotal)}</Text>
                </View>
                {dayEntries.map((entry) => (
                  <TimeEntryItem key={entry.id} entry={entry} />
                ))}
              </View>
            );
          })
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
  rangeSelector: {
    flexDirection: 'row',
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 4,
    marginBottom: 16,
  },
  rangeButton: {
    flex: 1,
    paddingVertical: 10,
    alignItems: 'center',
    borderRadius: 8,
  },
  rangeButtonActive: {
    backgroundColor: '#007AFF',
  },
  rangeButtonText: {
    fontSize: 14,
    fontWeight: '400',
    color: '#666',
  },
  rangeButtonTextActive: {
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
    fontSize: 36,
    fontWeight: '700',
    marginTop: 4,
  },
  dayGroup: {
    marginBottom: 16,
  },
  dayHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  dayDate: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
  },
  dayTotal: {
    fontSize: 16,
    fontWeight: '700',
    color: '#007AFF',
  },
  emptyText: {
    textAlign: 'center',
    color: '#666',
    marginTop: 40,
    fontSize: 16,
  },
});

export default HistoryScreen;

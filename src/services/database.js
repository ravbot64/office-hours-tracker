import * as SQLite from 'expo-sqlite';

let db = null;
let isInitialized = false;

export const initDatabase = async () => {
  if (isInitialized && db) {
    return db;
  }
  
  try {
    db = await SQLite.openDatabaseAsync('office_hours.db');
    
    // Create tables one at a time to avoid issues
    await db.execAsync('PRAGMA journal_mode = WAL;');
    
    await db.execAsync(`
      CREATE TABLE IF NOT EXISTS settings (
        id INTEGER PRIMARY KEY NOT NULL,
        office_latitude REAL,
        office_longitude REAL,
        geofence_radius REAL DEFAULT 100,
        created_at TEXT DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT DEFAULT CURRENT_TIMESTAMP
      );
    `);
    
    await db.execAsync(`
      CREATE TABLE IF NOT EXISTS time_entries (
        id INTEGER PRIMARY KEY NOT NULL,
        entry_time TEXT NOT NULL,
        exit_time TEXT,
        duration_minutes INTEGER DEFAULT 0,
        date TEXT NOT NULL,
        created_at TEXT DEFAULT CURRENT_TIMESTAMP
      );
    `);
    
    await db.runAsync('INSERT OR IGNORE INTO settings (id, geofence_radius) VALUES (1, 100)');
    
    // Migration: Add new columns if they don't exist
    try {
      const settingsInfo = await db.getAllAsync("PRAGMA table_info(settings)");
      const settingsColumns = settingsInfo.map(col => col.name);
      
      if (!settingsColumns.includes('checkout_grace_minutes')) {
        await db.runAsync('ALTER TABLE settings ADD COLUMN checkout_grace_minutes INTEGER DEFAULT 5');
      }
      if (!settingsColumns.includes('exit_detected_at')) {
        await db.runAsync('ALTER TABLE settings ADD COLUMN exit_detected_at TEXT');
      }
      
      // Migration for time_entries: Add work_mode column
      const entriesInfo = await db.getAllAsync("PRAGMA table_info(time_entries)");
      const entriesColumns = entriesInfo.map(col => col.name);
      
      if (!entriesColumns.includes('work_mode')) {
        await db.runAsync("ALTER TABLE time_entries ADD COLUMN work_mode TEXT DEFAULT 'office'");
      }
    } catch (migrationError) {
      console.log('Migration check:', migrationError.message);
    }
    
    isInitialized = true;
    return db;
  } catch (error) {
    console.error('Database init error:', error);
    // Try to delete and recreate if corrupted
    try {
      await SQLite.deleteDatabaseAsync('office_hours.db');
      console.log('Deleted corrupted database, retrying...');
      isInitialized = false;
      db = null;
      return initDatabase(); // Retry once
    } catch (deleteError) {
      console.error('Could not delete database:', deleteError);
      throw error;
    }
  }
};

export const getDatabase = () => db;

// Settings operations
export const getSettings = async () => {
  const result = await db.getFirstAsync('SELECT * FROM settings WHERE id = 1');
  return result;
};

export const updateOfficeLocation = async (latitude, longitude, radius = 100) => {
  await db.runAsync(
    'UPDATE settings SET office_latitude = ?, office_longitude = ?, geofence_radius = ?, updated_at = CURRENT_TIMESTAMP WHERE id = 1',
    [latitude, longitude, radius]
  );
};

export const updateGraceMinutes = async (minutes) => {
  await db.runAsync(
    'UPDATE settings SET checkout_grace_minutes = ?, updated_at = CURRENT_TIMESTAMP WHERE id = 1',
    [minutes]
  );
};

export const setExitDetectedAt = async (timestamp) => {
  await db.runAsync(
    'UPDATE settings SET exit_detected_at = ?, updated_at = CURRENT_TIMESTAMP WHERE id = 1',
    [timestamp]
  );
};

export const clearExitDetectedAt = async () => {
  await db.runAsync(
    'UPDATE settings SET exit_detected_at = NULL, updated_at = CURRENT_TIMESTAMP WHERE id = 1'
  );
};

// Time entry operations
// work_mode can be: 'office', 'home', 'other'
export const createTimeEntry = async (entryTime, workMode = 'office') => {
  const date = new Date(entryTime).toISOString().split('T')[0];
  const result = await db.runAsync(
    'INSERT INTO time_entries (entry_time, date, work_mode) VALUES (?, ?, ?)',
    [entryTime, date, workMode]
  );
  return result.lastInsertRowId;
};

export const updateTimeEntryExit = async (id, exitTime) => {
  const entry = await db.getFirstAsync('SELECT entry_time FROM time_entries WHERE id = ?', [id]);
  if (entry) {
    const entryDate = new Date(entry.entry_time);
    const exitDate = new Date(exitTime);
    const durationMinutes = Math.round((exitDate - entryDate) / (1000 * 60));
    
    await db.runAsync(
      'UPDATE time_entries SET exit_time = ?, duration_minutes = ? WHERE id = ?',
      [exitTime, durationMinutes, id]
    );
  }
};

export const updateTimeEntryWorkMode = async (id, workMode) => {
  await db.runAsync(
    'UPDATE time_entries SET work_mode = ? WHERE id = ?',
    [workMode, id]
  );
};

export const getOpenTimeEntry = async () => {
  return await db.getFirstAsync('SELECT * FROM time_entries WHERE exit_time IS NULL ORDER BY id DESC LIMIT 1');
};

export const getTodayEntries = async () => {
  const today = new Date().toISOString().split('T')[0];
  return await db.getAllAsync('SELECT * FROM time_entries WHERE date = ? ORDER BY entry_time DESC', [today]);
};

export const getEntriesByDateRange = async (startDate, endDate) => {
  return await db.getAllAsync(
    'SELECT * FROM time_entries WHERE date >= ? AND date <= ? ORDER BY date DESC, entry_time DESC',
    [startDate, endDate]
  );
};

export const getTotalHoursByDateRange = async (startDate, endDate) => {
  const result = await db.getFirstAsync(
    'SELECT SUM(duration_minutes) as total_minutes FROM time_entries WHERE date >= ? AND date <= ? AND exit_time IS NOT NULL',
    [startDate, endDate]
  );
  return result?.total_minutes || 0;
};

export const getDailyHours = async (date) => {
  const result = await db.getFirstAsync(
    'SELECT SUM(duration_minutes) as total_minutes FROM time_entries WHERE date = ? AND exit_time IS NOT NULL',
    [date]
  );
  return result?.total_minutes || 0;
};

export const getWeeklyHours = async () => {
  const today = new Date();
  const weekStart = new Date(today);
  weekStart.setDate(today.getDate() - today.getDay());
  
  const startDate = weekStart.toISOString().split('T')[0];
  const endDate = today.toISOString().split('T')[0];
  
  return await getTotalHoursByDateRange(startDate, endDate);
};

export const getMonthlyHours = async () => {
  const today = new Date();
  const monthStart = new Date(today.getFullYear(), today.getMonth(), 1);
  
  const startDate = monthStart.toISOString().split('T')[0];
  const endDate = today.toISOString().split('T')[0];
  
  return await getTotalHoursByDateRange(startDate, endDate);
};

export const deleteTimeEntry = async (id) => {
  await db.runAsync('DELETE FROM time_entries WHERE id = ?', [id]);
};

# 🕐 Office Hours Tracker

A React Native Expo app that automatically tracks your office hours using GPS geofencing. Works completely offline with local SQLite database.

![Platform](https://img.shields.io/badge/platform-Android%20%7C%20iOS-blue)
![Expo SDK](https://img.shields.io/badge/Expo%20SDK-54-black)
![License](https://img.shields.io/badge/license-MIT-green)

---

## 📋 Table of Contents

- [Overview](#-overview)
- [Features](#-features)
- [How It Works](#-how-it-works)
- [Complete App Logic & Architecture](#-complete-app-logic--architecture)
  - [App Screens Overview](#1-app-screens-overview)
  - [Location & Status System](#2-location--status-system)
  - [Check-in/Check-out Logic](#3-check-incheck-out-logic)
  - [Work Mode System](#4-work-mode-system)
  - [Database Schema & Operations](#5-database-schema--operations)
  - [Background Task System](#6-background-task-system)
  - [Time Calculations](#7-time-calculations)
  - [Settings Configuration](#8-settings-configuration)
  - [Permissions Required](#9-permissions-required)
  - [Data Flow Summary](#10-data-flow-summary)
- [Tech Stack](#-tech-stack)
- [Project Structure](#-project-structure)
- [Prerequisites](#-prerequisites)
- [Installation](#-installation)
- [Running the App](#-running-the-app)
- [Building APK](#-building-apk)
- [Configuration](#-configuration)
- [Permissions](#-permissions)
- [Database Schema](#-database-schema)
- [Troubleshooting](#-troubleshooting)

---

## 🎯 Overview

Office Hours Tracker is a mobile application designed to automatically track the time you spend at your office. Simply set your office location, enable auto-tracking, and the app will automatically check you in when you arrive and check you out when you leave.

**Key Benefits:**
- 🔒 **Privacy First**: All data stored locally on your device
- 📴 **Works Offline**: No internet required for tracking
- 🔋 **Battery Efficient**: Uses geofencing for minimal battery impact
- ⏱️ **Real-time Updates**: See your hours update live

---

## ✨ Features

### Core Features
- **GPS-based Automatic Tracking**: Automatically detects when you enter/leave your office area
- **Manual Check-in/Check-out**: Option to manually track time when needed
- **Offline-First Architecture**: All data stored locally in SQLite database
- **Real-time Location Status**: Shows whether you're currently in or out of office
- **Live Duration Updates**: See your current session time update in real-time

### Work Mode Support
- **Office Mode** 🏢: Track time at your physical office location
- **Home Mode** 🏠: Track work-from-home hours (manual check-in/out)
- **Other Mode** 📍: Track time at client sites, co-working spaces, etc.
- **Change Mode**: Tap on any entry's mode badge to change it retroactively

### Time Tracking
- **Daily Hours**: View total hours worked today
- **Weekly Hours**: Track your weekly progress
- **Monthly Hours**: Monthly hour summaries
- **History View**: Browse past entries by day, week, month, or all time

### Smart Features
- **Grace Period**: Configurable delay before auto-checkout (prevents false checkouts from GPS fluctuations)
- **Geofence Radius**: Customize the detection area around your office
- **Background Tracking**: Continues tracking even when app is closed (standalone APK)
- **Work Mode Conflict Detection**: Smart alerts when enabling auto-tracking while checked in with a different mode

### UI Features
- **Fixed Headers**: Status cards and controls stay visible while scrolling entries
- **Safe Area Support**: Properly handles status bar and navigation buttons
- **Pull-to-Refresh**: Swipe down to refresh data on any screen
- **Color-coded Status**: Visual indicators for check-in status (green/red)

---

## 🔧 How It Works

### Geofencing
The app uses GPS geofencing to create a virtual boundary around your office location. When your device crosses this boundary:

1. **Entering the geofence** → Automatic check-in (Office mode)
2. **Exiting the geofence** → Starts grace period timer
3. **Still outside after grace period** → Automatic check-out
4. **Re-entering during grace period** → Cancels pending check-out

### Location Checking
The app uses multiple methods to ensure accurate tracking:

```
┌─────────────────────────────────────────────────────────┐
│                    LOCATION TRACKING                    │
├─────────────────────────────────────────────────────────┤
│                                                         │
│  ┌──────────────┐    ┌──────────────┐    ┌────────────┐ │
│  │  Geofence    │    │  Background  │    │ Foreground │ │
│  │   Events     │    │   Location   │    │  Polling   │ │
│  │              │    │    Task      │    │  (3 sec)   │ │
│  └──────┬───────┘    └──────┬───────┘    └──────┬─────┘ │
│         │                   │                   │       │
│         └───────────────────┼───────────────────┘       │
│                             ▼                           │
│                    ┌────────────────┐                   │
│                    │  Check-in/out  │                   │
│                    │     Logic      │                   │
│                    └────────────────┘                   │
│                                                         │
└─────────────────────────────────────────────────────────┘
```

### Grace Period Flow
```
Exit Detected → Start Timer → [5 min default] → Check if still outside → Check-out
                    ↓
              Re-enter office
                    ↓
              Cancel Timer (Stay checked in)
```

---

## � Complete App Logic & Architecture

This section provides a detailed explanation of every feature and how the app works internally.

### 1. App Screens Overview

The app has three main screens accessible via bottom tab navigation:

| Screen | Purpose | Key Features |
|--------|---------|--------------|
| **Home** 🏠 | Main tracking interface | Status card, check-in/out buttons, today's entries |
| **History** 📊 | View all time entries | Filter by day/week/month/all, grouped by date |
| **Settings** ⚙️ | Configure app behavior | Office location, auto-tracking, grace period |

### 2. Location & Status System

#### Real-time Location Polling
```
┌─────────────────────────────────────────────────────────────────┐
│                    LOCATION UPDATE CYCLE                        │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│   App Opens → Request Location Permission → Start 3-sec Polling │
│                                                                 │
│   Every 3 seconds:                                              │
│   ┌─────────────┐    ┌──────────────┐    ┌──────────────────┐   │
│   │ Get GPS     │ -> │ Calculate    │ -> │ Update UI with   │   │
│   │ Coordinates │    │ Distance to  │    │ - Status (In/Out)│   │
│   │             │    │ Office       │    │ - Distance       │   │
│   │             │    │              │    │ - Coordinates    │   │
│   └─────────────┘    └──────────────┘    └──────────────────┘   │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘
```

#### Status Indicators
| Status | Color | Meaning |
|--------|-------|---------|
| 🟢 Green | At Office | You are within the geofence radius |
| 🟠 Orange | Near Office | You are close but outside the radius |
| 🔴 Red | Away | You are far from the office |
| ⚫ Gray | Unknown | Location not available or office not set |

#### Distance Calculation (Haversine Formula)
The app uses the Haversine formula to calculate the distance between two GPS coordinates:
```javascript
// Simplified logic:
distance = 2 * R * arcsin(√(sin²(Δlat/2) + cos(lat1) * cos(lat2) * sin²(Δlon/2)))
// Where R = Earth's radius (6371 km)
```

### 3. Check-in/Check-out Logic

#### Manual Check-in Flow
```
User taps "Check In" → Select Work Mode (Office/Home/Other)
                            ↓
                     Create time_entry in database:
                     - entry_time: current timestamp
                     - date: today's date (YYYY-MM-DD)
                     - work_mode: selected mode
                     - exit_time: NULL (open entry)
                            ↓
                     UI updates to show "Checked In" status
                     Live duration timer starts (updates every second)
```

#### Manual Check-out Flow
```
User taps "Check Out" → Find open time_entry (exit_time = NULL)
                            ↓
                     Update time_entry:
                     - exit_time: current timestamp
                     - duration_minutes: calculated difference
                            ↓
                     UI updates to show "Not Checked In"
                     Entry moves to Today's Entries list
```

#### Automatic Check-in (Geofencing)
```
Device enters geofence radius
            ↓
Background task triggered (GEOFENCE_TASK)
            ↓
Check: Is there an open entry already?
  ├── YES → Do nothing (already checked in)
  └── NO → Create new entry with work_mode='office'
            ↓
User sees check-in when they open app
```

#### Automatic Check-out (with Grace Period)
```
Device exits geofence radius
            ↓
Record exit_detected_at timestamp in settings
            ↓
Background task checks periodically:
  - Has grace_minutes passed since exit_detected_at?
  - Is device still outside geofence?
            ↓
  ├── Still outside after grace period → Check out
  └── Re-entered office → Clear exit_detected_at (cancel checkout)
```

### 4. Work Mode System

#### Mode Types
| Mode | Icon | Use Case | Auto-tracking |
|------|------|----------|---------------|
| **Office** | 🏢 | Physical office location | ✅ Yes (GPS-based) |
| **Home** | 🏠 | Work from home | ❌ Manual only |
| **Other** | 📍 | Client site, cafe, etc. | ❌ Manual only |

#### Work Mode Selection Flow
```
Home Screen:
┌───────────────────────────────────────────┐
│           Select Work Mode                │
│                                           │
│  ┌─────────┐  ┌─────────┐  ┌─────────┐    │
│  │  Office │  │   Home  │  │  Other  │    │
│  └─────────┘  └─────────┘  └─────────┘    │
│                                           │
│   Selected mode used for manual check-in  │
└───────────────────────────────────────────┘
```

#### Changing Work Mode on Existing Entry
Users can tap on an entry's mode badge to change it:
```
Tap mode badge (🏢/🏠/📍) → Alert with mode options
                               ↓
                        Select new mode
                               ↓
                        Update database: time_entries.work_mode = new_mode
                               ↓
                        UI refreshes with new badge
```

#### Work Mode Conflict Detection
When enabling auto-tracking while checked in with non-office mode:
```
User toggles "Auto-Tracking ON"
            ↓
Check: Is there an open entry?
  └── YES → Is work_mode != 'office'?
       └── YES → Is user currently at office?
            └── YES → Show conflict alert:
                      "You're checked in as Home but at office.
                       Change to Office or keep as Home?"
```

### 5. Database Schema & Operations

#### Tables Structure
```sql
-- Settings table (single row)
CREATE TABLE settings (
    id INTEGER PRIMARY KEY,
    office_latitude REAL,      -- Office GPS latitude
    office_longitude REAL,     -- Office GPS longitude  
    geofence_radius INTEGER,   -- Radius in meters (default: 100)
    grace_minutes INTEGER,     -- Grace period (default: 5)
    exit_detected_at TEXT      -- Timestamp when exit was detected
);

-- Time entries table
CREATE TABLE time_entries (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    entry_time TEXT NOT NULL,       -- ISO timestamp of check-in
    exit_time TEXT,                 -- ISO timestamp of check-out (NULL if open)
    duration_minutes INTEGER,       -- Calculated duration
    date TEXT NOT NULL,             -- YYYY-MM-DD format
    work_mode TEXT DEFAULT 'office' -- 'office', 'home', or 'other'
);
```

#### Key Database Operations
| Function | Purpose |
|----------|---------|
| `initDatabase()` | Create tables, run migrations |
| `createTimeEntry(workMode)` | Insert new check-in |
| `closeTimeEntry(entryId)` | Update with exit_time |
| `getOpenTimeEntry()` | Find entry with NULL exit_time |
| `getTodayEntries()` | Get all entries for today |
| `getEntriesByRange(range)` | Filter by day/week/month/all |
| `updateTimeEntryWorkMode(id, mode)` | Change entry's work mode |
| `updateGraceMinutes(minutes)` | Set grace period |
| `setExitDetectedAt()` | Record geofence exit time |
| `clearExitDetectedAt()` | Cancel pending checkout |

### 6. Background Task System

#### Task Types
| Task Name | Trigger | Purpose |
|-----------|---------|---------|
| `GEOFENCE_TASK` | Enter/exit geofence | Handle automatic check-in/out |
| `BACKGROUND_LOCATION_TASK` | Location updates | Verify location during grace period |

#### Geofencing Setup
```javascript
// Geofence configuration
{
    identifier: 'office',
    latitude: settings.office_latitude,
    longitude: settings.office_longitude,
    radius: settings.geofence_radius,  // meters
    notifyOnEnter: true,
    notifyOnExit: true
}
```

#### Background Task Flow
```
┌─────────────────────────────────────────────────────────────┐
│                  BACKGROUND TASK MANAGER                    │
├─────────────────────────────────────────────────────────────┤
│                                                             │
│   GEOFENCE_TASK:                                            │
│   ┌─────────────┐                                           │
│   │ Enter Event │ → Check for open entry → Create if none   │
│   └─────────────┘                                           │
│   ┌─────────────┐                                           │
│   │ Exit Event  │ → Set exit_detected_at → Start grace timer│
│   └─────────────┘                                           │
│                                                             │
│   BACKGROUND_LOCATION_TASK:                                 │
│   ┌─────────────────────────────────────────────────────┐   │
│   │ Check if exit_detected_at exists                    │   │
│   │ If grace period elapsed AND still outside → Checkout│   │
│   │ If back inside → Clear exit_detected_at             │   │
│   └─────────────────────────────────────────────────────┘   │
│                                                             │
└─────────────────────────────────────────────────────────────┘
```

### 7. Time Calculations

#### Live Duration (Active Session)
```javascript
// Updates every second while checked in
liveMinutes = Math.floor((Date.now() - entryTime) / 60000)
```

#### Duration Format Display
| Minutes | Display |
|---------|---------|
| 0-59 | "Xm" (e.g., "45m") |
| 60+ | "Xh Ym" (e.g., "2h 30m") |
| 480 (8h) | "8h 0m" |

#### Period Calculations
| Period | Logic |
|--------|-------|
| **Today** | `WHERE date = 'YYYY-MM-DD'` (current date) |
| **Week** | Last 7 days from today |
| **Month** | Last 30 days from today |
| **All** | No date filter |

### 8. Settings Configuration

#### Office Location Setup
```
Option 1: Use Current Location
  - Requests GPS permission
  - Gets current coordinates
  - Auto-fills latitude/longitude fields

Option 2: Manual Entry
  - User types latitude (e.g., 37.7749)
  - User types longitude (e.g., -122.4194)
  - User sets radius in meters (default: 100)
```

#### Geofence Radius
- **Default**: 100 meters
- **Recommended**: 50-200 meters depending on GPS accuracy
- **Too small** (<50m): May miss entries due to GPS drift
- **Too large** (>500m): May trigger from nearby locations

#### Grace Period
- **Default**: 5 minutes
- **Purpose**: Prevent false checkouts from:
  - Brief GPS signal loss
  - Walking to car in parking lot
  - Quick trips to nearby store
- **Range**: 0-60 minutes

### 9. Permissions Required

| Permission | Platform | Purpose |
|------------|----------|---------|
| `ACCESS_FINE_LOCATION` | Android | Precise GPS tracking |
| `ACCESS_COARSE_LOCATION` | Android | Approximate location |
| `ACCESS_BACKGROUND_LOCATION` | Android | Track when app closed |
| `FOREGROUND_SERVICE` | Android | Background task execution |
| `NSLocationWhenInUseUsage` | iOS | GPS when app open |
| `NSLocationAlwaysAndWhenInUseUsage` | iOS | Background GPS |

### 10. Data Flow Summary

```
┌─────────────────────────────────────────────────────────────────┐
│                    COMPLETE DATA FLOW                           │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│  ┌──────────────┐    ┌──────────────┐    ┌──────────────────┐   │
│  │   GPS/       │    │   Location   │    │    Database      │   │
│  │   Geofence   │ -> │   Service    │ -> │    (SQLite)      │   │
│  │   Events     │    │   Logic      │    │                  │   │
│  └──────────────┘    └──────────────┘    └──────────────────┘   │
│         │                   │                     │             │
│         │                   │                     ↓             │
│         │                   │            ┌──────────────────┐   │
│         │                   │            │   React State    │   │
│         │                   │            │   (App.js)       │   │
│         │                   │            └──────────────────┘   │
│         │                   │                     │             │
│         │                   ↓                     ↓             │
│         │          ┌────────────────────────────────────────┐   │
│         └───────── │              UI SCREENS                │   │
│                    │  Home | History | Settings             │   │
│                    └────────────────────────────────────────┘   │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘
```

---

## 🛠️ Tech Stack

| Technology | Purpose |
|------------|---------|
| **React Native** | Cross-platform mobile framework |
| **Expo SDK 54** | Development platform and build tools |
| **expo-location** | GPS, geofencing, background location |
| **expo-sqlite** | Local SQLite database |
| **expo-task-manager** | Background task execution |
| **react-native-safe-area-context** | Handle device safe areas |
| **EAS Build** | Cloud-based APK/IPA building |

---

## 📁 Project Structure

```
office-hours-tracker/
├── App.js                      # Main application entry point
│                               # Contains all screens (Home, History, Settings)
│                               # Global location state management
│                               # Custom tab navigation
│
├── src/
│   ├── services/
│   │   ├── database.js         # SQLite database operations
│   │   │                       # - Table creation & migrations
│   │   │                       # - CRUD operations for time entries
│   │   │                       # - Settings management
│   │   │
│   │   └── location.js         # Location services
│   │                           # - Permission handling
│   │                           # - GPS location fetching
│   │                           # - Geofencing setup
│   │                           # - Distance calculations
│   │
│   └── tasks/
│       └── backgroundTasks.js  # Background task definitions
│                               # - Geofence event handler
│                               # - Background location updates
│                               # - Auto check-in/out logic
│
├── assets/                     # App icons and splash screens
│   ├── icon.png
│   ├── adaptive-icon.png
│   ├── splash-icon.png
│   └── favicon.png
│
├── app.json                    # Expo configuration
│                               # - App name, slug, version
│                               # - Android/iOS specific settings
│                               # - Permissions configuration
│                               # - Plugin configurations
│
├── eas.json                    # EAS Build configuration
│                               # - Build profiles (dev, preview, prod)
│                               # - APK vs AAB settings
│
├── package.json                # Dependencies and scripts
└── README.md                   # This file
```

---

## 📋 Prerequisites

Before you begin, ensure you have the following installed:

### 1. Node.js (v18 or higher)
```bash
# Check version
node --version

# Download from: https://nodejs.org/
```

### 2. npm (comes with Node.js)
```bash
npm --version
```

### 3. Expo CLI
```bash
npm install -g expo-cli
```

### 4. EAS CLI (for building APK)
```bash
npm install -g eas-cli
```

### 5. Expo Go App (for development testing)
- **Android**: [Play Store](https://play.google.com/store/apps/details?id=host.exp.exponent)
- **iOS**: [App Store](https://apps.apple.com/app/expo-go/id982107779)

### 6. Expo Account (free)
- Sign up at [expo.dev](https://expo.dev)

---

## 🚀 Installation

### Option A: Clone Existing Project

```bash
git clone <repository-url>
cd office-hours-tracker
npm install
```

### Option B: Create from Scratch

#### Step 1: Create Expo Project
```bash
npx create-expo-app office-hours-tracker --template blank
cd office-hours-tracker
```

#### Step 2: Install Required Packages
```bash
npx expo install expo-location expo-sqlite expo-task-manager
```

#### Step 3: Verify Installation
```bash
npm list expo-location expo-sqlite expo-task-manager
```

---

## 📱 Running the App

### Development Mode (with Expo Go)

#### Standard Start
```bash
npx expo start
```

#### Tunnel Mode (for corporate networks/firewalls)
```bash
npx expo start --tunnel
```
> **Note**: Tunnel mode routes traffic through Expo's servers, useful when your phone and computer are on different networks or behind firewalls.

#### Clear Cache Start
```bash
npx expo start --clear
```

### Connecting Your Device

1. Make sure your phone and computer are on the **same WiFi network** (unless using tunnel mode)
2. Open **Expo Go** app on your phone
3. **Android**: Scan the QR code displayed in terminal
4. **iOS**: Scan QR code with Camera app, or open Expo Go and scan
5. App will download and run on your device

### Development Controls

| Key | Action |
|-----|--------|
| `r` | Reload app |
| `R` | Reload app (force) |
| `m` | Toggle developer menu |
| `j` | Open Chrome debugger |
| `a` | Open on Android emulator |
| `i` | Open on iOS simulator |
| `w` | Open in web browser |
| `?` | Show all commands |

### Hot Reloading
- Code changes automatically refresh the app
- If changes don't appear, press `r` to reload

---

## 📦 Building APK

### Step 1: Login to EAS

```bash
eas login
```

Enter your Expo account email and password.

### Step 2: Configure EAS (First Time Only)

Create `eas.json` in project root:

```json
{
  "cli": {
    "version": ">= 3.0.0"
  },
  "build": {
    "development": {
      "developmentClient": true,
      "distribution": "internal"
    },
    "preview": {
      "distribution": "internal",
      "android": {
        "buildType": "apk"
      }
    },
    "production": {
      "android": {
        "buildType": "apk"
      }
    }
  },
  "submit": {
    "production": {}
  }
}
```

### Step 3: Configure Permissions in app.json

Ensure your `app.json` has these configurations:

```json
{
  "expo": {
    "name": "Office Hours Tracker",
    "slug": "office-hours-tracker",
    "version": "1.0.0",
    "android": {
      "permissions": [
        "android.permission.ACCESS_COARSE_LOCATION",
        "android.permission.ACCESS_FINE_LOCATION",
        "android.permission.ACCESS_BACKGROUND_LOCATION",
        "android.permission.FOREGROUND_SERVICE",
        "android.permission.FOREGROUND_SERVICE_LOCATION"
      ],
      "package": "com.yourname.officehourstracker"
    },
    "plugins": [
      [
        "expo-location",
        {
          "locationAlwaysAndWhenInUsePermission": "Allow Office Hours Tracker to use your location to automatically track when you enter or leave your office.",
          "locationAlwaysPermission": "Allow Office Hours Tracker to use your location in the background to track office hours.",
          "locationWhenInUsePermission": "Allow Office Hours Tracker to use your location to check if you are at the office.",
          "isAndroidBackgroundLocationEnabled": true,
          "isAndroidForegroundServiceEnabled": true
        }
      ],
      "expo-sqlite"
    ]
  }
}
```

### Step 4: Build the APK

#### Preview Build (Recommended for Testing)
```bash
eas build -p android --profile preview
```

#### Production Build
```bash
eas build -p android --profile production
```

### Step 5: Build Process

1. EAS uploads your project to Expo's build servers
2. Build process takes **5-15 minutes** (free tier has queue)
3. You'll see a progress indicator
4. When complete, you'll get a **download link** and **QR code**

### Step 6: Download & Install APK

1. **On your Android phone**, open the build link in browser
2. Tap **"Install"** to download the APK
3. Open the downloaded file
4. If prompted, enable **"Install from unknown sources"**:
   - Go to Settings → Security → Unknown sources
   - Or Settings → Apps → Special access → Install unknown apps
5. Complete installation

### Build Profiles Explained

| Profile | Use Case | Output | Optimized |
|---------|----------|--------|-----------|
| `development` | Dev with debugging tools | Dev client | No |
| `preview` | Testing before release | APK file | Partially |
| `production` | Final release | APK file | Yes |

### Useful Build Commands

```bash
# Check your builds
eas build:list

# View specific build details
eas build:view <build-id>

# Cancel a running build
eas build:cancel <build-id>

# Build for iOS (requires Apple Developer account)
eas build -p ios --profile preview
```

---

## ⚙️ Configuration

### In-App Settings

| Setting | Default | Range | Description |
|---------|---------|-------|-------------|
| **Office Latitude** | - | -90 to 90 | Your office's GPS latitude |
| **Office Longitude** | - | -180 to 180 | Your office's GPS longitude |
| **Geofence Radius** | 100m | 50-500m recommended | Detection area radius |
| **Grace Period** | 5 min | 0-60 min | Wait time before auto-checkout |
| **Auto-Tracking** | OFF | ON/OFF | Enable automatic tracking |

### Setting Up Office Location

#### Option 1: Use Current Location (Recommended)
1. Go to **Settings** tab
2. Stand at your office
3. Tap **"📍 Use Current Location"**
4. Tap **"Save Location"**

#### Option 2: Manual Entry
1. Go to **Settings** tab
2. Enter latitude (e.g., `37.7749`)
3. Enter longitude (e.g., `-122.4194`)
4. Enter radius in meters
5. Tap **"Save Location"**

### Getting Coordinates

You can get coordinates from:
- **Google Maps**: Right-click any location → coordinates shown
- **Apple Maps**: Drop a pin → tap for coordinates
- **GPS apps**: Many show your current coordinates

---

## 🔐 Permissions

### Android Permissions Required

| Permission | Purpose | When Requested |
|------------|---------|----------------|
| `ACCESS_FINE_LOCATION` | Precise GPS for accurate tracking | First location access |
| `ACCESS_COARSE_LOCATION` | Approximate location (fallback) | First location access |
| `ACCESS_BACKGROUND_LOCATION` | Track when app is closed | Enabling auto-tracking |
| `FOREGROUND_SERVICE` | Run background service | Auto-granted |
| `FOREGROUND_SERVICE_LOCATION` | Location in background service | Auto-granted |

### Granting Background Location Permission

**IMPORTANT**: For auto-tracking to work when the app is closed, you MUST select **"Allow all the time"**:

```
┌─────────────────────────────────────┐
│     Allow location access?          │
├─────────────────────────────────────┤
│  ○ Only while using the app         │
│  ● Allow all the time      ← SELECT │
│  ○ Ask every time                   │
│  ○ Don't allow                      │
└─────────────────────────────────────┘
```

### Checking Permissions on Android

1. Go to **Settings** → **Apps** → **Office Hours Tracker**
2. Tap **Permissions** → **Location**
3. Select **"Allow all the time"**

---

## 🗄️ Database Schema

### Tables

#### `settings` Table
Stores app configuration (single row with id=1)

| Column | Type | Default | Description |
|--------|------|---------|-------------|
| `id` | INTEGER | 1 | Primary key (always 1) |
| `office_latitude` | REAL | NULL | Office GPS latitude |
| `office_longitude` | REAL | NULL | Office GPS longitude |
| `geofence_radius` | REAL | 100 | Radius in meters |
| `checkout_grace_minutes` | INTEGER | 5 | Grace period minutes |
| `exit_detected_at` | TEXT | NULL | Pending exit timestamp |
| `created_at` | TEXT | NOW | Record creation time |
| `updated_at` | TEXT | NOW | Last update time |

#### `time_entries` Table
Stores all check-in/check-out records

| Column | Type | Default | Description |
|--------|------|---------|-------------|
| `id` | INTEGER | AUTO | Primary key |
| `entry_time` | TEXT | - | Check-in timestamp (ISO 8601) |
| `exit_time` | TEXT | NULL | Check-out timestamp (ISO 8601) |
| `duration_minutes` | INTEGER | 0 | Total duration in minutes |
| `date` | TEXT | - | Date string (YYYY-MM-DD) |
| `created_at` | TEXT | NOW | Record creation time |

### Sample Data

```sql
-- Settings
SELECT * FROM settings;
+----+------------------+-------------------+-----------------+------------------------+------------------+
| id | office_latitude  | office_longitude  | geofence_radius | checkout_grace_minutes | exit_detected_at |
+----+------------------+-------------------+-----------------+------------------------+------------------+
| 1  | 37.774929        | -122.419416       | 100             | 5                      | NULL             |
+----+------------------+-------------------+-----------------+------------------------+------------------+

-- Time Entries
SELECT * FROM time_entries;
+----+-------------------------+-------------------------+------------------+------------+
| id | entry_time              | exit_time               | duration_minutes | date       |
+----+-------------------------+-------------------------+------------------+------------+
| 1  | 2026-01-09T09:00:00.000Z| 2026-01-09T17:30:00.000Z| 510              | 2026-01-09 |
| 2  | 2026-01-08T08:45:00.000Z| 2026-01-08T18:00:00.000Z| 555              | 2026-01-08 |
+----+-------------------------+-------------------------+------------------+------------+
```

### Database Location

| Environment | Location | Persistence |
|-------------|----------|-------------|
| Expo Go | App sandbox | Temporary (cleared on reload) |
| Standalone APK | App private storage | Permanent |
| After app uninstall | Deleted | - |

---

## 🔍 Troubleshooting

### Common Issues & Solutions

#### 1. "Failed to initialize database" Error
```
Error: Call to function 'NativeDatabase.execAsync' has been rejected
→ Caused by: java.lang.NullPointerException
```

**Cause**: Corrupted database or initialization race condition

**Solution**:
```bash
# For Expo Go:
# Clear app data: Settings → Apps → Expo Go → Storage → Clear Data

# Then reload:
npx expo start --clear
```

#### 2. App Shows "Checking location..." Forever

**Cause**: GPS not enabled or permission denied

**Solution**:
1. Enable GPS/Location on your device
2. Grant location permission to the app
3. Go to an area with better GPS signal (not indoors)

#### 3. "ACCESS_BACKGROUND_LOCATION" Error in APK

**Cause**: APK built without background location permission

**Solution**:
1. Update `app.json` with all required permissions (see [Configuration](#step-3-configure-permissions-in-appjson))
2. Rebuild APK:
   ```bash
   eas build -p android --profile preview
   ```
3. Uninstall old APK, install new one

#### 4. Auto-Tracking Doesn't Work in Expo Go

**Cause**: Background tasks have limited support in Expo Go

**Solution**:
- Build standalone APK for full background tracking
- In Expo Go, auto check-in works only when app is open (foreground polling)

#### 5. Location Updates Are Slow

**Cause**: GPS cold start or poor signal

**Solution**:
- Wait a few seconds for GPS to warm up
- Move to area with clear sky view
- Check that location permission is "Allow all the time"

#### 6. Not Checking In When Entering Office

**Cause**: Various

**Checklist**:
- [ ] Auto-tracking is ON in Settings
- [ ] Office location is set correctly
- [ ] Location permission is "Allow all the time"
- [ ] You are within the geofence radius
- [ ] GPS is enabled on device

#### 7. Checking Out Too Quickly

**Cause**: GPS fluctuation triggering false exit

**Solution**:
- Increase geofence radius (try 150-200m)
- Increase grace period (try 10 minutes)

#### 8. Battery Drain

**Cause**: Location tracking uses power

**Mitigation**:
- The app is optimized (uses geofencing which is passive)
- Background updates are every 10 seconds, not continuous
- If still concerned, turn off auto-tracking when not needed

#### 9. App Crashes on Startup

**Cause**: Usually database or permission issue

**Solution**:
1. Clear app data completely
2. Uninstall and reinstall
3. If using Expo Go, reload with `--clear` flag

#### 10. Build Fails on EAS

**Common causes & solutions**:

```bash
# Check build logs
eas build:view <build-id>

# Common fixes:
# - Update EAS CLI: npm install -g eas-cli
# - Fix package.json versions
# - Check app.json syntax (must be valid JSON)
```

### Debug Commands

```bash
# Clear all caches and restart
npx expo start --clear

# Check Expo diagnostics  
npx expo-doctor

# List EAS builds
eas build:list

# View specific build logs
eas build:view <build-id>

# Check installed packages
npm list expo-location expo-sqlite expo-task-manager

# Reinstall dependencies
rm -rf node_modules
npm install

# Update Expo packages
npx expo install --fix
```

### Logs to Check

When debugging, check these logs:
1. **Metro bundler terminal** - Shows JavaScript errors
2. **Device logs** - Shake device → "Debug JS Remotely" in Expo Go
3. **EAS build logs** - Available at expo.dev

---

## 🔄 Updating the App

### Update Dependencies
```bash
# Update all packages
npm update

# Fix Expo compatibility issues
npx expo install --fix

# Check for outdated packages
npm outdated
```

### After Code Changes

```bash
# For development (Expo Go)
# Just press 'r' to reload, or:
npx expo start --clear

# For new APK version
# Update version in app.json first, then:
eas build -p android --profile preview
```

### Versioning

Update `version` in `app.json` before each release:
```json
{
  "expo": {
    "version": "1.0.1"
  }
}
```

---

## 🚀 Future Enhancements (Ideas)

- [ ] Multiple office locations support
- [ ] Export data to CSV/Excel
- [ ] Weekly/monthly reports
- [ ] Calendar view
- [ ] Widgets for quick access
- [ ] Cloud backup (optional)
- [ ] Team/organization features
- [ ] iOS standalone app

---

## 📝 Changelog

### Version 1.0.1 (January 10, 2026)
- ✅ Custom app icon (blue clock with green location pin)
- ✅ Instant UI refresh after auto check-in
- ✅ Improved foreground location polling
- ✅ Enhanced README documentation

### Version 1.0.0 (January 2026)
- ✅ Initial release
- ✅ GPS geofencing for auto check-in/out
- ✅ Manual check-in/out
- ✅ SQLite local database
- ✅ Real-time location status
- ✅ Grace period for checkout
- ✅ History view with filtering
- ✅ Daily/weekly/monthly summaries
- ✅ Background tracking (APK)
- ✅ Android APK build support

---

## 📄 License

This project is licensed under the MIT License - see the LICENSE file for details.

---

## 🙏 Acknowledgments

- [Expo](https://expo.dev) - Amazing development platform
- [React Native](https://reactnative.dev) - Cross-platform framework
- [expo-location](https://docs.expo.dev/versions/latest/sdk/location/) - Location services
- [expo-sqlite](https://docs.expo.dev/versions/latest/sdk/sqlite/) - Local database
- [expo-task-manager](https://docs.expo.dev/versions/latest/sdk/task-manager/) - Background tasks

---

## 📧 Support & Contact

For issues and questions:
1. Check the [Troubleshooting](#-troubleshooting) section
2. Open an issue on GitHub
3. Check [Expo documentation](https://docs.expo.dev)
4. Visit [Expo forums](https://forums.expo.dev)

---

<div align="center">

**Made with ❤️ using React Native & Expo**

🕐 **Happy Hour Tracking!** 🕐

</div>

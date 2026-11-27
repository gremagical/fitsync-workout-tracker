/**
 * Flavor configuration for FitSync Client vs FitSync PT (Coach)
 * Controlled at build time via VITE_APP_ROLE ('client' | 'coach')
 */
export const APP_ROLE = import.meta.env.VITE_APP_ROLE === 'coach' ? 'coach' : 'client';
export const IS_COACH_APP = APP_ROLE === 'coach';
export const IS_CLIENT_APP = APP_ROLE === 'client';

export const APP_CONFIG = IS_COACH_APP
  ? {
      role: 'coach',
      appName: 'FitSync PT',
      shortName: 'FitSync PT',
      tagline: 'Coach & Personal Trainer',
      dbName: 'FitSyncPTDB',
      themeKey: 'fitsync_pt_theme',
      accentName: 'orange'
    }
  : {
      role: 'client',
      appName: 'FitSync Client',
      shortName: 'FitSync',
      tagline: 'Personal Workout Tracker',
      dbName: 'FitSyncClientDB',
      themeKey: 'fitsync_client_theme',
      accentName: 'lime'
    };

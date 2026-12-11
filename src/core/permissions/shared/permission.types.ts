export type PermissionCapability =
  | 'camera'
  | 'contacts'
  | 'faceId'
  | 'photoLibrary'
  | 'photoLibraryAddOnly'
  | 'calendars'
  | 'reminders';

export type PermissionStatus = 'unavailable' | 'denied' | 'blocked' | 'granted' | 'limited';

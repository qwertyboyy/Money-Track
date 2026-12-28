export type NotificationPermission = {
  granted: boolean;
  status: string;
  canAskAgain: boolean;
  ios?: { status: number };
};

export function notificationsAllowed(permission: NotificationPermission, platform: string): boolean {
  if (platform === 'ios' && permission.ios) {
    // iOS: authorized, provisional, and ephemeral authorization.
    return [2, 3, 4].includes(permission.ios.status);
  }
  return permission.granted && permission.status === 'granted';
}

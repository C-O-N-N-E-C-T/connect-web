/**
 * Device names for the audit log. Audit rows carry only `device_id`; the admin API lists a user's
 * devices (GET /admin/users/:id/devices, read-only). The devices of each actor on the page are read
 * once (cached for the screen's lifetime) and give device_id -> registered name. A failure only
 * means the short id stays visible.
 */
import { useEffect, useRef, useState } from 'react';
import type { AdminApi } from '../services/adminApi';

export function useDeviceNames(api: Pick<AdminApi, 'listDevices'>, userIds: readonly (string | null)[]) {
  const [names, setNames] = useState<ReadonlyMap<string, string | null>>(new Map());
  const requested = useRef(new Set<string>());
  const key = [...new Set(userIds.filter((id): id is string => Boolean(id)))].sort().join(',');

  useEffect(() => {
    let active = true;
    for (const userId of key ? key.split(',') : []) {
      if (requested.current.has(userId)) continue;
      requested.current.add(userId);
      void api.listDevices(userId).then((result) => {
        if (!active || !result.ok) return;
        setNames((current) => {
          const next = new Map(current);
          for (const device of result.data.devices) next.set(device.device_id.toLowerCase(), device.device_name);
          return next;
        });
      });
    }
    return () => {
      active = false;
    };
  }, [api, key]);

  /** Registered name of a device (raw; format with friendlyDeviceName), undefined when unknown. */
  return (deviceId: string | null) => (deviceId ? names.get(deviceId.toLowerCase()) : undefined);
}

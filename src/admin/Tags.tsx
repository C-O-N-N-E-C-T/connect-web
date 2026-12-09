/**
 * Role and action-type tags (docs/DESIGN.md §7). Colour helps to scan; the text always says what it
 * is (colour is never the only signal).
 */
import type { AuditActionType } from '../services/adminApi';
import { actionTypeLabel, roleLabel } from './labels';

type Tone = 'primary' | 'alert' | 'success' | 'neutral' | 'info' | 'warning' | 'orange' | 'teal' | 'cyan' | 'violet';

/** Each role its own colour. Rescuer = red and coordinator = navy as in the mobile app; administrator = violet. */
const ROLE_TONES: Record<string, Tone> = {
  rescuer: 'alert',
  coordinator: 'primary',
  administrator: 'violet',
};

/** Login and logout differ; negative security events are warm (amber, orange, red). */
const ACTION_TONES: Record<AuditActionType, Tone> = {
  LOGIN: 'success',
  LOGOUT: 'neutral',
  LOGIN_REJECTED: 'warning',
  USER_CREATED: 'info',
  USER_REACTIVATED: 'teal',
  DEVICE_REVOKED: 'orange',
  ACCOUNT_DISABLED: 'alert',
  VICTIM_LIST_VIEW: 'primary',
  VICTIM_VIEW: 'primary',
  VICTIM_UPDATE: 'cyan',
  OBSERVATION_SYNC: 'cyan',
  RETENTION_PURGE: 'neutral',
};

function toneOf<T extends string>(map: Record<T, Tone>, key: string): Tone {
  return Object.prototype.hasOwnProperty.call(map, key) ? map[key as T] : 'neutral';
}

/** Role tag; a missing role is "—". */
export function RoleTag({ role }: { role: string | null | undefined }) {
  if (!role) return <>—</>;
  return <span className={`tag tag-${toneOf(ROLE_TONES, role)}`}>{roleLabel(role)}</span>;
}

/** Action tag; an action type newer than this web build has no label and is shown as sent. */
export function ActionTag({ actionType }: { actionType: string }) {
  return <span className={`tag tag-${toneOf(ACTION_TONES, actionType)}`}>{actionTypeLabel(actionType) ?? actionType}</span>;
}

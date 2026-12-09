import { describe, expect, it } from 'vitest';
import { AUDIT_ACTION_TYPES } from '../services/adminApi';
import { ACTION_TYPE_GROUPS } from './labels';

describe('ACTION_TYPE_GROUPS', () => {
  it('puts every action type in exactly one group, so the filter offers all of them', () => {
    const grouped = ACTION_TYPE_GROUPS.flatMap((group) => group.types);
    expect(new Set(grouped).size).toBe(grouped.length);
    expect([...grouped].sort()).toEqual([...AUDIT_ACTION_TYPES].sort());
  });
});

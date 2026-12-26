import test from 'node:test';
import assert from 'node:assert/strict';
import { z } from 'zod';
import { teamCredits } from '../src/lib/team-credits.mjs';

const uuidSchema = z.string().uuid('Invalid identifier format.');

test('teamCredits uses CritCodes as the team name', () => {
  assert.equal(teamCredits.teamName, 'CritCodes');
});

test('invitation UUID validation rejects local proj- IDs and accepts valid UUIDs', () => {
  assert.equal(uuidSchema.safeParse('proj-d2ff67a2').success, false);
  assert.equal(uuidSchema.safeParse('bakery-website').success, false);
  assert.equal(
    uuidSchema.safeParse('550e8400-e29b-41d4-a716-446655440000').success,
    true
  );
});

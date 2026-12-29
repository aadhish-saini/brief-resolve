import test from 'node:test';
import assert from 'node:assert/strict';
import {
  isNotificationAllowedForRole,
  NOTIFICATION_SOUND_SRC,
} from '../src/lib/notifications/sound.ts';

test('client notifications allow new_message and kickoff_blocker only (never project_request)', () => {
  assert.equal(isNotificationAllowedForRole('client', 'new_message'), true);
  assert.equal(isNotificationAllowedForRole('client', 'kickoff_blocker'), true);
  assert.equal(isNotificationAllowedForRole('client', 'kickoff_resolved'), false);
  assert.equal(isNotificationAllowedForRole('client', 'project_request'), false);
  assert.equal(isNotificationAllowedForRole('client', 'request_accepted'), false);
  assert.equal(isNotificationAllowedForRole('client', 'request_declined'), false);
  assert.equal(isNotificationAllowedForRole('client', 'general'), false);
});

test('developer notifications allow new_message, project_request, and kickoff_resolved', () => {
  assert.equal(isNotificationAllowedForRole('developer', 'new_message'), true);
  assert.equal(isNotificationAllowedForRole('developer', 'project_request'), true);
  assert.equal(isNotificationAllowedForRole('developer', 'kickoff_resolved'), true);
  assert.equal(isNotificationAllowedForRole('developer', 'kickoff_blocker'), false);
  assert.equal(isNotificationAllowedForRole('developer', 'unknown_type'), false);
});

test('notification sound points directly to existing public mp3 file', () => {
  assert.equal(NOTIFICATION_SOUND_SRC, '/notification_sound.mp3');
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_RESEND_FROM_EMAIL,
  escapeEmailHtml,
  getResendConfig,
  isResendConfigured,
} from '../src/lib/email/config.ts';

test('getResendConfig rejects missing and placeholder API keys', () => {
  assert.equal(getResendConfig({}), null);
  assert.equal(getResendConfig({ RESEND_API_KEY: '' }), null);
  assert.equal(getResendConfig({ RESEND_API_KEY: 'your_resend_api_key' }), null);
  assert.equal(isResendConfigured({ RESEND_API_KEY: 'placeholder' }), false);
});

test('getResendConfig resolves default and custom sender addresses safely', () => {
  const defaultCfg = getResendConfig({ RESEND_API_KEY: 're_test_123456' });
  assert.deepEqual(defaultCfg, {
    apiKey: 're_test_123456',
    fromEmail: DEFAULT_RESEND_FROM_EMAIL,
  });

  const customCfg = getResendConfig({
    RESEND_API_KEY: 're_test_123456',
    RESEND_FROM_EMAIL: 'BriefResolve <hello@mail.aadhishsaini.cv>',
  });
  assert.equal(customCfg?.fromEmail, 'BriefResolve <hello@mail.aadhishsaini.cv>');
  assert.equal(isResendConfigured({ RESEND_API_KEY: 're_test_123456' }), true);
});

test('escapeEmailHtml neutralizes HTML special characters', () => {
  assert.equal(
    escapeEmailHtml(`<script>alert("x&'y")</script>`),
    '&lt;script&gt;alert(&quot;x&amp;&#39;y&quot;)&lt;/script&gt;'
  );
});

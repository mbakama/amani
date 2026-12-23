const test = require('node:test');
const assert = require('node:assert/strict');
const { ConfigService } = require('@nestjs/config');
const { Infobip2faService } = require('../dist/auth/infobip-2fa.service');
const { PasswordResetSmsService } = require('../dist/auth/password-reset-sms.service');
const { AuthService } = require('../dist/auth/auth.service');
const { UsersService } = require('../dist/users/users.service');
const bcrypt = require('bcrypt');

const env = {
  INFOBIP_BASE_URL: 'https://synthetic.api.infobip.invalid/', INFOBIP_API_KEY: 'SYNTHETIC_KEY',
  INFOBIP_2FA_APP_ID: 'APP', INFOBIP_2FA_MESSAGE_ID: 'MSG',
};
const user = { id: 'user-1', fullName: 'Test', role: 'artist', phone: '+243812345678' };
const tick = () => new Promise((resolve) => setImmediate(resolve));

function setup({ configured = true, sendFails = false } = {}) {
  const calls = { sent: [], logs: 0, tokens: [] };
  const infobip = {
    isConfigured: () => configured,
    sendPin: async (phone) => { calls.sent.push(phone); if (sendFails) throw new Error('refuse'); return 'PIN_ID'; },
    verifyPin: async (pinId, pin) => { assert.equal(pinId, 'PIN_ID'); return pin === '123456'; },
  };
  const sms = new PasswordResetSmsService(infobip);
  sms.logger.error = () => {};
  const users = {
    findByIdentifier: async (id) => (id === user.phone ? user : id === 'admin' ? { ...user, role: 'admin' } : null),
    setPasswordResetToken: async (id, hash, expires) => { calls.tokens.push({ id, hash, expires }); },
  };
  const activity = { hasSince: async () => false, log: async () => { calls.logs++; } };
  return { calls, auth: new AuthService(users, {}, new ConfigService({}), activity, sms) };
}

test('client Infobip : routes, en-tete et numero conformes a la doc', async () => {
  const original = global.fetch;
  const seen = [];
  const answers = [
    { status: 200, body: { pinId: 'P/1', smsStatus: 'MESSAGE_SENT' } },
    { status: 200, body: { verified: true } },
    { status: 200, body: { verified: false, attemptsRemaining: 2 } },
    { status: 404, body: {} },
    { status: 200, body: { pinId: 'P', smsStatus: 'MESSAGE_NOT_SENT' } },
    { status: 401, body: { requestError: { serviceException: { messageId: 'UNAUTHORIZED' } } } },
  ];
  global.fetch = async (url, options) => {
    seen.push({ url, ...options });
    const { status, body } = answers.shift();
    return new Response(JSON.stringify(body), { status });
  };
  try {
    const client = new Infobip2faService(new ConfigService(env));
    assert.equal(client.isConfigured(), true);
    assert.equal(new Infobip2faService(new ConfigService({ ...env, INFOBIP_API_KEY: '' })).isConfigured(), false);
    assert.equal(await client.sendPin(user.phone), 'P/1');
    assert.equal(seen[0].url, 'https://synthetic.api.infobip.invalid/2fa/2/pin?ncNeeded=false');
    assert.equal(seen[0].headers.Authorization, 'App SYNTHETIC_KEY');
    assert.deepEqual(JSON.parse(seen[0].body), { applicationId: 'APP', messageId: 'MSG', to: '243812345678' });
    assert.equal(await client.verifyPin('P/1', '123456'), true);
    assert.equal(seen[1].url, 'https://synthetic.api.infobip.invalid/2fa/2/pin/P%2F1/verify');
    assert.equal(await client.verifyPin('P', '000000'), false);
    assert.equal(await client.verifyPin('P', '000000'), false);
    await assert.rejects(client.sendPin(user.phone), /MESSAGE_NOT_SENT/);
    await assert.rejects(client.sendPin(user.phone), (e) => /UNAUTHORIZED/.test(e.message) && !e.message.includes('SYNTHETIC_KEY'));
  } finally { global.fetch = original; }
});

test('bon code : jeton court, utilisable une seule fois, pinId jamais expose', async () => {
  const { auth, calls } = setup();
  const res = await auth.forgotPassword(user.phone, 'sms');
  assert.deepEqual(Object.keys(res).sort(), ['message', 'requestId']);
  assert.ok(!JSON.stringify(res).includes('PIN_ID'));
  await assert.rejects(auth.verifyResetCode(res.requestId, '000000'), (e) => e.getStatus() === 400);
  const { token } = await auth.verifyResetCode(res.requestId, '123456');
  assert.match(token, /^[a-f0-9]{64}$/);
  assert.equal(calls.tokens[0].id, user.id);
  assert.notEqual(calls.tokens[0].hash, token);
  assert.ok(calls.tokens[0].expires.getTime() <= Date.now() + 15 * 60 * 1000);
  await assert.rejects(auth.verifyResetCode(res.requestId, '123456'), (e) => e.getStatus() === 400);
  assert.equal(calls.logs, 0);
});

test('compte inconnu : meme reponse, aucun SMS', async () => {
  const { auth, calls } = setup();
  const known = await auth.forgotPassword(user.phone, 'sms');
  const res = await auth.forgotPassword('inconnu', 'sms');
  assert.equal(res.message, known.message);
  assert.equal(res.requestId.length, known.requestId.length);
  await assert.rejects(auth.verifyResetCode(res.requestId, '123456'), (e) => e.getStatus() === 400);
  assert.equal(calls.sent.length, 1);
});

test('5 essais au maximum, meme en redemandant un code dans la minute', async () => {
  const { auth, calls } = setup();
  const first = await auth.forgotPassword(user.phone, 'sms');
  const second = await auth.forgotPassword(user.phone, 'sms');
  assert.equal(calls.sent.length, 1);
  await Promise.allSettled([1, 2, 3, 4, 5].map(() => auth.verifyResetCode(first.requestId, '000000')));
  await assert.rejects(auth.verifyResetCode(second.requestId, '123456'), (e) => e.getStatus() === 400);
});

test('3 SMS par jour et par compte, puis relais a l’admin', async (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: Date.now() });
  const { auth, calls } = setup();
  for (let i = 0; i < 4; i++) {
    await auth.forgotPassword(user.phone, 'sms');
    t.mock.timers.tick(61_000);
  }
  await tick();
  assert.equal(calls.sent.length, 3);
  assert.equal(calls.logs, 1);
});

test('SMS refuse, non configure ou non demande : la demande arrive chez l’admin', async () => {
  const failed = setup({ sendFails: true });
  await failed.auth.forgotPassword(user.phone, 'sms');
  await tick();
  assert.equal(failed.calls.logs, 1);

  const off = setup({ configured: false });
  assert.deepEqual(Object.keys(await off.auth.forgotPassword(user.phone, 'sms')), ['message']);
  assert.equal(off.calls.logs, 1);

  const legacy = setup();
  assert.deepEqual(Object.keys(await legacy.auth.forgotPassword(user.phone)), ['message']);
  assert.equal(legacy.calls.sent.length, 0);
  assert.equal(legacy.calls.logs, 1);
});

test('admin : recoit aussi un code par SMS', async () => {
  const { auth, calls } = setup();
  const { requestId } = await auth.forgotPassword('admin', 'sms');
  assert.deepEqual(calls.sent, [user.phone]);
  assert.match((await auth.verifyResetCode(requestId, '123456')).token, /^[a-f0-9]{64}$/);
});

test('redemarrage : le mot de passe choisi par l’admin est garde, sauf ADMIN_PASSWORD_FORCE', async () => {
  const start = async (role, force) => {
    let saved;
    const account = { id: 'a', role, phone: user.phone, email: null, passwordHash: 'CHOISI', fullName: 'Admin' };
    const service = new UsersService({ save: async (value) => (saved = value) }, {});
    service.findByPhone = async () => account;
    await service.ensureBootstrapAdmin({ phone: user.phone }, 'mot-de-passe-env', 'Admin', force);
    return saved;
  };
  assert.equal((await start('admin')).passwordHash, 'CHOISI');
  assert.ok(await bcrypt.compare('mot-de-passe-env', (await start('admin', true)).passwordHash));
  const promoted = await start('visitor');
  assert.equal(promoted.role, 'admin');
  assert.ok(await bcrypt.compare('mot-de-passe-env', promoted.passwordHash));
});

const test = require('node:test');
const assert = require('node:assert/strict');
const { ConfigService } = require('@nestjs/config');
const { DataSource } = require('typeorm');
const { PhoneCode } = require('../dist/phone-verification/phone-code.entity');
const { PhoneVerificationService } = require('../dist/phone-verification/phone-verification.service');

// Les limites sont dans le SQL : ces tests demandent un vrai PostgreSQL.
// Ils travaillent dans un schema a part, supprime a la fin.
const url = process.env.TEST_DATABASE_URL;
const SCHEMA = 'amani_test_phone_codes';
const PHONE = '+243812345678';

test('codes SMS sur PostgreSQL', { skip: !url && 'TEST_DATABASE_URL absent' }, async t => {
  const admin = await new DataSource({ type: 'postgres', url }).initialize();
  await admin.query(`DROP SCHEMA IF EXISTS "${SCHEMA}" CASCADE`);
  await admin.query(`CREATE SCHEMA "${SCHEMA}"`);
  const db = await new DataSource({ type: 'postgres', url, schema: SCHEMA, entities: [PhoneCode], synchronize: true,
    extra: { options: `-c search_path=${SCHEMA}` } }).initialize();
  const sent = [];
  let fail = false;
  const sender = { send: async (to, text) => {
    if (fail) throw new Error('fournisseur en panne');
    sent.push({ to, code: /\d{6}/.exec(text)[0] });
  } };
  const config = new ConfigService({ JWT_SECRET: 'synthetic-secret-with-at-least-32-characters' });
  const service = new PhoneVerificationService(db.getRepository(PhoneCode), sender, config);
  service.logger.error = () => {};
  const row = async () => (await db.query('SELECT * FROM phone_codes WHERE phone = $1', [PHONE]))[0];
  const later = seconds => db.query(`UPDATE phone_codes SET "sentAt" = "sentAt" - $1 * interval '1 second',
    "expiresAt" = "expiresAt" - $1 * interval '1 second', "firstSentAt" = "firstSentAt" - $1 * interval '1 second'`, [seconds]);
  const reset = () => { sent.length = 0; return db.query('DELETE FROM phone_codes'); };
  const last = () => sent.at(-1).code;
  const wrong = () => (last() === '000000' ? '000001' : '000000');
  const status = code => error => error.getStatus?.() === code;

  try {
    await t.test('code accepte une seule fois, jamais stocke en clair', async () => {
      const response = await service.sendCode(PHONE);
      assert.ok(!JSON.stringify(response).includes(last()));
      assert.ok(!JSON.stringify(await row()).includes(last()));
      await service.consumeCode(PHONE, last());
      await assert.rejects(service.consumeCode(PHONE, last()), status(400));
    });
    await t.test('une seule utilisation, meme en parallele', async () => {
      await reset();
      await service.sendCode(PHONE);
      const results = await Promise.allSettled([1, 2, 3].map(() => service.consumeCode(PHONE, last())));
      assert.equal(results.filter(r => r.status === 'fulfilled').length, 1);
    });
    await t.test('cinq essais au plus, meme en parallele', async () => {
      await reset();
      await service.sendCode(PHONE);
      const results = await Promise.allSettled(Array.from({ length: 12 }, () => service.consumeCode(PHONE, wrong())));
      assert.equal(results.filter(r => /incorrect/.test(r.reason.message)).length, 5);
      await assert.rejects(service.consumeCode(PHONE, last()), /trop d'essais/);
    });
    await t.test('expiration apres dix minutes', async () => {
      await reset();
      await service.sendCode(PHONE);
      await later(601);
      await assert.rejects(service.consumeCode(PHONE, last()), /expire/);
    });
    await t.test('renvoi : une minute d\'attente, ancien code annule', async () => {
      await reset();
      const results = await Promise.allSettled([1, 2, 3].map(() => service.sendCode(PHONE)));
      assert.equal(results.filter(r => r.status === 'fulfilled').length, 1);
      assert.ok(results.filter(r => r.status === 'rejected').every(r => status(429)(r.reason)));
      const first = last();
      await later(61);
      await service.sendCode(PHONE);
      if (first !== last()) await assert.rejects(service.consumeCode(PHONE, first), /incorrect/);
      await service.consumeCode(PHONE, last());
    });
    await t.test('cinq envois par jour, y compris apres un code utilise', async () => {
      await reset();
      for (let i = 0; i < 5; i++) { await service.sendCode(PHONE); await later(61); }
      await service.consumeCode(PHONE, last());
      await assert.rejects(service.sendCode(PHONE), /demain/);
      await later(24 * 3600);
      await service.sendCode(PHONE);
    });
    await t.test('panne du fournisseur : rien de compte, nouvel essai immediat', async () => {
      await reset();
      fail = true;
      await assert.rejects(service.sendCode(PHONE), status(503));
      fail = false;
      await service.sendCode(PHONE);
      assert.equal((await row()).sends, 1);
      await service.consumeCode(PHONE, last());
    });
    await t.test('un code ne vaut que pour son numero', async () => {
      await reset();
      await service.sendCode(PHONE);
      await assert.rejects(service.consumeCode('+243823456789', last()), status(400));
    });
  } finally {
    await db.destroy();
    await admin.query(`DROP SCHEMA "${SCHEMA}" CASCADE`);
    await admin.destroy();
  }
});

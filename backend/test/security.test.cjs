const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const { ConfigService } = require('@nestjs/config');
const { plainToInstance } = require('class-transformer');
const { validate } = require('class-validator');
const { WorksService } = require('../dist/works/works.service');
const { UsersService } = require('../dist/users/users.service');
const { AuthService } = require('../dist/auth/auth.service');
const { PasswordResetMailService } = require('../dist/auth/password-reset-mail.service');
const { AuthRateLimitGuard } = require('../dist/auth/auth-rate-limit.guard');
const { UploadsController } = require('../dist/works/uploads.controller');
const { CreateWorkDto } = require('../dist/works/dto/create-work.dto');
const { CreateUserDto } = require('../dist/users/dto/create-user.dto');
const { CreateEventDto } = require('../dist/events/dto/create-event.dto');
const { matchesMediaSignature } = require('../dist/works/media-file');
const { databaseSynchronize, corsOrigins, getJwtSecret } = require('../dist/config/security');
const { InitialSchema1791244800000 } = require('../dist/migrations/1791244800000-initial-schema');
const { localUploadName } = require('../dist/works/local-upload');

const artist = {
  id: '5aa0b090-2429-47c8-aead-c3f5bbec0c36', fullName: 'Artiste de test', role: 'artist',
  email: 'synthetic@example.invalid', verificationStatus: 'verified',
  passwordHash: 'SYNTHETIC_HASH', passwordResetToken: 'SYNTHETIC_RESET',
  passwordResetExpires: new Date(Date.now() + 3600000), googleId: 'SYNTHETIC_GOOGLE',
  verificationReference: 'SYNTHETIC_REFERENCE',
};
const work = { id: 'af8d3d57-28f7-498e-808c-bb5827a6c4d5', type: 'music', title: 'Test',
  sourceType: 'file', moderationStatus: 'published', artist, fileUrl: 'http://localhost:3001/uploads/test.mp3' };
const config = new ConfigService({ JWT_SECRET: 'synthetic-secret-with-at-least-32-characters' });
const activity = { log: async () => {} };
function noPrivateData(value) {
  if (!value || typeof value !== 'object') return;
  for (const [key, entry] of Object.entries(value)) {
    assert.ok(!['passwordHash', 'passwordResetToken', 'passwordResetExpires', 'googleId', 'email', 'verificationReference'].includes(key), key);
    noPrivateData(entry);
  }
}

test('toutes les reponses œuvres eliminent les informations privees de l’artiste', async () => {
  const repo = { find: async () => [work], findOne: async () => work };
  const service = new WorksService(repo, config, activity);
  for (const result of [await service.findAll({}), await service.findFeatured(), await service.findOne(work.id)]) {
    noPrivateData(result);
    assert.match(JSON.stringify(result), /Artiste de test/);
  }
  noPrivateData(await service.findAdminAll());
});

test('profil public filtre la moderation ; profil prive conserve les informations du titulaire', async () => {
  const user = { ...artist, works: [work, { ...work, id: 'removed', moderationStatus: 'removed' },
    { ...work, id: 'flagged', moderationStatus: 'flagged' }] };
  const service = new UsersService({ findOne: async () => user }, activity);
  const profile = await service.getPublicProfile(user.id);
  assert.equal(profile.works.length, 1);
  noPrivateData(profile);
  const own = await service.getOwnProfile(user.id);
  assert.equal(own.email, user.email);
  assert.equal(own.verificationReference, user.verificationReference);
  assert.equal(own.works.length, 3);
  assert.ok(!('passwordHash' in own));
  assert.ok(!('googleId' in own));
});

test('detail et compteur refusent les œuvres retirees et signalees', async () => {
  for (const status of ['removed', 'flagged']) {
    const service = new WorksService({ findOne: async () => ({ ...work, moderationStatus: status }),
      increment: async criteria => { assert.equal(criteria.moderationStatus, 'published'); return { affected: 0 }; } }, config, activity);
    await assert.rejects(service.findOne(work.id), error => error.getStatus() === 404);
    await assert.rejects(service.incrementPlayCount(work.id), error => error.getStatus() === 404);
  }
});

test('forgot-password remet le jeton uniquement au transport email, avec reponse uniforme', async () => {
  let storedHash, deliveredToken;
  const users = { findByEmail: async () => artist, setPasswordResetToken: async (_id, hash) => { storedHash = hash; } };
  const mail = { assertConfigured: () => {}, send: async (email, token) => {
    assert.equal(email, artist.email); deliveredToken = token;
  } };
  const auth = new AuthService(users, {}, config, mail);
  const response = await auth.forgotPassword(artist.email);
  assert.deepEqual(Object.keys(response), ['message']);
  assert.match(deliveredToken, /^[a-f0-9]{64}$/);
  assert.notEqual(storedHash, deliveredToken);
  assert.notEqual(storedHash, crypto.createHash('sha256').update(deliveredToken).digest('hex'));
  users.findByEmail = async () => null;
  assert.deepEqual(await auth.forgotPassword('unknown@example.invalid'), response);
  users.findByEmail = async () => ({ ...artist, passwordHash: null });
  assert.deepEqual(await auth.forgotPassword(artist.email), response);
});

test('absence de SMTP refuse la demande avant toute lecture de compte', async () => {
  const mail = new PasswordResetMailService(new ConfigService({}));
  const auth = new AuthService({ findByEmail: () => assert.fail('ne doit pas lire le compte') }, {}, config, mail);
  await assert.rejects(auth.forgotPassword(artist.email), error => error.getStatus() === 503);
});

test('transport SMTP : destinataire unique, TLS, aucun lien expose au client', async () => {
  const nodemailer = require('nodemailer');
  const original = nodemailer.createTransport;
  let options, email;
  nodemailer.createTransport = value => {
    options = value;
    return { sendMail: async message => { email = message; } };
  };
  try {
    const service = new PasswordResetMailService(new ConfigService({
      SMTP_HOST: 'smtp.example.invalid', SMTP_FROM: 'amani@example.invalid', SMTP_PORT: '587',
      FRONTEND_URL: 'https://amani.example.invalid', NODE_ENV: 'production',
    }));
    await service.send(artist.email, 'b'.repeat(64));
    assert.equal(options.requireTLS, true);
    assert.equal(options.debug, false);
    assert.equal(email.to.address, artist.email);
    assert.match(email.text, /https:\/\/amani.example.invalid\/reinitialiser-mot-de-passe\?token=b{64}/);
  } finally { nodemailer.createTransport = original; }
});

test('les anciens jetons exposes ne sont plus acceptes', async () => {
  const token = 'a'.repeat(64);
  const legacyHash = crypto.createHash('sha256').update(token).digest('hex');
  const auth = new AuthService({ findByValidPasswordResetToken: async hash => hash === legacyHash ? artist : null }, {}, config, {});
  await assert.rejects(auth.verifyResetToken(token), error => error.getStatus() === 400);
  await assert.rejects(auth.resetPassword(token, 'new-password'), error => error.getStatus() === 400);
});

test('consommation du reset atomique et unique, meme pour deux appels concurrents', async () => {
  let consumed = false;
  const users = new UsersService({ update: async (criteria, values) => {
    assert.equal(criteria.passwordResetToken, 'synthetic-token-hash');
    assert.equal(criteria.passwordResetExpires.type, 'moreThan');
    assert.equal(values.passwordResetToken, null);
    assert.notEqual(values.passwordHash, 'new-password');
    if (consumed) return { affected: 0 };
    consumed = true;
    return { affected: 1 };
  } }, activity);
  const results = await Promise.allSettled([1, 2].map(() => users.consumePasswordResetToken(artist.id, 'synthetic-token-hash', 'new-password')));
  assert.equal(results.filter(result => result.status === 'fulfilled').length, 1);
  assert.equal(results.filter(result => result.status === 'rejected').length, 1);
});

test('bootstrap ne remplace pas le mot de passe et ne promeut pas un compte existant', async () => {
  const users = new UsersService({ save: () => assert.fail('aucune sauvegarde du compte existant') }, activity);
  users.findByEmail = async () => ({ ...artist, role: 'admin' });
  assert.equal((await users.ensureBootstrapAdmin(artist.email, 'configured-password')).role, 'admin');
  users.findByEmail = async () => artist;
  await assert.rejects(users.ensureBootstrapAdmin(artist.email, 'configured-password'), error => error.getStatus() === 409);
});

test('configuration production : secret fort, HTTPS, aucun synchronize', () => {
  assert.equal(databaseSynchronize({ NODE_ENV: 'production', DATABASE_SYNCHRONIZE: 'true' }), false);
  assert.equal(databaseSynchronize({}), false);
  assert.equal(databaseSynchronize({ DATABASE_SYNCHRONIZE: 'true' }), true);
  for (const secret of [undefined, 'dev-secret-change-me', 'change-moi-en-production', 'short']) {
    assert.throws(() => getJwtSecret(new ConfigService({ NODE_ENV: 'production', JWT_SECRET: secret })));
  }
  assert.deepEqual(corsOrigins({ NODE_ENV: 'production', FRONTEND_URL: 'https://amani.example' }), ['https://amani.example']);
  assert.throws(() => corsOrigins({ NODE_ENV: 'production', FRONTEND_URL: 'http://amani.example' }));
  assert.throws(() => corsOrigins({ CORS_ORIGINS: '*' }));
});

test('fichiers retires et chemins invalides ne sont pas servis', async () => {
  const controller = new UploadsController({ find: async query => {
    assert.equal(query.where.moderationStatus, 'published'); return [];
  } }, config);
  await assert.rejects(controller.read('af8d3d57-28f7-498e-808c-bb5827a6c4d5.mp3', {}), error => error.getStatus() === 404);
  await assert.rejects(controller.read('../.env', {}), error => error.getStatus() === 404);
});

test('le contenu audio/video est controle, pas seulement son extension', () => {
  assert.equal(matchesMediaSignature(Buffer.from('<html>wrong content</html>'), '.mp3'), false);
  assert.equal(matchesMediaSignature(Buffer.from('ID3synthetic'), '.mp3'), true);
  assert.equal(matchesMediaSignature(Buffer.from('RIFF0000WAVE'), '.wav'), true);
  assert.equal(matchesMediaSignature(Buffer.from('RIFF0000WEBP'), '.wav'), false);
  assert.equal(matchesMediaSignature(Buffer.from('OggSsynthetic'), '.ogg'), true);
});

test('DTO refuse les œuvres vides et les URLs dangereuses', async () => {
  for (const value of [
    { type: 'music', title: 'Test', sourceType: 'file' },
    { type: 'music', title: 'Test', sourceType: 'link' },
    { type: 'poem', title: 'Test', sourceType: 'text', textContent: '   ' },
    { type: 'music', title: 'Test', sourceType: 'link', externalUrl: 'javascript:alert(1)' },
    { type: 'music', title: 'Test', sourceType: 'link', externalUrl: 'https://example.com', durationSeconds: -1 },
  ]) assert.ok((await validate(plainToInstance(CreateWorkDto, value))).length > 0);
  assert.deepEqual(await validate(plainToInstance(CreateWorkDto, { type: 'poem', title: 'Test', sourceType: 'text', textContent: 'Poeme' })), []);
});

test('reference communautaire requise pour artiste, facultative pour visiteur', async () => {
  const input = { fullName: 'Test', email: artist.email, password: 'safe-password' };
  assert.ok((await validate(plainToInstance(CreateUserDto, { ...input, role: 'artist' }))).length > 0);
  assert.deepEqual(await validate(plainToInstance(CreateUserDto, { ...input, role: 'visitor' })), []);
});

test('DTO evenement impose un lien HTTP(S) pour un live et une adresse sur place', async () => {
  const input = { title: 'Test', city: 'Kinshasa', startsAt: '2026-10-10T12:00:00Z' };
  assert.ok((await validate(plainToInstance(CreateEventDto, { ...input, kind: 'online_live' }))).length > 0);
  assert.ok((await validate(plainToInstance(CreateEventDto, { ...input, kind: 'in_person' }))).length > 0);
  assert.deepEqual(await validate(plainToInstance(CreateEventDto, { ...input, kind: 'online_live', streamUrl: 'https://example.com/live' })), []);
});

test('limite auth par IP : 20 tentatives puis 429 et Retry-After', () => {
  const guard = new AuthRateLimitGuard();
  const headers = {};
  const context = { switchToHttp: () => ({ getRequest: () => ({ ip: 'synthetic-ip' }),
    getResponse: () => ({ setHeader: (key, value) => { headers[key] = value; } }) }) };
  for (let i = 0; i < 20; i++) assert.equal(guard.canActivate(context), true);
  assert.throws(() => guard.canActivate(context), error => error.getStatus() === 429);
  assert.ok(headers['Retry-After'] > 0);
});

test('la migration initiale refuse les bases existantes avant tout changement de schema', async () => {
  await assert.rejects(new InitialSchema1791244800000().up({
    hasTable: async name => name === 'works',
    query: () => assert.fail('aucune requete de mutation autorisee'),
  }), /base vide/);
});

test('les URLs medias tierces ne peuvent pas rendre public un upload local retire', async () => {
  const filename = 'af8d3d57-28f7-498e-808c-bb5827a6c4d5.mp3';
  assert.equal(localUploadName(`http://localhost:3001/uploads/${filename}`, config), filename);
  assert.equal(localUploadName(`https://example.invalid/uploads/${filename}`, config), null);
  const controller = new UploadsController({ find: async () => [{ fileUrl: `https://example.invalid/uploads/${filename}` }] }, config);
  await assert.rejects(controller.read(filename, {}), error => error.getStatus() === 404);
});

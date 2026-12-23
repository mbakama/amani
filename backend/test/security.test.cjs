const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const bcrypt = require('bcrypt');
const { ConfigService } = require('@nestjs/config');
const { plainToInstance } = require('class-transformer');
const { validate } = require('class-validator');
const { WorksService } = require('../dist/works/works.service');
const { UsersService } = require('../dist/users/users.service');
const { normalizePhone } = require('../dist/users/phone');
const { createSmsSender, exposesCode } = require('../dist/phone-verification/sms-sender');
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
  phone: '+243812345678', email: 'synthetic@example.invalid', verificationStatus: 'verified',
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
    assert.ok(!['passwordHash', 'passwordResetToken', 'passwordResetExpires', 'googleId', 'phone', 'email', 'verificationReference'].includes(key), key);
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
  // Comme en base : la relation user.works ne recharge pas l'artiste.
  const { artist: _artist, ...row } = work;
  const user = { ...artist, works: [row, { ...row, id: 'removed', moderationStatus: 'removed' },
    { ...row, id: 'flagged', moderationStatus: 'flagged' }] };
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

test('forgot-password : aucun jeton cree, demande signalee a l\'admin, reponse uniforme', async () => {
  const logs = [];
  const journal = { hasSince: async () => logs.length > 0, log: async entry => { logs.push(entry); } };
  const users = { findByIdentifier: async () => artist,
    setPasswordResetToken: () => assert.fail('une demande anonyme ne doit pas creer de jeton') };
  const auth = new AuthService(users, {}, config, journal);
  const response = await auth.forgotPassword(artist.phone);
  assert.deepEqual(Object.keys(response), ['message']);
  assert.deepEqual(await auth.forgotPassword(artist.phone), response);
  assert.deepEqual(logs.map(entry => [entry.type, entry.subjectUserId]), [['password_reset_requested', artist.id]]);
  for (const user of [null, { ...artist, role: 'admin' }]) {
    users.findByIdentifier = async () => user;
    assert.deepEqual(await auth.forgotPassword('0899999999'), response);
  }
  assert.equal(logs.length, 1);
});

test('lien de reset : jeton remis a l\'admin seulement, stocke hache, refuse pour un compte admin', async () => {
  let storedHash;
  const users = { findByIdentifier: async () => artist, setPasswordResetToken: async (_id, hash) => { storedHash = hash; } };
  const auth = new AuthService(users, {}, config, activity);
  const { path } = await auth.createResetLink({ identifier: artist.phone }, 'admin-id');
  const token = path.split('token=')[1];
  assert.match(token, /^[a-f0-9]{64}$/);
  assert.notEqual(storedHash, token);
  assert.notEqual(storedHash, crypto.createHash('sha256').update(token).digest('hex'));
  users.findByIdentifier = async () => ({ ...artist, role: 'admin' });
  await assert.rejects(auth.createResetLink({ identifier: artist.phone }, 'admin-id'), error => error.getStatus() === 400);
});

test('connexion : numero et mot de passe ; email seulement pour un compte sans numero', async () => {
  const passwordHash = await bcrypt.hash('motdepasse1', 4);
  // Reproduit select: false : le hash n'est lu que s'il est demande explicitement.
  let row = { ...artist, passwordHash };
  const repo = { createQueryBuilder: () => {
    let withHash = false, criteria;
    const query = { addSelect: field => { withHash = [field].flat().includes('user.passwordHash'); return query; },
      where: (_sql, params) => { criteria = params; return query; },
      getOne: async () => {
        const [key, value] = Object.entries(criteria)[0];
        return row[key] === value ? { ...row, passwordHash: withHash ? row.passwordHash : undefined } : null;
      } };
    return query;
  } };
  const auth = new AuthService(new UsersService(repo, activity), { sign: () => 'jwt' }, config, activity);
  const refused = error => error.getStatus() === 401;
  for (const phone of ['0812345678', '+243 812 345 678']) assert.equal((await auth.login(phone, 'motdepasse1')).accessToken, 'jwt');
  await assert.rejects(auth.login('0812345678', 'mauvais-mdp'), refused);
  await assert.rejects(auth.login('pas un numero', 'motdepasse1'), refused);
  await assert.rejects(auth.login(artist.email, 'motdepasse1'), /numero de telephone/);
  await assert.rejects(auth.login(artist.email, 'mauvais-mdp'), /incorrect/);
  row = { ...row, phone: null };
  assert.equal((await auth.login(artist.email, 'motdepasse1')).accessToken, 'jwt');
});

test('telephone : mobiles de RDC en E.164, autres numeros et saisies refuses', () => {
  for (const value of ['0812345678', '812345678', '243812345678', '00243812345678', '+243 812-345-678']) {
    assert.equal(normalizePhone(value), '+243812345678', value);
  }
  for (const value of ['', 'abc', '12', '0000000000', '0812345678abc', 'appelle 0812345678', '0812345678 ext 5',
    '08123456789012', '+999812345678', '+243111111111', '0122345678',
    '+250788123456', '+242066123456', '+33612345678', '0033612345678', 'a@example.com']) {
    assert.equal(normalizePhone(value), null, value);
  }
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
  users.findByPhone = async () => ({ ...artist, role: 'admin' });
  users.findByEmail = async () => null;
  assert.equal((await users.ensureBootstrapAdmin({ phone: artist.phone }, 'configured-password')).role, 'admin');
  users.findByPhone = async () => artist;
  await assert.rejects(users.ensureBootstrapAdmin({ phone: artist.phone }, 'configured-password'), error => error.getStatus() === 409);
});

test('bootstrap ajoute le numero a un ancien admin ; mot de passe remplace sur demande explicite', async () => {
  const users = new UsersService({ save: async user => user }, activity);
  const legacy = () => ({ ...artist, role: 'admin', phone: null });
  let admin = legacy();
  users.findByPhone = async () => null;
  users.findByEmail = async () => admin;
  await users.ensureBootstrapAdmin({ phone: '0812345678', email: artist.email }, 'configured-password');
  assert.equal(admin.phone, '+243812345678');
  assert.equal(admin.passwordHash, artist.passwordHash);
  admin = legacy();
  await users.ensureBootstrapAdmin({ email: artist.email }, 'configured-password', undefined, true);
  assert.ok(await bcrypt.compare('configured-password', admin.passwordHash));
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
  const input = { fullName: 'Test', phone: artist.phone, password: 'safe-password' };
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

test('SMS_PROVIDER : vide desactive, log interdit en production, inconnu refuse', () => {
  const sender = env => createSmsSender(new ConfigService(env));
  assert.equal(sender({}), null);
  assert.equal(typeof sender({ SMS_PROVIDER: 'log' }).send, 'function');
  assert.throws(() => sender({ SMS_PROVIDER: 'log', NODE_ENV: 'production' }), /interdit en production/);
  assert.throws(() => sender({ SMS_PROVIDER: 'inconnu' }), /inconnu/);
});

test('inscription : code consomme en dernier, compte cree seulement si le code est accepte', async () => {
  const consumed = [];
  let saved;
  const repo = { create: input => input, save: async input => { saved = input; return input; } };
  const verification = { enabled: true, consumeCode: async (phone, code) => {
    consumed.push(phone);
    if (code !== '123456') throw new Error('code refuse');
  } };
  const users = new UsersService(repo, activity, verification);
  users.findByPhone = async () => null;
  users.findByEmail = async () => artist;
  const dto = { phone: '0812345678', fullName: 'Test', password: 'safe-password' };
  await assert.rejects(users.create({ ...dto, email: artist.email, code: '123456' }), error => error.getStatus() === 409);
  assert.deepEqual(consumed, []);
  await assert.rejects(users.create({ ...dto, code: '000000' }), /code refuse/);
  assert.equal(saved, undefined);
  await users.create({ ...dto, code: '123456' });
  assert.ok(saved.phoneVerifiedAt instanceof Date);
  verification.enabled = false;
  await users.create(dto);
  assert.equal(saved.phoneVerifiedAt, null);
});

test('changer de numero sans fournisseur SMS annule sa verification', async () => {
  const row = { ...artist, phoneVerifiedAt: new Date() };
  const users = new UsersService({ findOne: async () => row, save: async user => user }, activity, {});
  users.findByPhone = async () => null;
  assert.ok((await users.updateProfile(artist.id, { phone: '0812345678' })).phoneVerifiedAt);
  assert.equal((await users.updateProfile(artist.id, { phone: '0823456789' })).phoneVerifiedAt, null);
});

test('SMS_EXPOSE_CODE : desactive par defaut, refuse en production et sans SMS_PROVIDER=log', () => {
  const exposed = env => exposesCode(new ConfigService(env));
  assert.equal(exposed({}), false);
  assert.equal(exposed({ SMS_PROVIDER: 'log' }), false);
  assert.equal(exposed({ SMS_PROVIDER: 'log', SMS_EXPOSE_CODE: 'false', NODE_ENV: 'production' }), false);
  assert.equal(exposed({ SMS_PROVIDER: 'log', SMS_EXPOSE_CODE: 'true' }), true);
  assert.throws(() => exposed({ SMS_PROVIDER: 'log', SMS_EXPOSE_CODE: 'true', NODE_ENV: 'production' }), /interdit en production/);
  assert.throws(() => exposed({ SMS_PROVIDER: 'autre', SMS_EXPOSE_CODE: 'true' }), /SMS_PROVIDER=log/);
  assert.throws(() => exposed({ SMS_EXPOSE_CODE: 'true' }), /SMS_PROVIDER=log/);
  assert.throws(() => exposed({ SMS_PROVIDER: 'log', SMS_EXPOSE_CODE: 'oui' }), /true ou false/);
});

test('changer de numero : code exige, consomme en dernier, ancien numero garde sinon', async () => {
  const consumed = [];
  let row, saved;
  const verification = { enabled: true, sendCode: async phone => ({ required: true, phone }),
    consumeCode: async (phone, code) => {
      consumed.push(phone);
      if (code !== '123456') throw new Error('code refuse');
    } };
  const users = new UsersService({ findOne: async () => ({ ...row }), save: async user => { saved = user; return user; } }, activity, verification);
  const other = { ...artist, id: 'autre', phone: '+243899999999', email: 'autre@example.invalid' };
  row = { ...artist, phoneVerifiedAt: null };
  users.findByPhone = async phone => [row, other].find(user => user.phone === phone) || null;
  users.findByEmail = async () => other;
  const update = dto => users.updateProfile(artist.id, dto);

  assert.deepEqual(await users.sendPhoneChangeCode(artist.id, '0823456789'), { required: true, phone: '+243823456789' });
  assert.deepEqual(await users.sendPhoneChangeCode(artist.id, artist.phone), { required: false });
  await assert.rejects(users.sendPhoneChangeCode(artist.id, other.phone), error => error.getStatus() === 409);
  await assert.rejects(users.sendPhoneChangeCode(artist.id, '+250788123456'), error => error.getStatus() === 400);

  await assert.rejects(update({ phone: '0823456789', email: other.email, code: '123456' }), error => error.getStatus() === 409);
  assert.deepEqual(consumed, []);
  await assert.rejects(update({ phone: '0823456789' }), /code refuse/);
  assert.equal(saved, undefined);
  await update({ phone: '0823456789', code: '123456' });
  assert.equal(saved.phone, '+243823456789');
  assert.ok(saved.phoneVerifiedAt instanceof Date);

  consumed.length = 0;
  await update({ phone: '0812345678', city: 'Goma' });
  assert.equal(saved.city, 'Goma');
  row = { ...row, phone: null };
  await assert.rejects(update({ phone: '0823456789' }), /code refuse/);
  assert.deepEqual(consumed, ['+243823456789']);
});

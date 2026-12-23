const test = require('node:test');
const assert = require('node:assert/strict');
const { Module, ValidationPipe } = require('@nestjs/common');
const { NestFactory } = require('@nestjs/core');
const { ConfigService } = require('@nestjs/config');
const { JwtModule, JwtService } = require('@nestjs/jwt');
const { PassportModule } = require('@nestjs/passport');
const { getRepositoryToken } = require('@nestjs/typeorm');
const { Work } = require('../dist/works/entities/work.entity');
const { WorksController } = require('../dist/works/works.controller');
const { UploadsController } = require('../dist/works/uploads.controller');
const { WorksService } = require('../dist/works/works.service');
const { UsersController } = require('../dist/users/users.controller');
const { UsersService } = require('../dist/users/users.service');
const { AuthController } = require('../dist/auth/auth.controller');
const { AuthService } = require('../dist/auth/auth.service');
const { JwtStrategy } = require('../dist/auth/strategies/jwt.strategy');
const { JwtAuthGuard } = require('../dist/auth/jwt-auth.guard');
const { AdminGuard } = require('../dist/auth/admin.guard');
const { ArtistGuard } = require('../dist/auth/artist.guard');
const { AuthRateLimitGuard } = require('../dist/auth/auth-rate-limit.guard');

test('HTTP : acces public filtre, comptes prives proteges, publication et moderation gardees', async () => {
  const secret = 'synthetic-jwt-secret-with-at-least-32-characters';
  const config = new ConfigService({ JWT_SECRET: secret });
  const ids = {
    artist: '2c2e3a84-f407-46a7-9b7b-2c663c5a6661',
    visitor: '2c2e3a84-f407-46a7-9b7b-2c663c5a6662',
    admin: '2c2e3a84-f407-46a7-9b7b-2c663c5a6663',
    pending: '2c2e3a84-f407-46a7-9b7b-2c663c5a6664',
    removed: '2c2e3a84-f407-46a7-9b7b-2c663c5a6665',
    published: '2c2e3a84-f407-46a7-9b7b-2c663c5a6666',
  };
  const users = Object.fromEntries(['artist', 'visitor', 'admin', 'pending'].map(role => [ids[role], {
    id: ids[role], fullName: role, role: role === 'pending' ? 'artist' : role,
    verificationStatus: role === 'pending' ? 'pending' : 'verified',
    email: `${role}@example.invalid`, verificationReference: 'PRIVATE_REFERENCE', passwordHash: 'PRIVATE_HASH',
  }]));
  const works = ['published', 'removed'].map(status => ({ id: ids[status], title: status, type: 'music',
    sourceType: 'file', fileUrl: 'http://localhost:3001/uploads/2c2e3a84-f407-46a7-9b7b-2c663c5a6665.mp3',
    moderationStatus: status, artist: users[ids.artist] }));
  const activity = { log: async () => {} };
  const userService = new UsersService({ findOne: async ({ where, relations }) => users[where.id] ? {
    ...users[where.id], ...(relations ? { works } : {}),
  } : null }, activity);
  const repo = {
    find: async ({ where }) => works.filter(work => !where.moderationStatus || work.moderationStatus === where.moderationStatus),
    findOne: async ({ where }) => works.find(work => work.id === where.id) || null,
    create: input => ({ id: 'synthetic-new-work', ...input }), save: async input => input,
    increment: async criteria => ({ affected: works.some(work => work.id === criteria.id && work.moderationStatus === criteria.moderationStatus) ? 1 : 0 }),
  };
  const workService = new WorksService(repo, config, activity);
  const authService = new AuthService({}, {}, config, { assertConfigured: () => {
    const { ServiceUnavailableException } = require('@nestjs/common'); throw new ServiceUnavailableException('SMTP indisponible');
  } });
  class TestModule {}
  Module({
    imports: [PassportModule, JwtModule.register({ secret })],
    controllers: [WorksController, UsersController, AuthController, UploadsController],
    providers: [
      { provide: UsersService, useValue: userService }, { provide: WorksService, useValue: workService },
      { provide: AuthService, useValue: authService }, { provide: ConfigService, useValue: config },
      { provide: getRepositoryToken(Work), useValue: repo },
      JwtStrategy, JwtAuthGuard, AdminGuard, ArtistGuard, AuthRateLimitGuard,
    ],
  })(TestModule);
  const app = await NestFactory.create(TestModule, { logger: false });
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
  await app.listen(0, '127.0.0.1');
  try {
    const base = await app.getUrl();
    const jwt = new JwtService({ secret });
    const request = (path, role, body, method) => fetch(`${base}${path}`, {
      method: method || (body ? 'POST' : 'GET'),
      headers: { ...(role ? { Authorization: `Bearer ${jwt.sign({ sub: ids[role] })}` } : {}),
        ...(body ? { 'Content-Type': 'application/json' } : {}) },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
    const publicResponse = await request('/works');
    assert.equal(publicResponse.status, 200);
    const publicBody = await publicResponse.text();
    assert.ok(!publicBody.includes('PRIVATE_'));
    assert.ok(!publicBody.includes('@example.invalid'));
    const profile = await (await request(`/users/${ids.artist}`)).json();
    assert.equal(profile.works.length, 1);
    assert.ok(!('email' in profile));
    assert.equal((await request('/users/me')).status, 401);
    const ownResponse = await request('/users/me', 'artist');
    assert.equal(ownResponse.headers.get('cache-control'), 'no-store');
    const own = await ownResponse.json();
    assert.equal(own.email, users[ids.artist].email);
    assert.equal(own.works.length, 2);
    assert.equal((await request(`/works/${ids.removed}`)).status, 404);
    assert.equal((await request(`/works/${ids.removed}/play`, null, {}, 'POST')).status, 404);
    const content = { type: 'poem', sourceType: 'text', title: 'Test', textContent: 'Test' };
    assert.equal((await request('/works', null, content)).status, 401);
    assert.equal((await request('/works', 'visitor', content)).status, 403);
    assert.equal((await request('/works', 'pending', content)).status, 403);
    assert.equal((await request('/works', 'artist', content)).status, 201);
    assert.equal((await request('/works', 'artist', { type: 'music', sourceType: 'file', title: 'Vide' })).status, 400);
    assert.equal((await request(`/works/${ids.published}/feature`, 'visitor', { isFeatured: true }, 'PATCH')).status, 403);
    assert.equal((await request(`/works/${ids.published}/feature`, 'admin', { isFeatured: 'false' }, 'PATCH')).status, 400);
    assert.equal((await request('/auth/forgot-password', null, { email: 'test@example.invalid' })).status, 503);
    assert.equal((await request('/auth/reset-password', null, { token: 'old', password: 'short' })).status, 400);
  } finally {
    await app.close();
  }
});

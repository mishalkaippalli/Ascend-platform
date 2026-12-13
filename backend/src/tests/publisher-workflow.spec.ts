import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { test } from 'node:test';
import { GetObjectCommand, S3Client } from '@aws-sdk/client-s3';
import type { RequestHandler } from 'express';
import mongoose from 'mongoose';
import { Publisher } from '../models/publisher/publisher.model';
import { StorageCleanupTask } from '../models/storage/storage-cleanup-task.model';
import { User } from '../models/user/user.model';
import { S3StorageService } from '../services/storage/S3StorageService';
import { UserRole } from '../types/auth.types';
import {
  PublisherType,
  PublisherVerificationStatus,
} from '../types/publisher.types';
import { MAX_REGISTRATION_DOCUMENT_SIZE } from '../validators/publisher.validator';

const testMongoUri = process.env.PUBLISHER_TEST_MONGO_URI;

test('private object retrieval reads matching content directly from S3', async (context) => {
  const client = new S3Client({ region: 'ap-southeast-2' });
  const bucket = 'ascend-test-bucket';
  const storage = new S3StorageService(client, bucket, `https://${bucket}.example.com`);
  const key = 'publishers/test/private/registration/test-document';
  const contentType = 'application/pdf';
  const body = Buffer.from('%PDF-1.7');
  const signal = new AbortController().signal;
  const readBody = context.mock.fn(async () => body);
  context.mock.method(client, 'send', async (command: unknown) => {
    assert.ok(command instanceof GetObjectCommand);
    assert.deepEqual(command.input, { Bucket: bucket, Key: key });
    return {
      Body: { transformToByteArray: readBody },
      ContentType: contentType,
      ContentLength: body.length,
    };
  });

  assert.equal(await storage.readPrivateObject(
    key, { contentType, sizeBytes: body.length + 1 }, signal,
  ), null);
  assert.equal(readBody.mock.callCount(), 0);
  assert.deepEqual(await storage.readPrivateObject(
    key, { contentType, sizeBytes: body.length }, signal,
  ), body);
  assert.equal(readBody.mock.callCount(), 1);
});

test(
  'publisher registration, reviews, reapplication, and access control',
  { skip: !testMongoUri },
  async (context) => {
    Object.assign(process.env, {
      ACCESS_TOKEN_SECRET: 'integration-test-access-secret',
      REFRESH_TOKEN_SECRET: 'integration-test-refresh-secret',
      REDIS_URL: 'redis://127.0.0.1:6379',
      SMTP_USER: 'test@example.com',
      SMTP_APP_PASSWORD: 'integration-test-password',
      AWS_S3_BUCKET: 'test-bucket',
      LOG_LEVEL: 'silent',
    });

    const { RedisOtpService } =
      await import('../services/auth/redis-otp.service');
    const { NodemailerEmailService } =
      await import('../services/auth/nodemailer-email.service');
    const { JwtTokenService } =
      await import('../services/auth/jwt-token.service');
    const { createApp } = await import('../app');
    const { createAuthRouter } = await import('../routes/auth.routes');
    const { createPublisherRouter } = await import('../routes/publisher.routes');
    const { StorageCleanupService } =
      await import('../services/storage/storage-cleanup.service');
    const { StorageCleanupTaskRepository } =
      await import('../repositories/storage/storage-cleanup-task.repository');
    const allowRequest: RequestHandler = (_req, _res, next) => next();
    const limiters = {
      byIp: allowRequest,
      byIpAndEmail: allowRequest,
      forgotPasswordByIp: allowRequest,
      verifyResetOtpByIp: allowRequest,
      resetPasswordByIp: allowRequest,
      verifyEmailOtpByIp: allowRequest,
      signupByIp: allowRequest,
      refreshByIp: allowRequest,
    };
    const publisherRouter = createPublisherRouter(allowRequest);
    const app = createApp(createAuthRouter(limiters), publisherRouter);
    const objects = new Map<
      string,
      { contentLength: number; contentType: string; body: Buffer }
    >();
    let failUpload = false;
    let failEmail = false;
    context.mock.method(
      S3StorageService.prototype,
      'uploadPrivateObject',
      async (key: string, contentType: string, body: Buffer) => {
        assert.match(key, /^publishers\/[^/]+\/private\/registration\/[^/]+$/);
        if (failUpload) throw new Error('Upload unavailable');
        objects.set(key, { contentLength: body.length, contentType, body });
      },
    );
    context.mock.method(
      S3StorageService.prototype,
      'getObjectMetadata',
      async (key: string) => objects.get(key) ?? null,
    );
    context.mock.method(
      S3StorageService.prototype,
      'readPrivateObject',
      async (key: string, expected: { contentType: string; sizeBytes: number }) => {
        const object = objects.get(key);
        return object?.contentLength === expected.sizeBytes &&
          object.contentType === expected.contentType ? object.body : null;
      },
    );
    context.mock.method(
      S3StorageService.prototype,
      'generateDownloadUrl',
      async () => { throw new Error('Registration previews must not sign S3 URLs'); },
    );
    context.mock.method(
      S3StorageService.prototype,
      'deleteObjects',
      async (keys: string[]) => {
        keys.forEach((key) => objects.delete(key));
        return { deletedKeys: keys, errors: [] };
      },
    );
    context.mock.method(
      RedisOtpService.prototype,
      'generateAndStore',
      async () => '123456',
    );
    context.mock.method(
      RedisOtpService.prototype,
      'acquireResendCooldown',
      async () => true,
    );
    context.mock.method(
      RedisOtpService.prototype,
      'verify',
      async (_identifier: string, _purpose: string, otp: string) =>
        otp === '123456',
    );
    context.mock.method(
      NodemailerEmailService.prototype,
      'sendOtp',
      async () => {
        if (failEmail) throw new Error('Email unavailable');
      },
    );

    // The integration suite uses a fresh database even if the URI includes a database name.
    await mongoose.connect(testMongoUri!, {
      dbName: `test_${randomUUID().replaceAll('-', '')}`,
    });
    context.after(async () => {
      await mongoose.connection.dropDatabase();
      await mongoose.disconnect();
    });
    await Promise.all([
      User.init(),
      Publisher.init(),
      StorageCleanupTask.init(),
    ]);

    const server = app.listen(0, '127.0.0.1');
    context.after(() => {
      server.close();
    });
    await once(server, 'listening');
    const address = server.address();
    assert.ok(address && typeof address !== 'string');
    const base = `http://127.0.0.1:${address.port}/api`;

    async function request(
      path: string,
      status: number,
      options?: RequestInit,
    ) {
      const response = await fetch(base + path, options);
      const body = await response.json();
      assert.equal(
        response.status,
        status,
        `${options?.method ?? 'GET'} ${path} ${JSON.stringify(body)}`,
      );
      return { body, data: body.data, headers: response.headers };
    }

    async function readDocument(path: string, headers: HeadersInit, file: File) {
      const response = await fetch(base + path, {
        headers: { ...headers, Origin: 'http://localhost:5173' },
      });
      assert.equal(response.status, 200);
      assert.equal(response.headers.get('cache-control'), 'private, no-store');
      assert.equal(response.headers.get('content-disposition'), 'inline');
      assert.equal(response.headers.get('content-type'), file.type);
      assert.equal(response.headers.get('access-control-expose-headers'), 'X-Document-Id');
      assert.deepEqual(await response.bytes(), new Uint8Array(await file.arrayBuffer()));
      const documentId = response.headers.get('x-document-id');
      assert.ok(documentId);
      return { documentId };
    }

    function json(method: string, body: unknown, token?: string): RequestInit {
      return {
        method,
        headers: {
          'Content-Type': 'application/json',
          ...(token && { Authorization: `Bearer ${token}` }),
        },
        body: JSON.stringify(body),
      };
    }

    const signupPath = '/publishers/signup';
    const profilePath = '/publishers/me';
    const submitPath = '/publishers/me/verification/resubmit';
    const password = 'test-only-password';
    const pdf = new File(['%PDF-1.7\n'], 'registration.pdf', {
      type: 'application/pdf',
    });
    const png = new File(
      [new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])],
      'enregistrement-é.png',
      { type: 'image/png' },
    );
    const admin = await User.create({
      name: 'Test Admin',
      email: 'admin@example.com',
      password,
      role: UserRole.ADMIN,
    });
    const adminToken = new JwtTokenService().generateAccessToken({
      sub: admin.id,
      role: UserRole.ADMIN,
    });
    const adminHeaders = { Authorization: `Bearer ${adminToken}` };

    function signup(
      email: string,
      type = PublisherType.INDIVIDUAL,
      document?: File,
    ): RequestInit {
      const body = new FormData();
      body.set('name', 'Test Publisher');
      body.set('email', email);
      body.set('password', password);
      body.set('publisherType', type);
      if (type === PublisherType.ORGANIZATION)
        body.set('organizationName', 'Test Press');
      if (document) body.set('registrationDocument', document);
      return { method: 'POST', body };
    }

    async function login(email: string) {
      await request(
        '/auth/verify-otp',
        200,
        json('POST', { email, otp: '123456' }),
      );
      const result = await request(
        '/auth/login',
        200,
        json('POST', { email, password }),
      );
      return {
        headers: { Authorization: `Bearer ${result.data.accessToken}` },
        refreshCookie: result.headers.get('set-cookie')?.split(';')[0] ?? '',
      };
    }

    const blockedAccountResponse = {
      success: false,
      message: 'Your account is blocked. Contact support for help.',
      errors: { code: 'ACCOUNT_BLOCKED' },
    };

    const learnerEmail = 'learner@example.com';
    await request(
      '/auth/signup',
      201,
      json('POST', { name: 'Test Learner', email: learnerEmail, password }),
    );
    const learnerSession = await login(learnerEmail);
    const learner = await User.findOne({ email: learnerEmail }).orFail();
    const learnerDetailsPath = `/admin/users/${learner.id}`;
    const learnerAccountPath = `${learnerDetailsPath}/account-status`;
    await request('/users/me', 200, { headers: learnerSession.headers });
    await request(learnerDetailsPath, 401);
    await request(learnerDetailsPath, 403, { headers: learnerSession.headers });
    await request('/admin/users/invalid-id', 400, { headers: adminHeaders });
    await request(`/admin/users/${admin.id}`, 404, { headers: adminHeaders });
    await request(learnerAccountPath, 401, json('PATCH', { isActive: false }));
    await request(learnerAccountPath, 403, {
      method: 'PATCH',
      headers: { ...learnerSession.headers, 'Content-Type': 'application/json' },
      body: JSON.stringify({ isActive: false }),
    });
    await request(
      learnerAccountPath,
      400,
      json('PATCH', { isActive: 'false' }, adminToken),
    );
    await request(
      `/admin/users/${admin.id}/account-status`,
      404,
      json('PATCH', { isActive: false }, adminToken),
    );
    const learnerBlocked = await request(
      learnerAccountPath,
      200,
      json('PATCH', { isActive: false }, adminToken),
    );
    assert.deepEqual(learnerBlocked.data, { id: learner.id, isActive: false });
    const savedBlockDate = (await User.findById(learner.id).orFail()).deactivatedAt;
    assert.ok(savedBlockDate);
    const blockedDetails = await request(learnerDetailsPath, 200, {
      headers: adminHeaders,
    });
    assert.deepEqual(blockedDetails.data, {
      id: learner.id,
      name: 'Test Learner',
      email: learnerEmail,
      emailVerified: true,
      isActive: false,
      createdAt: learner.createdAt.toISOString(),
      deactivatedAt: savedBlockDate.toISOString(),
    });

    const blockedLearner = await request('/users/me', 403, {
      headers: learnerSession.headers,
    });
    assert.deepEqual(blockedLearner.body, blockedAccountResponse);

    const blockedLearnerRefresh = await request('/auth/refresh', 403, {
      method: 'POST',
      headers: { Cookie: learnerSession.refreshCookie },
    });
    assert.deepEqual(blockedLearnerRefresh.body, blockedAccountResponse);
    assert.equal(blockedLearnerRefresh.headers.get('set-cookie'), null);

    const learnerUnblocked = await request(
      learnerAccountPath,
      200,
      json('PATCH', { isActive: true }, adminToken),
    );
    assert.deepEqual(learnerUnblocked.data, { id: learner.id, isActive: true });
    const activeDetails = await request(learnerDetailsPath, 200, {
      headers: adminHeaders,
    });
    assert.equal(activeDetails.data.isActive, true);
    assert.equal(activeDetails.data.deactivatedAt, null);
    await request('/users/me', 200, { headers: learnerSession.headers });
    await request('/auth/refresh', 200, {
      method: 'POST',
      headers: { Cookie: learnerSession.refreshCookie },
    });

    const individualEmail = 'individual@example.com';
    await request(signupPath, 400, signup(individualEmail));
    await request(
      signupPath,
      400,
      signup(
        individualEmail,
        PublisherType.INDIVIDUAL,
        new File(['invalid'], 'fake.pdf', { type: 'application/pdf' }),
      ),
    );
    const oversized = new File(
      [Buffer.from('%PDF-'), Buffer.alloc(MAX_REGISTRATION_DOCUMENT_SIZE)],
      'large.pdf',
      { type: 'application/pdf' },
    );
    await request(
      signupPath,
      400,
      signup(individualEmail, PublisherType.INDIVIDUAL, oversized),
    );
    failUpload = true;
    await request(
      signupPath,
      500,
      signup(individualEmail, PublisherType.INDIVIDUAL, pdf),
    );
    assert.equal(await User.countDocuments({ email: individualEmail }), 0);
    assert.equal(await Publisher.countDocuments(), 0);
    failUpload = false;
    failEmail = true;
    const { data: individual } = await request(
      signupPath,
      201,
      signup(individualEmail, PublisherType.INDIVIDUAL, pdf),
    );
    assert.equal(individual.otpSent, false);
    failEmail = false;
    await request(
      '/auth/resend-otp',
      200,
      json('POST', { email: individualEmail, purpose: 'email_verification' }),
    );
    const publisherSession = await login(individualEmail);
    await request(`/admin/users/${individual.userId}`, 404, {
      headers: adminHeaders,
    });
    await request(
      `/admin/users/${individual.userId}/account-status`,
      404,
      json('PATCH', { isActive: false }, adminToken),
    );
    await request('/admin/users', 401);
    await request('/admin/users', 403, { headers: publisherSession.headers });
    await request('/admin/users', 403, { headers: learnerSession.headers });
    await request('/admin/users?limit=51', 400, { headers: adminHeaders });

    const adminUsers = await request('/admin/users', 200, {
      headers: adminHeaders,
    });
    assert.deepEqual(adminUsers.data, {
      users: [
        {
          id: learner.id,
          name: 'Test Learner',
          email: learnerEmail,
          emailVerified: true,
          isActive: true,
          createdAt: learner.createdAt.toISOString(),
        },
      ],
      pagination: { page: 1, limit: 10, total: 1, totalPages: 1 },
    });
    const filteredUsers = await request(
      '/admin/users?search=LEARNER&accountStatus=blocked',
      200,
      { headers: adminHeaders },
    );
    assert.deepEqual(filteredUsers.data, {
      users: [],
      pagination: { page: 1, limit: 10, total: 0, totalPages: 0 },
    });

    const adminPath = `/admin/publishers/${individual.publisherId}`;
    const documentPath = `${adminPath}/registration-document`;
    const { data: pending } = await request('/admin/publishers/pending', 200, {
      headers: adminHeaders,
    });
    assert.equal(pending[0]._id, individual.publisherId);
    assert.equal(
      pending[0].registrationDocument.originalFilename,
      'registration.pdf',
    );
    assert.equal(pending[0].registrationDocument.key, undefined);

    await request(adminPath, 401);
    await request(adminPath, 403, { headers: publisherSession.headers });
    await request('/admin/publishers/invalid-id', 400, { headers: adminHeaders });
    await request(`/admin/publishers/${admin.id}`, 404, { headers: adminHeaders });
    const publisherDetails = await request(adminPath, 200, {
      headers: adminHeaders,
    });
    assert.equal(publisherDetails.data.id, individual.publisherId);
    assert.equal(publisherDetails.data.user.email, individualEmail);
    assert.equal(publisherDetails.data.user.isActive, true);
    assert.equal(publisherDetails.data.user.password, undefined);
    assert.equal(publisherDetails.data.verification.status, 'pending');
    assert.deepEqual(
      publisherDetails.data.registrationDocument,
      pending[0].registrationDocument,
    );

    await request(documentPath, 401);
    await request('/publishers/me/registration-document', 401);
    await request(documentPath, 403, { headers: publisherSession.headers });
    const firstDocument = await readDocument(documentPath, adminHeaders, pdf);
    const ownerDocument = await readDocument(
      '/publishers/me/registration-document', publisherSession.headers, pdf,
    );
    assert.equal(ownerDocument.documentId, firstDocument.documentId);
    await request(
      `${adminPath}/approve`,
      400,
      json('PATCH', { documentId: firstDocument.documentId }, adminToken),
    );
    await request(
      `${adminPath}/reject`,
      200,
      json(
        'PATCH',
        {
          reason: 'Upload a clearer copy',
          documentId: firstDocument.documentId,
        },
        adminToken,
      ),
    );

    function resubmit(organizationName: string): RequestInit {
      const body = new FormData();
      body.set('publisherType', 'organization');
      body.set('organizationName', organizationName);
      body.set('registrationDocument', pdf);
      return { method: 'POST', headers: publisherSession.headers, body };
    }

    failUpload = true;
    await request(submitPath, 500, resubmit('Failed Press'));
    const { data: rejected } = await request(profilePath, 200, {
      headers: publisherSession.headers,
    });
    assert.equal(
      rejected.publisher.verification.reason,
      'Upload a clearer copy',
    );
    assert.equal(
      rejected.publisher.registrationDocument.id,
      firstDocument.documentId,
    );
    failUpload = false;
    const submissions = await Promise.all([
      fetch(base + submitPath, resubmit('First Press')),
      fetch(base + submitPath, resubmit('Second Press')),
    ]);
    assert.deepEqual(
      submissions.map(({ status }) => status).sort(),
      [200, 409],
    );
    const { data: profile } = await request(profilePath, 200, {
      headers: publisherSession.headers,
    });
    assert.deepEqual(profile.publisher.verification, { status: 'pending' });
    assert.equal(profile.publisher.publisherType, 'organization');
    assert.notEqual(
      profile.publisher.registrationDocument.id,
      firstDocument.documentId,
    );
    await request(submitPath, 409, resubmit('Pending Press'));
    await request(
      `${adminPath}/approve`,
      409,
      json(
        'PATCH',
        { documentId: firstDocument.documentId, documentReviewed: true },
        adminToken,
      ),
    );

    const currentDocument = profile.publisher.registrationDocument.id;
    const publisher = await Publisher.findById(individual.publisherId).orFail();
    const savedObject = publisher.registrationDocument!;
    const storageMetadata = objects.get(savedObject.key)!;
    objects.delete(savedObject.key);
    await request(documentPath, 404, { headers: adminHeaders });
    await request(
      `${adminPath}/approve`,
      409,
      json(
        'PATCH',
        { documentId: currentDocument, documentReviewed: true },
        adminToken,
      ),
    );
    objects.set(savedObject.key, storageMetadata);
    await request(
      `${adminPath}/approve`,
      200,
      json(
        'PATCH',
        { documentId: currentDocument, documentReviewed: true },
        adminToken,
      ),
    );
    await request(submitPath, 409, resubmit('Approved Press'));

    const accountPath = `${adminPath}/account-status`;
    assert.equal(
      (
        await request(
          accountPath,
          200,
          json('PATCH', { isActive: false }, adminToken),
        )
      ).data.isActive,
      false,
    );
    assert.ok((await User.findById(individual.userId).orFail()).deactivatedAt);
    const blockedPublisher = await request(profilePath, 403, {
      headers: publisherSession.headers,
    });
    assert.deepEqual(blockedPublisher.body, blockedAccountResponse);
    const blockedPublisherDocument = await request(
      '/publishers/me/registration-document',
      403,
      { headers: publisherSession.headers },
    );
    assert.deepEqual(blockedPublisherDocument.body, blockedAccountResponse);
    const blockedPublisherRefresh = await request('/auth/refresh', 403, {
      method: 'POST',
      headers: { Cookie: publisherSession.refreshCookie },
    });
    assert.deepEqual(blockedPublisherRefresh.body, blockedAccountResponse);
    assert.equal(blockedPublisherRefresh.headers.get('set-cookie'), null);
    const blockedLogin = await request(
      '/auth/login',
      403,
      json('POST', { email: individualEmail, password }),
    );
    assert.deepEqual(blockedLogin.body, blockedAccountResponse);
    assert.equal(blockedLogin.headers.get('set-cookie'), null);

    const wrongPassword = await request(
      '/auth/login',
      401,
      json('POST', { email: individualEmail, password: 'wrong-password' }),
    );
    assert.deepEqual(wrongPassword.body, {
      success: false,
      message: 'Invalid email or password',
    });
    assert.equal(wrongPassword.headers.get('set-cookie'), null);

    await request(
      accountPath,
      200,
      json('PATCH', { isActive: true }, adminToken),
    );
    assert.equal(
      (await User.findById(individual.userId).orFail()).deactivatedAt,
      null,
    );
    const { data: unblocked } = await request(profilePath, 200, {
      headers: publisherSession.headers,
    });
    assert.equal(unblocked.publisher.verification.status, 'approved');
    await request('/auth/refresh', 200, {
      method: 'POST',
      headers: { Cookie: publisherSession.refreshCookie },
    });

    const orgEmail = 'organization@example.com';
    const { data: organization } = await request(
      signupPath,
      201,
      signup(orgEmail, PublisherType.ORGANIZATION, png),
    );
    assert.equal(organization.organizationName, 'Test Press');
    const orgSession = await login(orgEmail);
    const { data: orgProfile } = await request(profilePath, 200, {
      headers: orgSession.headers,
    });
    assert.equal(
      orgProfile.publisher.registrationDocument.originalFilename,
      png.name,
    );
    const orgPath = `/admin/publishers/${organization.publisherId}`;
    const orgDocument = await readDocument(
      `${orgPath}/registration-document`, adminHeaders, png,
    );
    await request(
      `${orgPath}/approve`,
      200,
      json(
        'PATCH',
        { documentId: orgDocument.documentId, documentReviewed: true },
        adminToken,
      ),
    );
    assert.equal(
      (await request(profilePath, 200, { headers: orgSession.headers })).data
        .publisher.verification.status,
      'approved',
    );

    const legacyUser = await User.create({
      name: 'Legacy Publisher',
      email: 'legacy@example.com',
      password,
      role: UserRole.PUBLISHER,
    });
    const legacy = await Publisher.create({
      userId: legacyUser._id,
      publisherType: PublisherType.INDIVIDUAL,
    });
    const legacyToken = new JwtTokenService().generateAccessToken({
      sub: legacyUser.id,
      role: UserRole.PUBLISHER,
    });
    await request(
      `/admin/publishers/${legacy.id}/approve`,
      409,
      json(
        'PATCH',
        { documentId: currentDocument, documentReviewed: true },
        adminToken,
      ),
    );
    const legacyForm = resubmit('Legacy Press');
    legacyForm.headers = { Authorization: `Bearer ${legacyToken}` };
    await request(submitPath, 200, legacyForm);
    await Publisher.updateOne(
      { _id: legacy._id },
      {
        $set: { 'verification.status': PublisherVerificationStatus.APPROVED },
        $unset: { registrationDocument: 1 },
      },
    );
    const { data: legacyProfile } = await request(profilePath, 200, {
      headers: legacyForm.headers,
    });
    assert.equal(legacyProfile.publisher.verification.status, 'approved');
    assert.equal(legacyProfile.publisher.registrationDocument, undefined);

    const cleanup = new StorageCleanupService(
      new StorageCleanupTaskRepository(),
      Object.create(S3StorageService.prototype) as S3StorageService,
    );
    await StorageCleanupTask.updateMany({}, { nextAttemptAt: new Date(0) });
    await cleanup.processBatch();
    assert.ok(objects.has(savedObject.key));
    assert.equal(
      [...objects.keys()].some((key) => key.endsWith(firstDocument.documentId)),
      false,
    );
    assert.equal(
      [...objects.keys()].filter((key) =>
        key.startsWith(`publishers/${individual.publisherId}/`),
      ).length,
      1,
    );
  },
);

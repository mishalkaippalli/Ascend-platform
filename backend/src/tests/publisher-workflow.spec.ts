import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { test } from 'node:test';
import { S3Client } from '@aws-sdk/client-s3';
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

test('registration document URL is signed for inline viewing for one minute', async () => {
  const client = new S3Client({
    region: 'ap-southeast-2',
    credentials: { accessKeyId: 'test-key', secretAccessKey: 'test-secret' },
  });
  const bucket = 'ascend-test-bucket';
  const storage = new S3StorageService(
    client,
    bucket,
    `https://${bucket}.example.com`,
  );
  const key = 'publishers/test/private/registration/test-document';
  const disposition = 'inline; filename="publisher-registration.pdf"';
  const url = new URL(await storage.generateDownloadUrl(key, 60, disposition));
  assert.equal(url.pathname, `/${key}`);
  assert.equal(url.searchParams.get('X-Amz-Expires'), '60');
  assert.ok(url.searchParams.get('X-Amz-Signature'));
  assert.equal(
    url.searchParams.get('response-content-disposition'),
    disposition,
  );
  assert.equal(
    url.searchParams.get('response-cache-control'),
    'private, no-store',
  );
  assert.throws(() => storage.getPublicAssetUrl(key));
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
    const { default: app } = await import('../app');
    const { StorageCleanupService } =
      await import('../services/storage/storage-cleanup.service');
    const { StorageCleanupTaskRepository } =
      await import('../repositories/storage/storage-cleanup-task.repository');
    const objects = new Map<
      string,
      { contentLength: number; contentType: string }
    >();
    let failUpload = false;
    let failEmail = false;
    context.mock.method(
      S3StorageService.prototype,
      'uploadPrivateObject',
      async (key: string, contentType: string, body: Buffer) => {
        assert.match(key, /^publishers\/[^/]+\/private\/registration\/[^/]+$/);
        if (failUpload) throw new Error('Upload unavailable');
        objects.set(key, { contentLength: body.length, contentType });
      },
    );
    context.mock.method(
      S3StorageService.prototype,
      'getObjectMetadata',
      async (key: string) => objects.get(key) ?? null,
    );
    context.mock.method(
      S3StorageService.prototype,
      'generateDownloadUrl',
      async (key: string, expiresIn: number, disposition: string) => {
        assert.equal(expiresIn, 60);
        assert.match(
          disposition,
          /^inline; filename="publisher-registration\.(pdf|jpg|png)"$/,
        );
        return `https://storage.example.com/${key}`;
      },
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
      dbName: `ascend_publisher_test_${randomUUID().replaceAll('-', '')}`,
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
      return { data: body.data, headers: response.headers };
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
    const password = 'test-password';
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

    await request(documentPath, 401);
    await request(documentPath, 403, { headers: publisherSession.headers });
    const { data: firstDocument, headers: documentHeaders } = await request(
      documentPath,
      200,
      { headers: adminHeaders },
    );
    assert.equal(documentHeaders.get('cache-control'), 'private, no-store');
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
    await request(profilePath, 403, { headers: publisherSession.headers });
    await request('/auth/refresh', 403, {
      method: 'POST',
      headers: { Cookie: publisherSession.refreshCookie },
    });
    await request(
      '/auth/login',
      403,
      json('POST', { email: individualEmail, password }),
    );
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
    const { data: orgDocument } = await request(
      `${orgPath}/registration-document`,
      200,
      { headers: adminHeaders },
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

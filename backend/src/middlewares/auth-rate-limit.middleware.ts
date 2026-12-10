import type { RequestHandler } from 'express';
import { rateLimit, type Options } from 'express-rate-limit';
import { RedisStore, type RedisReply } from 'rate-limit-redis';

import type { redisClient } from '../config/redis';
import { TooManyRequestsError } from '../errors/too-many-requests.error';

interface AuthRateLimitRule {
  name: string;
  windowMs: number;
  limit: number;
  keyGenerator?: Options['keyGenerator'];
}

export function createAuthRateLimiter(
  redis: Pick<typeof redisClient, 'sendCommand'>,
  { name, windowMs, limit, keyGenerator }: AuthRateLimitRule,
): RequestHandler {
  return rateLimit({
    windowMs,
    limit,
    ...(keyGenerator ? { keyGenerator } : {}),
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    store: new RedisStore({
      prefix: `auth-rate-limit:${name}:`,
      sendCommand: (...args: string[]) => redis.sendCommand<RedisReply>(args),
    }),
    handler: (_req, _res, next) => {
      next(new TooManyRequestsError('Too many requests. Try again later.'));
    },
  });
}

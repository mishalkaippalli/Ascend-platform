import { existsSync } from 'node:fs';
import { relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Request, Response, NextFunction } from 'express';

import { AccountBlockedError } from '../errors/account-blocked.error.js';
import { AppError } from '../errors/app-error.js';
import { logger } from '../config/logger.js';
import { HttpStatusCode } from '../constants/http-status-code.js';
import { AUTH_MESSAGES } from '../constants/messages.js';
import { sendErrorResponse } from '../utils/api-response.util.js';

const backendDirectory = fileURLToPath(new URL('../../', import.meta.url));
const stackFrameLocation =
  /^\s*at (?:.*? \()?((?:file:\/\/|[A-Za-z]:[/\\]|\/).+?):(\d{1,7}):(\d{1,5})\)?$/;
const backendCodePath =
  /^(?:src|dist)\/(?:[\w-][\w.-]*\/)*[\w-][\w.-]*\.(?:ts|js)$/;

// Only approved messages go into the logs.
const safeErrorMessages = new Set<string>([
  AUTH_MESSAGES.INVALID_CREDENTIALS,
  'Invalid request data',
  'Invalid query parameters',
]);

// Keep backend file locations from the stack for safe debugging.
function getSafeStackFrames(error: unknown): string[] {
  if (!(error instanceof Error)) return [];

  try {
    if (typeof error.stack !== 'string') return [];

    // Skip the entire error message, including any embedded line breaks.
    const stack = error.stack.replaceAll('\r\n', '\n');
    const heading = Error.prototype.toString
      .call(error)
      .replaceAll('\r\n', '\n');
    if (!stack.startsWith(heading + '\n')) return [];

    const frames: string[] = [];
    for (const line of stack.slice(heading.length + 1).split('\n')) {
      const match = stackFrameLocation.exec(line);
      if (!match) continue;

      const [, location, lineNumber, columnNumber] = match;
      if (!location || !lineNumber || !columnNumber) continue;

      const filePath = location.startsWith('file://')
        ? fileURLToPath(location)
        : location;
      const codePath = relative(backendDirectory, filePath)
        .split(sep)
        .join('/');
      if (!backendCodePath.test(codePath) || !existsSync(filePath)) continue;

      frames.push(codePath + ':' + lineNumber + ':' + columnNumber);
      if (frames.length === 5) break;
    }
    return frames;
  } catch {
    // A malformed stack should never prevent the error response.
    return [];
  }
}

export const errorMiddleware = (
  error: unknown,
  req: Request,
  res: Response,
  _next: NextFunction,
): void => {
  // Log the endpoint pattern without request IDs or query strings.
  const routePath: unknown = req.route?.path;
  const routeBasePath: unknown = res.locals.routeBasePath;
  const prefix = typeof routeBasePath === 'string' ? routeBasePath : '';
  const endpoint =
    typeof routePath === 'string' ? `${prefix}${routePath}` : 'unmatched';

  const logFields = {
    // Mark HTTP errors so the collector can select these records.
    event: 'http_error',
    method: req.method,
    endpoint,
    statusCode:
      error instanceof AppError
        ? error.statusCode
        : HttpStatusCode.INTERNAL_SERVER_ERROR,
  };

  if (error instanceof AppError) {
    const message = safeErrorMessages.has(error.message)
      ? error.message
      : 'Application error';
    logger.warn(logFields, message);

    sendErrorResponse(
      res,
      error.statusCode,
      error.message,
      error instanceof AccountBlockedError ? { code: error.code } : undefined,
    );
    return;
  }

  // Keep only source locations for debugging.
  const stackFrames = getSafeStackFrames(error);
  logger.error({ ...logFields, stackFrames }, 'Unexpected server error');

  sendErrorResponse(
    res,
    HttpStatusCode.INTERNAL_SERVER_ERROR,
    'Internal server error',
  );
};

import { AUTH_MESSAGES } from '../constants/messages';
import { Request, Response, NextFunction } from 'express';

import { UnauthorizedError } from '../errors/unauthorized.error';
import { ForbiddenError } from '../errors/forbidden.error';
import { ITokenService } from '../interfaces/service/auth/ITokenService';
import { IUserRepository } from '../interfaces/repository/IUserRepository';
import { Types } from 'mongoose';
import { UserRole } from '../types/auth.types';

export class AuthenticateMiddleware {
  constructor(
    private readonly _tokenService: ITokenService,
    private readonly _userRepository: IUserRepository,
  ) {}

  async execute(
    req: Request,
    _res: Response,
    next: NextFunction,
  ): Promise<void> {
    const authorization = req.headers.authorization;

    if (!authorization) {
      throw new UnauthorizedError(AUTH_MESSAGES.AUTHENTICATION_REQUIRED);
    }

    const [scheme, token] = authorization.split(' ');

    if (scheme !== 'Bearer' || !token) {
      throw new UnauthorizedError('Invalid authorization header');
    }

    let payload;

    try {
      // Convert token verification failures into a 401 error.
      payload = this._tokenService.verifyAccessToken(token);
    } catch {
      throw new UnauthorizedError(
        'Invalid or expired access token',
      );
    }

    if (payload.role === UserRole.PUBLISHER) {
      if (!Types.ObjectId.isValid(payload.sub)) {
        throw new UnauthorizedError(AUTH_MESSAGES.AUTHENTICATION_REQUIRED);
      }
      const user = await this._userRepository.findById(new Types.ObjectId(payload.sub));
      if (!user || user.role !== UserRole.PUBLISHER) {
        throw new UnauthorizedError(AUTH_MESSAGES.AUTHENTICATION_REQUIRED);
      }
      if (!user.isActive) {
        throw new ForbiddenError('Your account is currently deactivated');
      }
    }

    // Store the authenticated user's identity for later middleware.
    req.user = {
      id: payload.sub,
      role: payload.role,
    };

    next();
  }
}

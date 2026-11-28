import { AUTH_MESSAGES, PUBLISHER_MESSAGES } from '../constants/messages';
import { NextFunction, Request, Response } from 'express';

import { IPublisherSignupDTO } from '../dtos/publisher.dto';

import { IPublisherService } from '../interfaces/service/publisher/IPublisherService';
import { HttpStatusCode } from '../constants/http-status-code';
import { sendSuccessResponse } from '../utils/api-response.util';
import { BadRequestError } from '../errors/bad-request.error';
import { UnauthorizedError } from '../errors/unauthorized.error';

export class PublisherController {
  constructor(private readonly _publisherService: IPublisherService) {}

  async signup(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const input: IPublisherSignupDTO = req.body;

      const publisher = await this._publisherService.signup(input);

      sendSuccessResponse(
        res,
        HttpStatusCode.CREATED,
        'Publisher signup successful',   
        publisher,
      );
    } catch (error) {
      next(error);
    }
  }

  async findPending(
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const publishers = await this._publisherService.findPending();

      sendSuccessResponse(
        res,
        HttpStatusCode.OK,
        'Pending publishers retrieved successfully',
        publishers,
      );
    } catch (error) {
      next(error);
    }
  } 

  async approvePublisher(
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const { publisherId } = req.params;

      if (typeof publisherId !== 'string') {
        throw new BadRequestError(PUBLISHER_MESSAGES.INVALID_ID);
      }

      // The authenticated admin's ID is attached by authentication middleware.
        if (!req.user) {
          throw new UnauthorizedError(AUTH_MESSAGES.AUTHENTICATION_REQUIRED);
        }

        const adminId = req.user.id;

      const publisher = await this._publisherService.approvePublisher(
        publisherId,
        adminId,
      );

      sendSuccessResponse(
        res,
        HttpStatusCode.OK,
        'Publisher approved successfully',
        publisher,
      );
    } catch (error) {
      next(error);
    }
  }

  async rejectPublisher(
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const { publisherId } = req.params;

      if (typeof publisherId !== 'string') {
        throw new BadRequestError(PUBLISHER_MESSAGES.INVALID_ID);
      }

      const { reason } = req.body;
      if (typeof reason !== 'string' || !reason.trim()) {
        throw new BadRequestError(PUBLISHER_MESSAGES.REJECTION_REASON_REQUIRED);
      }

      if (!req.user) {
        throw new UnauthorizedError(AUTH_MESSAGES.AUTHENTICATION_REQUIRED);
      }

      const publisher = await this._publisherService.rejectPublisher(
        publisherId,
        req.user.id,
        reason,
      );

      sendSuccessResponse(
        res,
        HttpStatusCode.OK,
        'Publisher rejected successfully',
        publisher,
      );
    } catch (error) {
      next(error);
    }
  }
  async getMyVerificationStatus(
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      if (!req.user) {
        throw new UnauthorizedError(AUTH_MESSAGES.AUTHENTICATION_REQUIRED);
      }

      const userId = req.user.id;

      const publisher =
        await this._publisherService.getMyVerificationStatus(userId);

      sendSuccessResponse(
        res,
        HttpStatusCode.OK,
        'Publisher verification status retrieved successfully',
        publisher,
      );
    } catch (error) {
      next(error);
    }
  }

  async getMyProfile(
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      if (!req.user) {
        throw new UnauthorizedError(AUTH_MESSAGES.AUTHENTICATION_REQUIRED);
      }

      const userId = req.user.id;

      const publisher = await this._publisherService.getMyProfile(userId);

      sendSuccessResponse(
        res,
        HttpStatusCode.OK,
        'Publisher profile retrieved successfully',
        publisher,
      );
    } catch (error) {
      next(error);
    }
  }

  async getAllPublishers(_req: Request, res: Response): Promise<void>{
    const publishers = await this._publisherService.getAllPublishers();

    sendSuccessResponse(
      res,
      HttpStatusCode.OK,
      'publishers retrieved successfully.',
      publishers
    )
  }
}
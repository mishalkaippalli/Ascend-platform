import { Request, Response } from 'express';
import { AUTH_MESSAGES, PUBLISHER_MESSAGES } from '../constants/messages';
import { HttpStatusCode } from '../constants/http-status-code';
import type { IGetAdminPublishersQueryDTO, IPublisherProfileDTO } from '../dtos/publisher.dto';
import { BadRequestError } from '../errors/bad-request.error';
import { UnauthorizedError } from '../errors/unauthorized.error';
import type { IPublisherService, IRegistrationDocumentContent } from '../interfaces/service/publisher/IPublisherService';
import { sendSuccessResponse } from '../utils/api-response.util';

export class PublisherController {
  constructor(private readonly _publisherService: IPublisherService) {}

  async signup(req: Request, res: Response): Promise<void> {
    const publisher = await this._publisherService.signup(
      req.body,
      this.getFile(req),
    );
    sendSuccessResponse(
      res,
      HttpStatusCode.CREATED,
      'Publisher signup successful',
      publisher,
    );
  }

  async findPending(_req: Request, res: Response): Promise<void> {
    const publishers = await this._publisherService.findPending();
    sendSuccessResponse(
      res,
      HttpStatusCode.OK,
      'Pending publishers retrieved successfully',
      publishers,
    );
  }

  async getAdminPublishers(_req: Request, res: Response): Promise<void> {
    const query = res.locals.validatedQuery as IGetAdminPublishersQueryDTO;
    const result = await this._publisherService.getAdminPublishers(query);
    sendSuccessResponse(
      res,
      HttpStatusCode.OK,
      'Publishers retrieved successfully',
      result,
    );
  }

  async getAdminPublisherDetails(req: Request, res: Response): Promise<void> {
    const publisher = await this._publisherService.getAdminPublisherDetails(
      this.getPublisherId(req),
    );

    sendSuccessResponse(
      res,
      HttpStatusCode.OK,
      'Publisher details retrieved successfully',
      publisher,
    );
  }

  async approvePublisher(req: Request, res: Response): Promise<void> {
    const publisher = await this._publisherService.approvePublisher(
      this.getPublisherId(req),
      this.getUserId(req),
      req.body.documentId,
    );
    sendSuccessResponse(
      res,
      HttpStatusCode.OK,
      'Publisher approved successfully',
      publisher,
    );
  }

  async rejectPublisher(req: Request, res: Response): Promise<void> {
    const publisher = await this._publisherService.rejectPublisher(
      this.getPublisherId(req),
      this.getUserId(req),
      req.body.reason,
      req.body.documentId,
    );
    sendSuccessResponse(
      res,
      HttpStatusCode.OK,
      'Publisher rejected successfully',
      publisher,
    );
  }

  async getRegistrationDocument(req: Request, res: Response): Promise<void> {
    await this.sendRegistrationDocument(res, (signal) =>
      this._publisherService.getRegistrationDocument(this.getPublisherId(req), signal),
    );
  }

  async getMyRegistrationDocument(req: Request, res: Response): Promise<void> {
    await this.sendRegistrationDocument(res, (signal) =>
      this._publisherService.getMyRegistrationDocument(this.getUserId(req), signal),
    );
  }

  private async sendRegistrationDocument(
    res: Response,
    load: (signal: AbortSignal) => Promise<IRegistrationDocumentContent>,
  ): Promise<void> {
    const controller = new AbortController();
    const cancel = () => controller.abort();
    res.once('close', cancel);
    try {
      const document = await load(controller.signal);
      if (controller.signal.aborted) return;

      res.status(HttpStatusCode.OK).set({
        'Access-Control-Expose-Headers': 'X-Document-Id',
        'Cache-Control': 'private, no-store',
        'Content-Disposition': 'inline',
        'Content-Length': String(document.body.length),
        'Content-Type': document.contentType,
        'X-Content-Type-Options': 'nosniff',
        'X-Document-Id': document.documentId,
      }).end(document.body);
    } catch (error) {
      if (!controller.signal.aborted) throw error;
    } finally {
      res.off('close', cancel);
    }
  }

  async setAccountStatus(req: Request, res: Response): Promise<void> {
    const status = await this._publisherService.setAccountStatus(
      this.getPublisherId(req),
      req.body.isActive,
    );
    sendSuccessResponse(
      res,
      HttpStatusCode.OK,
      'Publisher account status updated',
      status,
    );
  }

  async resubmit(req: Request, res: Response): Promise<void> {
    const profile = await this._publisherService.resubmit(
      this.getUserId(req),
      req.body,
      this.getFile(req),
    );
    this.sendProfile(
      res,
      'Publisher application submitted for review',
      profile,
    );
  }

  async getMyVerificationStatus(req: Request, res: Response): Promise<void> {
    const status = await this._publisherService.getMyVerificationStatus(
      this.getUserId(req),
    );
    sendSuccessResponse(
      res,
      HttpStatusCode.OK,
      'Publisher verification status retrieved successfully',
      status,
    );
  }

  async getMyProfile(req: Request, res: Response): Promise<void> {
    const profile = await this._publisherService.getMyProfile(
      this.getUserId(req),
    );
    this.sendProfile(res, 'Publisher profile retrieved successfully', profile);
  }

  async uploadProfilePhoto(req: Request, res: Response): Promise<void> {
    const profile = await this._publisherService.uploadProfilePhoto(
      this.getUserId(req),
      this.getFile(req, 'A profile photo is required'),
    );
    this.sendProfile(res, 'Profile photo updated successfully', profile);
  }

  async removeProfilePhoto(req: Request, res: Response): Promise<void> {
    const profile = await this._publisherService.removeProfilePhoto(
      this.getUserId(req),
    );
    this.sendProfile(res, 'Profile photo removed successfully', profile);
  }

  private sendProfile(
    res: Response,
    message: string,
    profile: IPublisherProfileDTO,
  ): void {
    res.set('Cache-Control', 'private, no-store');
    sendSuccessResponse(res, HttpStatusCode.OK, message, profile);
  }

  private getPublisherId(req: Request): string {
    const { publisherId } = req.params;
    if (typeof publisherId !== 'string') {
      throw new BadRequestError(PUBLISHER_MESSAGES.INVALID_ID);
    }
    return publisherId;
  }

  private getUserId(req: Request): string {
    if (!req.user) {
      throw new UnauthorizedError(AUTH_MESSAGES.AUTHENTICATION_REQUIRED);
    }
    return req.user.id;
  }

  private getFile(req: Request, missingMessage = 'A registration document is required') {
    if (!req.file) {
      throw new BadRequestError(missingMessage);
    }
    return req.file;
  }
}

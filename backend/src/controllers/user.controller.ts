import { AUTH_MESSAGES, USER_MESSAGES } from '../constants/messages';
import { Request, Response } from 'express';

import type {
  IGetAdminUsersQueryDTO,
  IUpdateUserAccountStatusDTO,
} from '../dtos/user.dto';
import { BadRequestError } from '../errors/bad-request.error';
import { UnauthorizedError } from '../errors/unauthorized.error';
import { IUserService } from '../interfaces/service/user/IUserService';
import { sendSuccessResponse } from '../utils/api-response.util';
import { HttpStatusCode } from '../constants/http-status-code';

export class UserController {
  constructor(
    private readonly _userService: IUserService,
  ) {}

  async getAdminUsers(_req: Request, res: Response): Promise<void> {
    const query = res.locals.validatedQuery as IGetAdminUsersQueryDTO;
    const result = await this._userService.getAdminUsers(query);

    sendSuccessResponse(
      res,
      HttpStatusCode.OK,
      'Users retrieved successfully',
      result,
    );
  }

  async getAdminUserDetails(req: Request, res: Response): Promise<void> {
    const userId = this.getUserIdParam(req);
    const user = await this._userService.getAdminUserDetails(userId);

    sendSuccessResponse(
      res,
      HttpStatusCode.OK,
      'User details retrieved successfully',
      user,
    );
  }

  async updateAdminUserAccountStatus(
    req: Request,
    res: Response,
  ): Promise<void> {
    const userId = this.getUserIdParam(req);
    const input: IUpdateUserAccountStatusDTO = req.body;
    const result = await this._userService.updateAdminUserAccountStatus(
      userId,
      input,
    );

    sendSuccessResponse(
      res,
      HttpStatusCode.OK,
      'User account status updated successfully',
      result,
    );
  }

  async getCurrentUser(
    req: Request,
    res: Response,
  ): Promise<void> {
    if (!req.user) {
      throw new UnauthorizedError(AUTH_MESSAGES.AUTHENTICATION_REQUIRED);
    }

    const user = await this._userService.getCurrentUser(req.user.id);

    sendSuccessResponse(
      res,
      HttpStatusCode.OK,
      'User details retrieved successfully',
      user,
    );
  }

  private getUserIdParam(req: Request): string {
    const { userId } = req.params;
    if (typeof userId !== 'string') {
      throw new BadRequestError(USER_MESSAGES.INVALID_ID);
    }

    return userId;
  }
}

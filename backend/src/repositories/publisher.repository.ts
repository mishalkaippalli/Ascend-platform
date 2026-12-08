import { ClientSession, PipelineStage, Types } from 'mongoose';

import type { IGetAdminPublishersQueryDTO } from '../dtos/publisher.dto';
import {
  CreatePublisherData,
  IPublisherRepository,
  UpdatePublisherData,
} from '../interfaces/repository/IPublisherRepository';
import { User, type UserDocument } from '../models/user/user.model';
import {
  IPublisher,
  IRegistrationDocument,
  Publisher,
  PublisherAdminRow,
  PopulatedPublisherDocument,
} from '../models/publisher/publisher.model';
import { UserRole } from '../types/auth.types';
import { PublisherVerificationStatus } from '../types/publisher.types';

import { BaseRepository } from './base.repository';

export class PublisherRepository
  extends BaseRepository<
    IPublisher,
    CreatePublisherData,
    UpdatePublisherData
  >
  implements IPublisherRepository
{
  constructor() {
    super(Publisher);
  }

  async findByUserId(userId: Types.ObjectId) {
    return this._model.findOne({ userId }).exec();
  }

  async findAdminPublisherById(
    publisherId: Types.ObjectId,
  ): Promise<PublisherAdminRow | null> {
    const publisher = await this._model
      .findById(publisherId)
      .select('userId publisherType organizationName registrationDocument verification createdAt')
      .populate({
        path: 'userId',
        select: 'name email emailVerified isActive createdAt',
        match: { role: UserRole.PUBLISHER },
      })
      .lean<
        Omit<PublisherAdminRow, 'userId'> & {
          userId: PublisherAdminRow['userId'] | null;
        }
      >()
      .exec();

    if (!publisher?.userId) return null;
    return { ...publisher, userId: publisher.userId };
  }

  async findAdminPublishers(query: IGetAdminPublishersQueryDTO) {
    const skip = Math.min((query.page - 1) * query.limit, Number.MAX_SAFE_INTEGER);
    const search = query.search
      ? new RegExp(query.search.replace(/[.*+?^$(){}|[\]\\]/g, '\\$&'), 'i')
      : undefined;

    const pipeline: PipelineStage[] = [
      {
        $match: {
          ...(query.verificationStatus && {
            'verification.status': query.verificationStatus,
          }),
          ...(query.publisherType && { publisherType: query.publisherType }),
        },
      },
      {
        $lookup: {
          from: User.collection.name,
          localField: 'userId',
          foreignField: '_id',
          pipeline: [
            {
              $project: {
                name: 1,
                email: 1,
                emailVerified: 1,
                isActive: 1,
                createdAt: 1,
              },
            },
          ],
          as: 'userId',
        },
      },
      { $unwind: '$userId' },
      {
        $match: {
          ...(query.accountStatus && {
            'userId.isActive': query.accountStatus === 'active',
          }),
          ...(search && {
            $or: [
              { 'userId.name': search },
              { 'userId.email': search },
              { organizationName: search },
            ],
          }),
        },
      },
      { $sort: { createdAt: -1, _id: -1 } },
      {
        $facet: {
          publishers: [{ $skip: skip }, { $limit: query.limit }],
          count: [{ $count: 'total' }],
        },
      },
    ];

    const [result] = await this._model
      .aggregate<{ publishers: PublisherAdminRow[]; count: { total: number }[] }>(pipeline)
      .allowDiskUse(true)
      .exec();

    return {
      publishers: result?.publishers ?? [],
      total: result?.count[0]?.total ?? 0,
    };
  }

  async findPending(): Promise<PopulatedPublisherDocument[]> {
    return this._model
      .find({
        'verification.status': PublisherVerificationStatus.PENDING,
      })
      .populate<{ userId: UserDocument }>('userId', 'name email emailVerified isActive createdAt')
      .sort({ createdAt: -1 })
      .exec();
  }

  async approvePending(
    publisherId: Types.ObjectId,
    reviewedBy: Types.ObjectId,
    documentKey: string,
  ): Promise<IPublisher | null> {
    return this._model
      .findOneAndUpdate(
        {
          _id: publisherId,
          'verification.status': PublisherVerificationStatus.PENDING,
          'registrationDocument.key': documentKey,
        },
        {
          $set: {
            'verification.status': PublisherVerificationStatus.APPROVED,
            'verification.reviewedAt': new Date(),
            'verification.reviewedBy': reviewedBy,
          },
          $unset: {
            'verification.reason': 1,
          },
        },
        {
          returnDocument: 'after',
          runValidators: true,
        },
      )
      .exec();
  }
  
  async rejectPending(
    publisherId: Types.ObjectId,
    reviewedBy: Types.ObjectId,
    reason: string,
    documentKey: string | undefined,
  ): Promise<IPublisher | null> {
    return this._model
      .findOneAndUpdate(
        {
          _id: publisherId,
          'verification.status': PublisherVerificationStatus.PENDING,
          'registrationDocument.key': documentKey ?? { $exists: false },
        },
        {
          $set: {
            'verification.status': PublisherVerificationStatus.REJECTED,
            'verification.reason': reason,
            'verification.reviewedAt': new Date(),
            'verification.reviewedBy': reviewedBy,
          },
        },
        {
          returnDocument: 'after',
          runValidators: true,
        },
      )
      .exec();
  }

  async resubmit(
    publisherId: Types.ObjectId,
    expectedStatus: PublisherVerificationStatus,
    expectedDocumentKey: string | undefined,
    data: Pick<CreatePublisherData, 'publisherType' | 'organizationName'>,
    document: IRegistrationDocument,
    session: ClientSession,
  ) {
    return this._model.findOneAndUpdate(
      {
        _id: publisherId,
        'verification.status': expectedStatus,
        'registrationDocument.key': expectedDocumentKey ?? { $exists: false },
      },
      {
        $set: {
          verification: { status: PublisherVerificationStatus.PENDING },
          registrationDocument: document,
          publisherType: data.publisherType,
          ...(data.organizationName !== undefined && { organizationName: data.organizationName }),
        },
        ...(data.organizationName === undefined && { $unset: { organizationName: 1 } }),
      },
      { session, returnDocument: 'after', runValidators: true },
    ).exec();
  }
}

import { ClientSession, Types } from 'mongoose';
import type { IGetAdminPublishersQueryDTO } from '../../dtos/publisher.dto';
import type {
  PopulatedPublisherDocument,
  PublisherAdminRow,
} from '../../models/publisher/publisher.model';

import { IBaseRepository } from './IBaseRepository';
import { PublisherDocument, IPublisher, IRegistrationDocument } from '../../models/publisher/publisher.model';
import { PublisherType, PublisherVerificationStatus } from '../../types/publisher.types';

export interface CreatePublisherData {
  _id?: Types.ObjectId;
  userId: Types.ObjectId;
  publisherType: PublisherType;
  organizationName?: string;
  registrationDocument?: IRegistrationDocument;
}

export type UpdatePublisherData = Partial<CreatePublisherData>;

export interface IPublisherRepository
  extends IBaseRepository<
    IPublisher,
    CreatePublisherData,
    UpdatePublisherData
  > {
  findByUserId(userId: Types.ObjectId): Promise<PublisherDocument| null>;

  // Returns publishers waiting for admin approval.
  findPending(): Promise<PopulatedPublisherDocument[]>;

  approvePending(
   publisherId: Types.ObjectId,
   reviewedBy: Types.ObjectId,
   documentKey: string,
  ): Promise<IPublisher | null>;

  rejectPending(
    publisherId: Types.ObjectId,
    reviewedBy: Types.ObjectId,
    reason: string,
    documentKey: string | undefined,
  ): Promise<IPublisher | null>;

  resubmit(
    publisherId: Types.ObjectId,
    expectedStatus: PublisherVerificationStatus,
    expectedDocumentKey: string | undefined,
    data: Pick<CreatePublisherData, 'publisherType' | 'organizationName'>,
    document: IRegistrationDocument,
    session: ClientSession,
  ): Promise<PublisherDocument | null>;

  findAdminPublishers(
    query: IGetAdminPublishersQueryDTO,
  ): Promise<{ publishers: PublisherAdminRow[]; total: number }>;

  findAdminPublisherById(
    publisherId: Types.ObjectId,
  ): Promise<PublisherAdminRow | null>;
}

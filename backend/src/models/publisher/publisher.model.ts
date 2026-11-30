import {HydratedDocument, Schema, model, Types } from 'mongoose';

import {
  PublisherType,
  PublisherVerificationStatus,
} from '../../types/publisher.types';

import type { UserDocument } from '../user/user.model';

export interface IRegistrationDocument {
  key: string;
  originalFilename: string;
  contentType: string;
  sizeBytes: number;
  uploadedAt: Date;
}

export interface IPublisher {
  userId: Types.ObjectId;
  publisherType: PublisherType;
  organizationName?: string;
  registrationDocument?: IRegistrationDocument;

  verification: {
    status: PublisherVerificationStatus;
    reason?: string;
    reviewedAt?: Date;
    reviewedBy?: Types.ObjectId;
  };
  createdAt: Date;
 updatedAt: Date;
}

const registrationDocumentSchema = new Schema<IRegistrationDocument>(
  {
    key: { type: String, required: true },
    originalFilename: { type: String, required: true },
    contentType: { type: String, required: true },
    sizeBytes: { type: Number, required: true },
    uploadedAt: { type: Date, required: true },
  },
  { _id: false },
);

const publisherSchema = new Schema<IPublisher>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
    },

    publisherType: {
      type: String,
      enum: Object.values(PublisherType),
      required: true,
    },

    organizationName: {
      type: String,
      trim: true,
    },

    registrationDocument: registrationDocumentSchema,

    verification: {
      status: {
        type: String,
        enum: Object.values(PublisherVerificationStatus),
        default: PublisherVerificationStatus.PENDING,
        required: true,
      },

      reason: {
        type: String,
        trim: true,
      },

      reviewedAt: {
        type: Date,
      },

      reviewedBy: {
        type: Schema.Types.ObjectId,
        ref: 'User',
      },
    },
  },
  {
    timestamps: true,
  },
);

export type PublisherDocument = HydratedDocument<IPublisher>;

export const Publisher = model<IPublisher>(
  'Publisher',
  publisherSchema,
);

export type PopulatedPublisherDocument = Omit<
  PublisherDocument,
  'userId'
> & {
  userId: UserDocument;
};

export type PublisherAdminRow = Pick<
  PublisherDocument,
  | '_id'
  | 'publisherType'
  | 'organizationName'
  | 'registrationDocument'
  | 'verification'
  | 'createdAt'
> & {
  userId: Pick<
    UserDocument,
    '_id' | 'name' | 'email' | 'emailVerified' | 'isActive' | 'createdAt'
  >;
};

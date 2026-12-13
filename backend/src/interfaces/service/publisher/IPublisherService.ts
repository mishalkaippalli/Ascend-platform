import type {
  IGetAdminPublishersQueryDTO,
  IGetAdminPublishersResultDTO,
  IPublisherAdminListDTO,
  IPublisherProfileDTO,
  IPublisherSignupDTO,
  IPublisherSignupResponseDTO,
  IPublisherVerificationStatusDTO,
  IPendingPublisherDTO,
  IPublisherApplicationDTO,
  IPublisherDocumentUpload,
} from '../../../dtos/publisher.dto';

export interface IRegistrationDocumentContent {
  documentId: string;
  contentType: string;
  body: Buffer;
}

export interface IPublisherService {
  signup(
    data: IPublisherSignupDTO,
    file: IPublisherDocumentUpload,
  ): Promise<IPublisherSignupResponseDTO>;

  findPending(): Promise<IPendingPublisherDTO[]>

  getAdminPublishers(
    query: IGetAdminPublishersQueryDTO,
  ): Promise<IGetAdminPublishersResultDTO>;

  getAdminPublisherDetails(publisherId: string): Promise<IPublisherAdminListDTO>;

  approvePublisher(
    publisherId: string,
    adminId: string,
    documentId: string,
  ): Promise<IPublisherVerificationStatusDTO>;

  rejectPublisher(
    publisherId: string,
    adminId: string,
    reason: string,
    documentId: string | null,
  ): Promise<IPublisherVerificationStatusDTO>;

  getRegistrationDocument(
    publisherId: string,
    signal: AbortSignal,
  ): Promise<IRegistrationDocumentContent>;

  getMyRegistrationDocument(
    userId: string,
    signal: AbortSignal,
  ): Promise<IRegistrationDocumentContent>;

  resubmit(
    userId: string,
    data: IPublisherApplicationDTO,
    file: IPublisherDocumentUpload,
  ): Promise<IPublisherProfileDTO>;

  setAccountStatus(publisherId: string, isActive: boolean): Promise<{ isActive: boolean }>;

  getMyVerificationStatus(
   userId: string,
  ): Promise<IPublisherVerificationStatusDTO>;

  uploadProfilePhoto(
    userId: string,
    file: IPublisherDocumentUpload,
  ): Promise<IPublisherProfileDTO>;

  removeProfilePhoto(userId: string): Promise<IPublisherProfileDTO>;

  getMyProfile(
    userId: string
  ): Promise<IPublisherProfileDTO>;
}

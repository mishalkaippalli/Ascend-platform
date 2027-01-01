import { BOOK_MESSAGES, PUBLISHER_MESSAGES } from '../../constants/messages';
import slugify from 'slugify';
import mongoose, { Types } from 'mongoose';

import type {
  IAdminBookDetailsDTO,
  IGetAdminBooksQueryDTO,
  IGetAdminBooksResultDTO,
  IReviewBookDTO,
  IReviewBookResultDTO,
} from '../../dtos/admin-book.dto';
import type {
  ICreateBookDTO,
  ICreateBookResponseDTO,
  ISubmitBookResponseDTO,
  IUpdateBookDTO,
  IUpdateBookResponseDTO,
} from '../../dtos/book.dto';
import type { IPublisherRepository } from '../../interfaces/repository/IPublisherRepository';
import type { IUserRepository } from '../../interfaces/repository/IUserRepository';
import type { IBookRatingReviewRepository } from '../../interfaces/repository/IBookRatingReviewRepository';
import type { IBookRatingSummaryDTO } from '../../dtos/book-rating-review.dto';
import type { IBookChapterRepository } from '../../interfaces/repository/IBookChapterRepository';
import type {
  IBookService,
  IDeleteBookResult,
} from '../../interfaces/service/book/IBookService';
import type { IStorageCleanupTaskRepository } from '../../interfaces/repository/storage/IStorageCleanupTaskRepository';

import { BookStatus } from '../../types/book.types';
import { StorageCleanupReason } from '../../types/storage.types';
import {
  PublisherType,
  PublisherVerificationStatus,
} from '../../types/publisher.types';

import { BadRequestError } from '../../errors/bad-request.error';
import { ConflictError } from '../../errors/conflict.error';
import { ForbiddenError } from '../../errors/forbidden.error';
import { NotFoundError } from '../../errors/not-found.error';

import type {
  IBookRepository,
  IPaginatedBooksResult,
  IPublishedBookListRow,
} from '../../interfaces/repository/IBookRepository';

import type { BookDocument, IBook} from '../../models/book/book.model';
import type { IAuthorRepository } from '../../interfaces/repository/IAuthorRepository';
import type { ICategoryRepository } from '../../interfaces/repository/ICategoryRepository';

import { IStorageService } from '../../interfaces/service/storage/IStorageService.js';

import { randomUUID } from 'node:crypto';

import type {
  BookAssetType,
  IGenerateBookAssetUploadUrlDTO,
  IGenerateBookAssetUploadUrlResponseDTO,
  ICompleteBookAssetUploadDTO,
  ICompleteBookAssetUploadResponseDTO,
} from '../../dtos/book-asset.dto.js';

import type {
  IGetPublishedBooksQueryDTO,
  IGetPublishedBooksResultDTO,
  IPublishedBookDetailsDTO,
  IPublishedBookListItemDTO,
} from '../../dtos/public-book.dto';
import type {
  IGetPublisherBooksQueryDTO,
  IGetPublisherBooksResultDTO,
  IPublisherBookDetailsDTO,
} from '../../dtos/publisher-book.dto';

import {
  BOOK_ASSET_CONFIG,
  PUBLIC_BOOK_ASSET_URL_EXPIRY_SECONDS,
} from '../../constants/book-asset.constants.js';
import { bookSubmissionFieldsSchema } from '../../validators/book.validator';


export class BookService implements IBookService {
  constructor(
    private readonly _bookRepository: IBookRepository,
    private readonly _publisherRepository: IPublisherRepository,
    private readonly _authorRepository: IAuthorRepository,
    private readonly _storageService: IStorageService,
    private readonly _bookChapterRepository: IBookChapterRepository,
    private readonly _categoryRepository: ICategoryRepository,
    private readonly _storageCleanupTaskRepository: IStorageCleanupTaskRepository,
    private readonly _userRepository: IUserRepository,
    private readonly _bookRatingReviewRepository: Pick<
      IBookRatingReviewRepository,
      'findRatingSummariesByBookIds'
    >,
  ) {}

  async deleteBook(
    userId: Types.ObjectId,
    bookId: Types.ObjectId,
  ): Promise<IDeleteBookResult> {
    const publisher = await this._publisherRepository.findByUserId(userId);
    if (!publisher) {
      throw new NotFoundError(PUBLISHER_MESSAGES.PROFILE_NOT_FOUND);
    }
    if (publisher.verification.status !== PublisherVerificationStatus.APPROVED) {
      throw new ForbiddenError(
        'Your publisher account must be approved before deleting books.',
      );
    }

    const allowedStatuses = [BookStatus.DRAFT, BookStatus.REJECTED];
    const session = await mongoose.startSession();
    try {
      return await session.withTransaction(async (): Promise<IDeleteBookResult> => {
        const book = await this._bookRepository.findByIdAndPublisherId(
          bookId,
          publisher._id,
          session,
        );
        if (!book) {
          throw new NotFoundError(BOOK_MESSAGES.NOT_FOUND);
        }
        if (!allowedStatuses.includes(book.status)) {
          throw new ForbiddenError(
            'Books can only be deleted while in draft or rejected status.',
          );
        }

        const chapters = await this._bookChapterRepository.findByBookId(
          bookId,
          session,
        );
        const keys = new Set(
          [
            book.coverImage?.key,
            book.promotionalVideo?.key,
            book.audioPreview?.key,
            ...chapters.flatMap((chapter) => [
              chapter.media?.audio?.key,
              chapter.media?.video?.key,
            ]),
          ].filter((key): key is string => key !== undefined),
        );
        const expectedPrefix = `publishers/${publisher._id}/books/${bookId}/`;
        const cleanupTasks = Array.from(keys, (key) => {
          if (
            typeof key !== 'string' ||
            !key.startsWith(expectedPrefix) ||
            key.length === expectedPrefix.length
          ) {
            throw new BadRequestError('Book contains an invalid media storage key.');
          }
          return { bookId, key, reason: StorageCleanupReason.BOOK_DELETED };
        });

        if (cleanupTasks.length > 0) {
          await this._storageCleanupTaskRepository.createMany(cleanupTasks, session);
        }
        const deletedChapterCount = await this._bookChapterRepository.deleteByBookId(
          bookId,
          session,
        );
        const deletedBook = await this._bookRepository.deleteByIdAndPublisherId(
          bookId,
          publisher._id,
          allowedStatuses,
          session,
        );
        if (!deletedBook) {
          throw new NotFoundError(BOOK_MESSAGES.NOT_FOUND);
        }

        return {
          bookId: bookId.toString(),
          deletedChapterCount,
          mediaCleanup: cleanupTasks.length > 0 ? 'scheduled' : 'not_required',
        };
      });
    } finally {
      await session.endSession();
    }
  }

  async createBook(
    userId: Types.ObjectId,
    data: ICreateBookDTO,
  ): Promise<ICreateBookResponseDTO> {

    const publisher = await this._publisherRepository.findByUserId(userId);

    if (!publisher) {
      throw new NotFoundError(PUBLISHER_MESSAGES.PROFILE_NOT_FOUND);
    }

    if (
      publisher.verification.status !== PublisherVerificationStatus.APPROVED
    ) {
      throw new ForbiddenError(
        'Your publisher account must be approved before creating books.',
      );
    }

    const title = data.title.trim();

    if (!title) {
      throw new BadRequestError(BOOK_MESSAGES.TITLE_REQUIRED);
    }

    const previewText = data.previewText.trim();

    if (!previewText) {
      throw new BadRequestError('Preview text is required.');
    }

    const baseSlug = slugify(title, {
      lower: true,
      strict: true,
      trim: true,
    });

    if (!baseSlug) {
      throw new BadRequestError(BOOK_MESSAGES.INVALID_SLUG_SOURCE);
    }

    let slug = baseSlug;
    let suffix = 2;

    while (await this._bookRepository.findBySlug(slug)) {
      slug = `${baseSlug}-${suffix}`;
      suffix += 1;
    }

    const toPaise = (amount: number, field: string): number => {
      if (
        typeof amount !== 'number' ||
        !Number.isFinite(amount) ||
        amount < 0
      ) {
        throw new BadRequestError(
          `${field} must be a valid non-negative amount.`,
        );
      }

      const paise = Math.round(amount * 100);

      if (Math.abs(amount * 100 - paise) > 1e-7) {
        throw new BadRequestError(
          `${field} cannot have more than two decimal places.`,
        );
      }

      return paise;
    };

    const priceInPaise = toPaise(data.price, 'Price');

    const salePriceInPaise =
      data.salePrice === undefined
        ? undefined
        : toPaise(data.salePrice, 'Sale price');

    if (salePriceInPaise !== undefined && salePriceInPaise >= priceInPaise) {
      throw new BadRequestError(BOOK_MESSAGES.SALE_PRICE_MUST_BE_LOWER);
    }

    const categoryIds = data.categoryIds.map((categoryId) => {
      if (!Types.ObjectId.isValid(categoryId)) {
        throw new BadRequestError(BOOK_MESSAGES.INVALID_CATEGORY_IDS);
      }

      return new Types.ObjectId(categoryId);
    });

    const authorIds = data.authorIds.map((authorId) => {
      if (!Types.ObjectId.isValid(authorId)) {
        throw new BadRequestError(BOOK_MESSAGES.INVALID_AUTHOR_IDS);
      }

      return new Types.ObjectId(authorId);
    });

    if (authorIds.length === 0) {
      throw new BadRequestError(BOOK_MESSAGES.AUTHOR_REQUIRED);
    }

    const uniqueAuthorIds = new Set(authorIds.map((id) => id.toString()));

    if (uniqueAuthorIds.size !== authorIds.length) {
      throw new BadRequestError(BOOK_MESSAGES.DUPLICATE_AUTHORS);
    }

    const authors = await Promise.all(
      authorIds.map((authorId) =>
        this._authorRepository.findByIdAndPublisherId(authorId, publisher._id),
      ),
    );

    if (authors.some((author) => !author)) {
      throw new BadRequestError(BOOK_MESSAGES.INVALID_PUBLISHER_AUTHORS);
    }

    const bookData = {
      publisherId: publisher._id,
      title,
      slug,
      description: data.description.trim(),
      authorIds,
      categoryIds,
      priceInPaise,
      ...(salePriceInPaise !== undefined ? { salePriceInPaise } : {}),
      language: data.language.trim().toLowerCase(),
      previewText,
      status: BookStatus.DRAFT,
    };

   const book = await this._bookRepository.create(bookData);

    return {
      id: book._id.toString(),
      title: book.title,
      slug: book.slug,
      status: book.status,
    };
  }

  async updateBook(
    userId: Types.ObjectId,
    bookId: string,
    data: IUpdateBookDTO,
  ): Promise<IUpdateBookResponseDTO> {
    // 1. Find the publisher.
    const publisher = await this._publisherRepository.findByUserId(userId);

    if (!publisher) {
      throw new NotFoundError(PUBLISHER_MESSAGES.PROFILE_NOT_FOUND);
    }

    if (
      publisher.verification.status !== PublisherVerificationStatus.APPROVED
    ) {
      throw new ForbiddenError(
        'Your publisher account must be approved before updating books.',
      );
    }

    if (!Types.ObjectId.isValid(bookId)) {
      throw new BadRequestError(BOOK_MESSAGES.INVALID_ID);
    }

    const bookObjectId = new Types.ObjectId(bookId);

    // 4. Find a book belonging to this publisher.
    const book = await this._bookRepository.findByIdAndPublisherId(
      bookObjectId,
      publisher._id,
    );

    if (!book) {
      throw new NotFoundError(BOOK_MESSAGES.NOT_FOUND);
    }

    const editableStatuses: BookStatus[] = [
      BookStatus.DRAFT,
      BookStatus.REJECTED,
    ];

    if (!editableStatuses.includes(book.status)) {
      throw new ForbiddenError(
        'Book information can only be modified while the book is in draft or rejected status.',
      );
    }

    const updateData: Partial<IBook> = {};

    if (data.title !== undefined) {
      const title = data.title.trim();

      if (!title) {
        throw new BadRequestError(BOOK_MESSAGES.TITLE_REQUIRED);
      }

      updateData.title = title;

      if (title !== book.title) {
        const baseSlug = slugify(title, {
          lower: true,
          strict: true,
          trim: true,
        });

        if (!baseSlug) {
          throw new BadRequestError(BOOK_MESSAGES.INVALID_SLUG_SOURCE);
        }

        let slug = baseSlug;
        let suffix = 2;

        while (true) {
          const existingBook = await this._bookRepository.findBySlug(slug);

          if (
            !existingBook ||
            existingBook._id.equals(book._id)
          ) {
            break;
          }

          slug = `${baseSlug}-${suffix}`;
          suffix += 1;
        }

        updateData.slug = slug;
      }
    }

    if (data.description !== undefined) {
      updateData.description = data.description.trim();
    }

    // 8. Validate and update authors.
    if (data.authorIds !== undefined) {
      const authorIds = data.authorIds.map((authorId) => {
        if (!Types.ObjectId.isValid(authorId)) {
          throw new BadRequestError(BOOK_MESSAGES.INVALID_AUTHOR_IDS);
        }

        return new Types.ObjectId(authorId);
      });

      const uniqueAuthorIds = new Set(
        authorIds.map((id) => id.toString()),
      );

      if (uniqueAuthorIds.size !== authorIds.length) {
        throw new BadRequestError(BOOK_MESSAGES.DUPLICATE_AUTHORS);
      }

      const authors = await Promise.all(
        authorIds.map((authorId) =>
          this._authorRepository.findByIdAndPublisherId(
            authorId,
            publisher._id,
          ),
        ),
      );

      if (authors.some((author) => !author)) {
        throw new BadRequestError(BOOK_MESSAGES.INVALID_PUBLISHER_AUTHORS);
      }

      updateData.authorIds = authorIds;
    }

    if (data.categoryIds !== undefined) {
      const categoryIds = data.categoryIds.map((categoryId) => {
        if (!Types.ObjectId.isValid(categoryId)) {
          throw new BadRequestError(BOOK_MESSAGES.INVALID_CATEGORY_IDS);
        }

        return new Types.ObjectId(categoryId);
      });

      const uniqueCategoryIds = new Set(
        categoryIds.map((id) => id.toString()),
      );

      if (uniqueCategoryIds.size !== categoryIds.length) {
        throw new BadRequestError(BOOK_MESSAGES.DUPLICATE_CATEGORIES);
      }

      updateData.categoryIds = categoryIds;
    }

    const toPaise = (amount: number, field: string): number => {
      if (
        typeof amount !== 'number' ||
        !Number.isFinite(amount) ||
        amount < 0
      ) {
        throw new BadRequestError(
          `${field} must be a valid non-negative amount.`,
        );
      }

      const paise = Math.round(amount * 100);

      if (Math.abs(amount * 100 - paise) > 1e-7) {
        throw new BadRequestError(
          `${field} cannot have more than two decimal places.`,
        );
      }

      return paise;
    };

    const effectivePriceInPaise =
      data.price === undefined
        ? book.priceInPaise
        : toPaise(data.price, 'Price');

    // An explicit null removes the discount. Omission keeps the saved value.
    const removeSalePrice = data.salePrice === null;
    let effectiveSalePriceInPaise = removeSalePrice
      ? undefined
      : book.salePriceInPaise;

    if (data.salePrice !== undefined && data.salePrice !== null) {
      const salePriceInPaise = toPaise(data.salePrice, 'Sale price');

      effectiveSalePriceInPaise = salePriceInPaise;
      updateData.salePriceInPaise = salePriceInPaise;
    }

    if (
      effectiveSalePriceInPaise !== undefined &&
      effectiveSalePriceInPaise >= effectivePriceInPaise
    ) {
      throw new BadRequestError(BOOK_MESSAGES.SALE_PRICE_MUST_BE_LOWER);
    }    
    if (data.price !== undefined) {
      updateData.priceInPaise = effectivePriceInPaise;
    }

    if (data.language !== undefined) {
      updateData.language = data.language.trim().toLowerCase();
    }

    if (data.previewText !== undefined) {
      const previewText = data.previewText.trim();

      if (!previewText) {
        throw new BadRequestError('Preview text cannot be empty.');
      }

      updateData.previewText = previewText;
    }

    const updatedBook = await this._bookRepository.updateByIdAndPublisherId(
      book._id,
      publisher._id,
      editableStatuses,
      updateData,
      removeSalePrice,
    );

    if (!updatedBook) {
      throw new NotFoundError(BOOK_MESSAGES.NOT_FOUND);
    }

    return {
      id: updatedBook._id.toString(),
      title: updatedBook.title,
      slug: updatedBook.slug,
      status: updatedBook.status,
      salePrice:
        typeof updatedBook.salePriceInPaise === 'number'
          ? updatedBook.salePriceInPaise / 100
          : null,
      updatedAt: updatedBook.updatedAt,
    };
  }

  async generateAssetUploadUrl(
    userId: Types.ObjectId,
    bookId: string,
    dto: IGenerateBookAssetUploadUrlDTO,
  ): Promise<IGenerateBookAssetUploadUrlResponseDTO> {
    const publisher = await this._publisherRepository.findByUserId(userId);

    if (!publisher) {
      throw new NotFoundError(PUBLISHER_MESSAGES.PROFILE_NOT_FOUND);
    }

    if (
      publisher.verification.status !== PublisherVerificationStatus.APPROVED
    ) {
      throw new ForbiddenError(
        'Your publisher account must be approved before uploading book assets.',
      );
    }

    if (!Types.ObjectId.isValid(bookId)) {
      throw new BadRequestError(BOOK_MESSAGES.INVALID_ID);
    }

    const bookObjectId = new Types.ObjectId(bookId);

    const book = await this._bookRepository.findByIdAndPublisherId(
      bookObjectId,
      publisher._id,
    );

    if (!book) {
      throw new NotFoundError(BOOK_MESSAGES.NOT_FOUND);
    }

    const editableStatuses: BookStatus[] = [
      BookStatus.DRAFT,
      BookStatus.REJECTED,
    ];

    if (!editableStatuses.includes(book.status)) {
      throw new ForbiddenError(BOOK_MESSAGES.ASSET_MODIFICATION_REQUIRES_EDITABLE_STATUS);
    }

    const assetConfig = BOOK_ASSET_CONFIG[dto.assetType];

    if (!assetConfig.allowedContentTypes.includes(dto.contentType)) {
      throw new BadRequestError(`Invalid content type for ${dto.assetType}.`);
    }

    const extension = assetConfig.extensions[dto.contentType];

    if (!extension) {
      throw new BadRequestError('Unsupported asset file type.');
    }

    const fileName = `${randomUUID()}.${extension}`;

    const key = [
      'publishers',
      publisher._id.toString(),
      'books',
      book._id.toString(),
      assetConfig.visibility,
      assetConfig.folder,
      fileName,
    ].join('/');

    const expiresIn = 300;

    const uploadUrl = await this._storageService.generateUploadUrl(
      key,
      dto.contentType,
      expiresIn,
    );

    return {
      uploadUrl,
      key,
      expiresIn,
    };
  }

  async completeAssetUpload(
    userId: Types.ObjectId,
    bookId: string,
    dto: ICompleteBookAssetUploadDTO,
  ): Promise<ICompleteBookAssetUploadResponseDTO> {
    const publisher = await this._publisherRepository.findByUserId(userId);

    if (!publisher) {
      throw new NotFoundError(PUBLISHER_MESSAGES.PROFILE_NOT_FOUND);
    }

    if (
      publisher.verification.status !== PublisherVerificationStatus.APPROVED
    ) {
      throw new ForbiddenError(
        'Your publisher account must be approved before completing asset uploads.',
      );
    }

    if (!Types.ObjectId.isValid(bookId)) {
      throw new BadRequestError(BOOK_MESSAGES.INVALID_ID);
    }

    const bookObjectId = new Types.ObjectId(bookId);

    const book = await this._bookRepository.findByIdAndPublisherId(
      bookObjectId,
      publisher._id,
    );

    if (!book) {
      throw new NotFoundError(BOOK_MESSAGES.NOT_FOUND);
    }

    const editableStatuses: BookStatus[] = [
      BookStatus.DRAFT,
      BookStatus.REJECTED,
    ];

    if (!editableStatuses.includes(book.status)) {
      throw new ForbiddenError(BOOK_MESSAGES.ASSET_MODIFICATION_REQUIRES_EDITABLE_STATUS);
    }

    const assetConfig = BOOK_ASSET_CONFIG[dto.assetType];

    // Construct the expected S3 folder for this publisher, book and asset.
    const expectedPrefix = [
      'publishers',
      publisher._id.toString(),
      'books',
      book._id.toString(),
      assetConfig.visibility,
      assetConfig.folder,
    ].join('/');

    const prefixWithSlash = `${expectedPrefix}/`;

    // Ensure the key belongs to the expected asset folder.
    if (!dto.key.startsWith(prefixWithSlash)) {
      throw new BadRequestError(
        'Invalid S3 object key for this book asset.',
      );
    }

    // Extract the filename after the expected folder prefix.
    const fileName = dto.key.slice(prefixWithSlash.length);

    if (!fileName || fileName.includes('/')) {
      throw new BadRequestError('Invalid asset filename.');
    }

    // Verify that the uploaded object exists in S3.
    const metadata = await this._storageService.getObjectMetadata(dto.key);

    if (!metadata) {
      throw new NotFoundError(
        'Uploaded file was not found in storage.',
      );
    }

    // Verify the uploaded object's content type.
    if (
      !metadata.contentType ||
      !assetConfig.allowedContentTypes.includes(metadata.contentType)
    ) {
      throw new BadRequestError(
        'Uploaded file has an unsupported content type.',
      );
    }

    // Verify that the filename extension matches its content type.
    const expectedExtension = assetConfig.extensions[metadata.contentType];

    if (!expectedExtension || !fileName.endsWith(`.${expectedExtension}`)) {
      throw new BadRequestError(
        'Uploaded file extension does not match its content type.',
      );
    }

    // Ensure that the uploaded object is not empty.
    if (
      metadata.contentLength === undefined ||
      metadata.contentLength <= 0
    ) {
      throw new BadRequestError('Uploaded file is empty.');
    }

    // Select the MongoDB field according to the asset type.
    let updatedBook: BookDocument | null = null;

    switch (dto.assetType) {
      case 'coverImage':
        updatedBook = await this._bookRepository.updateById(book._id, {
          coverImage: {
            key: dto.key,
          },
        });
        break;

      case 'promotionalVideo':
        updatedBook = await this._bookRepository.updateById(book._id, {
          promotionalVideo: {
            key: dto.key,
            durationSeconds: dto.durationSeconds,
          },
        });
        break;

      case 'audioPreview':
        updatedBook = await this._bookRepository.updateById(book._id, {
          audioPreview: {
            key: dto.key,
            durationSeconds: dto.durationSeconds,
          },
        });
        break;
    }

    if (!updatedBook) {
      throw new NotFoundError(BOOK_MESSAGES.NOT_FOUND);
    }

    return {
      assetType: dto.assetType,
      key: dto.key,
    };
  }

  private async validateUploadedMedia(
    key: string,
    allowedContentTypes: readonly string[],
    expectedExtensions: Readonly<Record<string, string>>,
    mediaLabel: string,
  ): Promise<void> {

    const metadata = await this._storageService.getObjectMetadata(key);

    if (!metadata) {
      throw new BadRequestError(
        `${mediaLabel} was not found in storage. Please upload it again.`,
      );
    }

    if (
      !metadata.contentType ||
      !allowedContentTypes.includes(metadata.contentType)
    ) {
      throw new BadRequestError(
        `${mediaLabel} has an unsupported content type.`,
      );
    }

    const expectedExtension = expectedExtensions[metadata.contentType];

    const fileName = key.split('/').pop() ?? '';
    const extensionIndex = fileName.lastIndexOf('.');

    const actualExtension =
      extensionIndex > 0
        ? fileName.slice(extensionIndex + 1).toLowerCase()
        : '';

    if (
      !expectedExtension ||
      actualExtension !== expectedExtension.toLowerCase()
    ) {
      throw new BadRequestError(
        `${mediaLabel} has an invalid file extension.`,
      );
    }

    if (
      metadata.contentLength === undefined ||
      !Number.isInteger(metadata.contentLength) ||
      metadata.contentLength <= 0
    ) {
      throw new BadRequestError(
        `${mediaLabel} is empty or has an invalid file size.`,
      );
    }
  }
  async submitBook(
    userId: Types.ObjectId,
    bookId: string,
  ): Promise<ISubmitBookResponseDTO> {

    const publisher = await this._publisherRepository.findByUserId(userId);

    if (!publisher) {
      throw new NotFoundError(PUBLISHER_MESSAGES.PROFILE_NOT_FOUND);
    }

    if (
      publisher.verification.status !== PublisherVerificationStatus.APPROVED
    ) {
      throw new ForbiddenError(
        'Your publisher account must be approved before submitting books.',
      );
    }

    if (!Types.ObjectId.isValid(bookId)) {
      throw new BadRequestError(BOOK_MESSAGES.INVALID_ID);
    }

    const book = await this._bookRepository.findByIdAndPublisherId(
      new Types.ObjectId(bookId),
      publisher._id,
    );

    if (!book) {
      throw new NotFoundError(BOOK_MESSAGES.NOT_FOUND);
    }

    const submittableStatuses: BookStatus[] = [
      BookStatus.DRAFT,
      BookStatus.REJECTED,
    ];

    if (!submittableStatuses.includes(book.status)) {
      throw new ForbiddenError(
        'Only draft or rejected books can be submitted for review.',
      );
    }

    if (!book.title.trim() || !book.description.trim()) {
      throw new BadRequestError(
        'Book title and description are required.',
      );
    }

    // Check the saved draft against the same rules as create and update.
    const submissionFields = bookSubmissionFieldsSchema.safeParse({
      authorIds: book.authorIds.map((id) => id.toString()),
      previewText: book.previewText,
    });

    if (!submissionFields.success) {
      throw new BadRequestError(
        submissionFields.error.issues[0]?.message ?? 'Book details are invalid.',
      );
    }

    if (book.categoryIds.length === 0) {
      throw new BadRequestError('At least one category is required.');
    }

    const uniqueCategoryIds = new Set(
      book.categoryIds.map((categoryId) => categoryId.toString()),
    );

    if (uniqueCategoryIds.size !== book.categoryIds.length) {
      throw new BadRequestError(BOOK_MESSAGES.DUPLICATE_CATEGORIES);
    }

    const activeCategories =
      await this._categoryRepository.findActiveByIds(book.categoryIds);

    if (activeCategories.length !== book.categoryIds.length) {
      throw new BadRequestError(
        'One or more categories are invalid or inactive. Please select active categories.',
      );
    }

    const authors = await Promise.all(
      book.authorIds.map((authorId) =>
        this._authorRepository.findByIdAndPublisherId(
          authorId,
          publisher._id,
        ),
      ),
    );

    if (authors.some((author) => !author)) {
      throw new BadRequestError(BOOK_MESSAGES.INVALID_PUBLISHER_AUTHORS);
    }

    const coverImageKey = book.coverImage?.key;

    if (!coverImageKey) {
      throw new BadRequestError(
        'A cover image is required before submitting the book.',
      );
    }

    await this.validateUploadedMedia(
      coverImageKey,
      BOOK_ASSET_CONFIG.coverImage.allowedContentTypes,
      BOOK_ASSET_CONFIG.coverImage.extensions,
      'Cover image',
    );

    const promotionalVideo = book.promotionalVideo;

    if (!promotionalVideo?.key) {
      throw new BadRequestError(
        'A promotional video is required before submitting the book.',
      );
    }

    if (
      !Number.isInteger(promotionalVideo.durationSeconds) ||
      promotionalVideo.durationSeconds <= 0
    ) {
      throw new BadRequestError(
        'Promotional video must have a valid duration.',
      );
    }

    await this.validateUploadedMedia(
      promotionalVideo.key,
      BOOK_ASSET_CONFIG.promotionalVideo.allowedContentTypes,
      BOOK_ASSET_CONFIG.promotionalVideo.extensions,
      'Promotional video',
    );

    const audioPreview = book.audioPreview;

    if (!audioPreview?.key) {
      throw new BadRequestError(
        'A promotional audio preview is required before submitting the book.',
      );
    }

    if (
      !Number.isInteger(audioPreview.durationSeconds) ||
      audioPreview.durationSeconds <= 0
    ) {
      throw new BadRequestError(
        'Promotional audio must have a valid duration.',
      );
    }

    await this.validateUploadedMedia(
      audioPreview.key,
      BOOK_ASSET_CONFIG.audioPreview.allowedContentTypes,
      BOOK_ASSET_CONFIG.audioPreview.extensions,
      'Promotional audio preview',
    );

    const chapters = await this._bookChapterRepository.findByBookId(
      book._id,
    );

    if (chapters.length === 0) {
      throw new BadRequestError(
        'At least one chapter is required before submitting the book.',
      );
    }

    for (const chapter of chapters) {
      if (!chapter.title.trim() || !chapter.readingContent.trim()) {
        throw new BadRequestError(
          `Chapter ${chapter.chapterNumber} must have a title and reading content.`,
        );
      }

      const chapterAudio = chapter.media?.audio;

      if (!chapterAudio?.key) {
        throw new BadRequestError(
          `Chapter ${chapter.chapterNumber} is missing audio.`,
        );
      }

      if (
        !Number.isInteger(chapterAudio.durationSeconds) ||
        chapterAudio.durationSeconds <= 0
      ) {
        throw new BadRequestError(
          `Chapter ${chapter.chapterNumber} has an invalid audio duration.`,
        );
      }

      await this.validateUploadedMedia(
        chapterAudio.key,
        ['audio/mpeg'],
        { 'audio/mpeg': 'mp3' },
        `Chapter ${chapter.chapterNumber} audio`,
      );

      const chapterVideo = chapter.media?.video;

      if (!chapterVideo?.key) {
        throw new BadRequestError(
          `Chapter ${chapter.chapterNumber} is missing video.`,
        );
      }

      if (
        !Number.isInteger(chapterVideo.durationSeconds) ||
        chapterVideo.durationSeconds <= 0
      ) {
        throw new BadRequestError(
          `Chapter ${chapter.chapterNumber} has an invalid video duration.`,
        );
      }
      await this.validateUploadedMedia(
        chapterVideo.key,
        ['video/mp4'],
        { 'video/mp4': 'mp4' },
        `Chapter ${chapter.chapterNumber} video`,
      );
    }

    book.status = BookStatus.PENDING_REVIEW;
    book.submittedAt = new Date();
    book.submissionCount += 1;

    book.set({
      reviewedAt: undefined,
      reviewedBy: undefined,
      rejectionReason: undefined,
    });

    try {
      const submittedBook = await book.save();

      return {
        id: submittedBook._id.toString(),
        title: submittedBook.title,
        slug: submittedBook.slug,
        status: submittedBook.status,
        submittedAt: submittedBook.submittedAt,
        submissionCount: submittedBook.submissionCount,
      };
    } catch (error) {
      if (error instanceof mongoose.Error.DocumentNotFoundError) {
        throw new NotFoundError(BOOK_MESSAGES.NOT_FOUND);
      }
      throw error;
    }
  }

  async getAdminBooks(
    query: IGetAdminBooksQueryDTO,
  ): Promise<IGetAdminBooksResultDTO> {
    const { books, total } = await this._bookRepository.findAdminBooks(query);

    return {
      books,
      pagination: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.ceil(total / query.limit),
      },
    };
  }

  async getPublishedBooks({
    page,
    limit,
    categoryId,
    search,
  }: IGetPublishedBooksQueryDTO): Promise<IGetPublishedBooksResultDTO> {
    const categoryObjectId = categoryId
      ? new Types.ObjectId(categoryId)
      : undefined;
    if (categoryObjectId) {
      const [category] = await this._categoryRepository.findActiveByIds([
        categoryObjectId,
      ]);
      if (!category) {
        return {
          books: [],
          pagination: { page, limit, total: 0, totalPages: 0 },
        };
      }
    }

    const { books, total } = await this._bookRepository.findPublishedBooks({
      page,
      limit,
      ...(categoryObjectId && { categoryId: categoryObjectId }),
      ...(search && { search }),
    });

    const ratingSummaries = await this.getRatingSummaries(
      books.map((book) => new Types.ObjectId(book.id)),
    );
    const cards = await Promise.all(
      books.map((book) =>
        this.toPublishedBookCard(book, ratingSummaries.get(book.id)),
      ),
    );

    return {
      books: cards,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  }

  async getPublishedBookCardsByIds(
    bookIds: readonly Types.ObjectId[],
  ): Promise<IPublishedBookListItemDTO[]> {
    const cards = await this.getPublishedBookCardsWithPricesByIds(bookIds);
    return cards.map(({ book }) => book);
  }

  async getPublishedBookCardsWithPricesByIds(
    bookIds: readonly Types.ObjectId[],
  ): Promise<{ book: IPublishedBookListItemDTO; unitPriceInPaise: number }[]> {
    if (bookIds.length === 0) return [];

    const { books } = await this._bookRepository.findPublishedBooks({
      page: 1,
      limit: bookIds.length,
      bookIds,
    });

    const ratingSummaries = await this.getRatingSummaries(
      books.map((book) => new Types.ObjectId(book.id)),
    );

    return Promise.all(
      books.map(async (book) => ({
        book: await this.toPublishedBookCard(book, ratingSummaries.get(book.id)),
        unitPriceInPaise: book.salePriceInPaise ?? book.priceInPaise,
      })),
    );
  }

  private async getRatingSummaries(
    bookIds: readonly Types.ObjectId[],
  ): Promise<Map<string, IBookRatingSummaryDTO>> {
    if (bookIds.length === 0) return new Map();

    const summaries =
      await this._bookRatingReviewRepository.findRatingSummariesByBookIds(
        bookIds,
      );

    return new Map(
      summaries.map(({ bookId, averageRating, totalRatings }) => [
        bookId.toString(),
        { averageRating, totalRatings },
      ]),
    );
  }

  private async toPublishedBookCard(
    book: IPublishedBookListRow,
    ratingSummary: IBookRatingSummaryDTO = {
      averageRating: null,
      totalRatings: 0,
    },
  ): Promise<IPublishedBookListItemDTO> {
    const coverImageUrl = await this.signPublicBookAsset(
      book.publisherId,
      book.id,
      'coverImage',
      book.coverImageKey,
    );

    return {
      id: book.id,
      ratingSummary,
      slug: book.slug,
      title: book.title,
      authorNames: book.authorNames,
      categories: book.categories,
      language: book.language?.trim() || null,
      coverImageUrl,
      price: book.priceInPaise / 100,
      salePrice:
        book.salePriceInPaise === null ? null : book.salePriceInPaise / 100,
    };
  }

  async getPublishedBookDetails(
    slug: string,
  ): Promise<IPublishedBookDetailsDTO> {
    const book = await this._bookRepository.findPublishedBookBySlug(slug);
    if (!book) {
      throw new NotFoundError(BOOK_MESSAGES.NOT_FOUND);
    }

    const bookId = book._id.toString();
    const publisherId = book.publisherId.toString();
    const [
      publisher,
      authors,
      categories,
      chapters,
      coverImageUrl,
      videoUrl,
      audioUrl,
      ratingSummaries,
    ] = await Promise.all([
      this._publisherRepository.findById(book.publisherId),
      Promise.all(
        (book.authorIds ?? []).map((authorId) =>
          this._authorRepository.findByIdAndPublisherId(
            authorId,
            book.publisherId,
          ),
        ),
      ),
      this._categoryRepository.findActiveByIds(book.categoryIds ?? []),
      this._bookChapterRepository.findOverviewByBookId(book._id),
      this.signPublicBookAsset(
        publisherId,
        bookId,
        'coverImage',
        book.coverImage?.key,
      ),
      this.signPublicBookAsset(
        publisherId,
        bookId,
        'promotionalVideo',
        book.promotionalVideo?.key,
      ),
      this.signPublicBookAsset(
        publisherId,
        bookId,
        'audioPreview',
        book.audioPreview?.key,
      ),
      this.getRatingSummaries([book._id]),
    ]);

    // Use the organization's name for organization publishers.
    const publisherName =
      publisher?.publisherType === PublisherType.INDIVIDUAL
        ? (await this._userRepository.findById(publisher.userId))?.name
        : publisher?.organizationName;

    return {
      id: bookId,
      slug: book.slug,
      ratingSummary: ratingSummaries.get(bookId) ?? {
        averageRating: null,
        totalRatings: 0,
      },
      title: book.title,
      description: book.description,
      publisherName: publisherName?.trim() || null,
      authorNames: authors.flatMap((author) => (author ? [author.name] : [])),
      categories: categories.map((category) => ({
        id: category._id.toString(),
        name: category.name,
      })),
      language: book.language?.trim() || null,
      coverImageUrl,
      price: book.priceInPaise / 100,
      salePrice:
        book.salePriceInPaise == null ? null : book.salePriceInPaise / 100,
      previewText: book.previewText ?? '',
      promotionalVideo:
        videoUrl && book.promotionalVideo
          ? {
              url: videoUrl,
              durationSeconds: book.promotionalVideo.durationSeconds,
            }
          : null,
      audioPreview:
        audioUrl && book.audioPreview
          ? {
              url: audioUrl,
              durationSeconds: book.audioPreview.durationSeconds,
            }
          : null,
      totalChapters: chapters.length,
      chapters: chapters.map((chapter) => ({
        chapterNumber: chapter.chapterNumber,
        title: chapter.title,
        ...(chapter.summary ? { summary: chapter.summary } : {}),
        formats: {
          text: chapter.formats.text,
          audio: chapter.formats.audio,
          video: chapter.formats.video,
        },
      })),
    };
  }

  private async signPublicBookAsset(
    publisherId: string,
    bookId: string,
    assetType: BookAssetType,
    key: string | null | undefined,
  ): Promise<string | null> {
    const { visibility, folder } = BOOK_ASSET_CONFIG[assetType];
    const prefix = `publishers/${publisherId}/books/${bookId}/${visibility}/${folder}/`;

    // Only sign files directly inside this book's public asset folder.
    if (visibility !== 'public' || !key?.startsWith(prefix)) return null;

    const fileName = key.slice(prefix.length);
    if (
      !fileName ||
      /[/\\]/.test(fileName) ||
      fileName === '.' ||
      fileName === '..'
    ) {
      return null;
    }

    return this._storageService.generateDownloadUrl(
      key,
      PUBLIC_BOOK_ASSET_URL_EXPIRY_SECONDS,
    );
  }

  async getAdminBookDetails(bookId: string): Promise<IAdminBookDetailsDTO> {
    if (!Types.ObjectId.isValid(bookId)) {
      throw new BadRequestError(BOOK_MESSAGES.INVALID_ID);
    }

    const book = await this._bookRepository.findById(new Types.ObjectId(bookId));
    if (!book || book.status === BookStatus.DRAFT) {
      throw new NotFoundError(BOOK_MESSAGES.NOT_FOUND);
    }

    const [details, publisher, authors, categories, chapters, reviewer] =
      await Promise.all([
        this.toBookDetails(book),
        this._publisherRepository.findById(book.publisherId),
        Promise.all(
          book.authorIds.map((id) =>
            this._authorRepository.findByIdAndPublisherId(id, book.publisherId),
          ),
        ),
        Promise.all(
          book.categoryIds.map((id) => this._categoryRepository.findById(id)),
        ),
        this._bookChapterRepository.findByBookId(book._id),
        book.reviewedBy ? this._userRepository.findById(book.reviewedBy) : null,
      ]);

    const publisherName =
      publisher?.organizationName ??
      (publisher ? (await this._userRepository.findById(publisher.userId))?.name : null);

    return {
      ...details,
      status: book.status,
      publisher: { id: book.publisherId.toString(), name: publisherName ?? null },
      authors: authors.flatMap((author) =>
        author ? [{ id: author._id.toString(), name: author.name }] : [],
      ),
      categories: categories.flatMap((category) =>
        category ? [{ id: category._id.toString(), name: category.name }] : [],
      ),
      chapters: chapters.map((chapter) => ({
        id: chapter._id.toString(),
        chapterNumber: chapter.chapterNumber,
        title: chapter.title,
        ...(chapter.summary !== undefined ? { summary: chapter.summary } : {}),
      })),
      reviewedBy: book.reviewedBy?.toString() ?? null,
      reviewerName: reviewer?.name ?? null,
    };
  }

  async reviewBook(
    adminId: Types.ObjectId,
    bookId: string,
    review: IReviewBookDTO,
  ): Promise<IReviewBookResultDTO> {
    if (!Types.ObjectId.isValid(bookId)) {
      throw new BadRequestError(BOOK_MESSAGES.INVALID_ID);
    }

    const { submissionCount } = review;
    if (!Number.isSafeInteger(submissionCount) || submissionCount < 1) {
      throw new BadRequestError('Submission count must be a positive integer.');
    }

    let decision = review;
    if (review.action === 'reject') {
      const reason = review.reason.trim();
      if (!reason || reason.length > 1000) {
        throw new BadRequestError(
          'Rejection reason must be 1 to 1,000 characters.',
        );
      }
      decision = { ...review, reason };
    }

    const id = new Types.ObjectId(bookId);
    const reviewed = await this._bookRepository.applyReviewDecision(
      id,
      adminId,
      submissionCount,
      decision,
    );

    if (!reviewed) {
      const current = await this._bookRepository.findById(id);
      if (!current) {
        throw new NotFoundError(BOOK_MESSAGES.NOT_FOUND);
      }
      if (
        review.action === 'publish' &&
        current.submissionCount === submissionCount &&
        current.status === BookStatus.APPROVED &&
        !current.reviewedBy?.equals(adminId)
      ) {
        throw new ForbiddenError(
          'Only the admin who verified this book can publish it.',
        );
      }
      throw new ConflictError(
        'This action is unavailable for the current book submission. Refresh and try again.',
      );
    }

    return {
      id: reviewed._id.toString(),
      status: reviewed.status,
      submissionCount: reviewed.submissionCount,
      reviewedBy: reviewed.reviewedBy?.toString() ?? null,
      reviewedAt: reviewed.reviewedAt ?? null,
      rejectionReason: reviewed.rejectionReason ?? null,
      publishedAt: reviewed.publishedAt ?? null,
    };
  }

  async getPublisherBooks(
    userId: Types.ObjectId,
    options: IGetPublisherBooksQueryDTO,
  ): Promise<IGetPublisherBooksResultDTO> {
    const publisher = await this._publisherRepository.findByUserId(userId);

    if (!publisher) {
      throw new NotFoundError(PUBLISHER_MESSAGES.PROFILE_NOT_FOUND);
    }

    const result: IPaginatedBooksResult =
      await this._bookRepository.findByPublisherIdPaginated(
        publisher._id,
        options,
      );

    const books = await Promise.all(
      result.books.map(async (book) => {
        const coverImageUrl = book.coverImage?.key
          ? await this._storageService.generateDownloadUrl(
              book.coverImage.key,
              PUBLIC_BOOK_ASSET_URL_EXPIRY_SECONDS,
            )
          : null;

        return {
          id: book._id.toString(),
          title: book.title,
          slug: book.slug,
          status: book.status,

          coverImage: coverImageUrl
            ? { url: coverImageUrl }
            : null,

          price: book.priceInPaise / 100,

          salePrice:
            book.salePriceInPaise !== undefined
              ? book.salePriceInPaise / 100
              : null,

          totalChapters: book.totalChapters,
          createdAt: book.createdAt,
          updatedAt: book.updatedAt,
          submittedAt: book.submittedAt ?? null,
        };
      }),
    );

    return {
      books,
      pagination: {
        page: options.page,
        limit: options.limit,
        total: result.total,
        totalPages: Math.ceil(result.total / options.limit),
      },
    };
  }

  async getPublisherBookDetails(
    userId: Types.ObjectId,
    bookId: string,
  ): Promise<IPublisherBookDetailsDTO> {

    const publisher = await this._publisherRepository.findByUserId(userId);

    if (!publisher) {
      throw new NotFoundError(PUBLISHER_MESSAGES.PROFILE_NOT_FOUND);
    }

    if (!Types.ObjectId.isValid(bookId)) {
      throw new BadRequestError(BOOK_MESSAGES.INVALID_ID);
    }

    const book = await this._bookRepository.findByIdAndPublisherId(
      new Types.ObjectId(bookId),
      publisher._id,
    );

    if (!book) {
      throw new NotFoundError(BOOK_MESSAGES.NOT_FOUND);
    }

    return this.toBookDetails(book);
  }

  private async toBookDetails(
    book: BookDocument,
  ): Promise<IPublisherBookDetailsDTO> {
    const [
      coverImageUrl,
      promotionalVideoUrl,
      audioPreviewUrl,
    ] = await Promise.all([
      book.coverImage?.key
        ? this._storageService.generateDownloadUrl(
            book.coverImage.key,
            PUBLIC_BOOK_ASSET_URL_EXPIRY_SECONDS,
          )
        : null,

      book.promotionalVideo?.key
        ? this._storageService.generateDownloadUrl(
            book.promotionalVideo.key,
            PUBLIC_BOOK_ASSET_URL_EXPIRY_SECONDS,
          )
        : null,

      book.audioPreview?.key
        ? this._storageService.generateDownloadUrl(
            book.audioPreview.key,
            PUBLIC_BOOK_ASSET_URL_EXPIRY_SECONDS,
          )
        : null,
    ]);

    return {
      id: book._id.toString(),
      title: book.title,
      slug: book.slug,
      description: book.description,

      authorIds: book.authorIds.map((authorId) =>
        authorId.toString(),
      ),

      categoryIds: book.categoryIds.map((categoryId) =>
        categoryId.toString(),
      ),

      coverImage: coverImageUrl
        ? { url: coverImageUrl }
        : null,

      promotionalVideo:
        book.promotionalVideo && promotionalVideoUrl
          ? {
              url: promotionalVideoUrl,
              durationSeconds: book.promotionalVideo.durationSeconds,
            }
          : null,

      audioPreview:
        book.audioPreview && audioPreviewUrl
          ? {
              url: audioPreviewUrl,
              durationSeconds: book.audioPreview.durationSeconds,
            }
          : null,

      previewText: book.previewText,

      price: book.priceInPaise / 100,

      salePrice:
        book.salePriceInPaise !== undefined
          ? book.salePriceInPaise / 100
          : null,

      language: book.language,

      status: book.status,
      totalChapters: book.totalChapters,

      submissionCount: book.submissionCount,
      submittedAt: book.submittedAt ?? null,
      reviewedAt: book.reviewedAt ?? null,
      rejectionReason: book.rejectionReason ?? null,
      publishedAt: book.publishedAt ?? null,

      createdAt: book.createdAt,
      updatedAt: book.updatedAt,
    };
  }
}

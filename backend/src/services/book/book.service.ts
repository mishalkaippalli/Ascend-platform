import slugify from 'slugify';
import { Types } from 'mongoose';

import type { ICreateBookDTO, IUpdateBookDTO } from '../../dtos/book.dto';
import type { IBookRepository } from '../../interfaces/repository/IBookRepository';
import type { IPublisherRepository } from '../../interfaces/repository/IPublisherRepository';
import type { IBookChapterRepository } from '../../interfaces/repository/IBookChapterRepository';
import type { IBookService } from '../../interfaces/service/book/IBookService';

import { BookStatus } from '../../types/book.types';
import { PublisherVerificationStatus } from '../../types/publisher.types';

import { BadRequestError } from '../../errors/bad-request.error';
import { ForbiddenError } from '../../errors/forbidden.error';
import { NotFoundError } from '../../errors/not-found.error';

import type { BookDocument, IBook} from '../../models/book/book.model';
import type { IAuthorRepository } from '../../interfaces/repository/IAuthorRepository';

import { IStorageService } from '../../interfaces/service/storage/IStorageService.js';

import { randomUUID } from 'node:crypto';

import type {
  IGenerateBookAssetUploadUrlDTO,
  IGenerateBookAssetUploadUrlResponseDTO,
  ICompleteBookAssetUploadDTO,
  ICompleteBookAssetUploadResponseDTO,
} from '../../dtos/book-asset.dto.js';

import { BOOK_ASSET_CONFIG } from '../../constants/book-asset.constants.js';

export class BookService implements IBookService {
  constructor(
    private readonly _bookRepository: IBookRepository,
    private readonly _publisherRepository: IPublisherRepository,
    private readonly _authorRepository: IAuthorRepository,
    private readonly _storageService: IStorageService,
    private readonly _bookChapterRepository: IBookChapterRepository,
  ) {}

  async createBook(
    userId: Types.ObjectId,
    data: ICreateBookDTO,
  ): Promise<BookDocument> {
    const publisher = await this._publisherRepository.findByUserId(userId);

    if (!publisher) {
      throw new NotFoundError('Publisher profile not found.');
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
      throw new BadRequestError('Book title is required.');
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
      throw new BadRequestError(
        'The book title must contain characters that can form a slug.',
      );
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
      throw new BadRequestError(
        'Sale price must be lower than the regular price.',
      );
    }

    const categoryIds = data.categoryIds.map((categoryId) => {
      if (!Types.ObjectId.isValid(categoryId)) {
        throw new BadRequestError('One or more category IDs are invalid.');
      }

      return new Types.ObjectId(categoryId);
    });

    const authorIds = data.authorIds.map((authorId) => {
      if (!Types.ObjectId.isValid(authorId)) {
        throw new BadRequestError('One or more author IDs are invalid.');
      }

      return new Types.ObjectId(authorId);
    });

    if (authorIds.length === 0) {
      throw new BadRequestError('At least one author is required.');
    }

    const uniqueAuthorIds = new Set(authorIds.map((id) => id.toString()));

    if (uniqueAuthorIds.size !== authorIds.length) {
      throw new BadRequestError('Duplicate authors are not allowed.');
    }

    const authors = await Promise.all(
      authorIds.map((authorId) =>
        this._authorRepository.findByIdAndPublisherId(authorId, publisher._id),
      ),
    );

    if (authors.some((author) => !author)) {
      throw new BadRequestError(
        'One or more authors are invalid or do not belong to your publisher account.',
      );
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

   return this._bookRepository.create(bookData);
  }

  async updateBook(
    userId: Types.ObjectId,
    bookId: string,
    data: IUpdateBookDTO,
  ): Promise<BookDocument> {
    // 1. Find the publisher.
    const publisher = await this._publisherRepository.findByUserId(userId);

    if (!publisher) {
      throw new NotFoundError('Publisher profile not found.');
    }

    if (
      publisher.verification.status !== PublisherVerificationStatus.APPROVED
    ) {
      throw new ForbiddenError(
        'Your publisher account must be approved before updating books.',
      );
    }

    if (!Types.ObjectId.isValid(bookId)) {
      throw new BadRequestError('Invalid book ID.');
    }

    const bookObjectId = new Types.ObjectId(bookId);

    // 4. Find a book belonging to this publisher.
    const book = await this._bookRepository.findByIdAndPublisherId(
      bookObjectId,
      publisher._id,
    );

    if (!book) {
      throw new NotFoundError('Book not found.');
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
        throw new BadRequestError('Book title is required.');
      }

      updateData.title = title;

      if (title !== book.title) {
        const baseSlug = slugify(title, {
          lower: true,
          strict: true,
          trim: true,
        });

        if (!baseSlug) {
          throw new BadRequestError(
            'The book title must contain characters that can form a slug.',
          );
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
          throw new BadRequestError('One or more author IDs are invalid.');
        }

        return new Types.ObjectId(authorId);
      });

      const uniqueAuthorIds = new Set(
        authorIds.map((id) => id.toString()),
      );

      if (uniqueAuthorIds.size !== authorIds.length) {
        throw new BadRequestError('Duplicate authors are not allowed.');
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
        throw new BadRequestError(
          'One or more authors are invalid or do not belong to your publisher account.',
        );
      }

      updateData.authorIds = authorIds;
    }

    if (data.categoryIds !== undefined) {
      const categoryIds = data.categoryIds.map((categoryId) => {
        if (!Types.ObjectId.isValid(categoryId)) {
          throw new BadRequestError('One or more category IDs are invalid.');
        }

        return new Types.ObjectId(categoryId);
      });

      const uniqueCategoryIds = new Set(
        categoryIds.map((id) => id.toString()),
      );

      if (uniqueCategoryIds.size !== categoryIds.length) {
        throw new BadRequestError('Duplicate categories are not allowed.');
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

    let effectiveSalePriceInPaise = book.salePriceInPaise;

    if (data.salePrice !== undefined) {
      const salePriceInPaise = toPaise(data.salePrice, 'Sale price');

      effectiveSalePriceInPaise = salePriceInPaise;
      updateData.salePriceInPaise = salePriceInPaise;
    }

    if (
      effectiveSalePriceInPaise !== undefined &&
      effectiveSalePriceInPaise >= effectivePriceInPaise
    ) {
      throw new BadRequestError(
        'Sale price must be lower than the regular price.',
      );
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

    const updatedBook = await this._bookRepository.updateById(
      book._id,
      updateData,
    );

    if (!updatedBook) {
      throw new NotFoundError('Book not found.');
    }

    return updatedBook;
  }

  async generateAssetUploadUrl(
    userId: Types.ObjectId,
    bookId: string,
    dto: IGenerateBookAssetUploadUrlDTO,
  ): Promise<IGenerateBookAssetUploadUrlResponseDTO> {
    const publisher = await this._publisherRepository.findByUserId(userId);

    if (!publisher) {
      throw new NotFoundError('Publisher profile not found.');
    }

    if (
      publisher.verification.status !== PublisherVerificationStatus.APPROVED
    ) {
      throw new ForbiddenError(
        'Your publisher account must be approved before uploading book assets.',
      );
    }

    if (!Types.ObjectId.isValid(bookId)) {
      throw new BadRequestError('Invalid book ID.');
    }

    const bookObjectId = new Types.ObjectId(bookId);

    const book = await this._bookRepository.findByIdAndPublisherId(
      bookObjectId,
      publisher._id,
    );

    if (!book) {
      throw new NotFoundError('Book not found.');
    }

    const editableStatuses: BookStatus[] = [
      BookStatus.DRAFT,
      BookStatus.REJECTED,
    ];

    if (!editableStatuses.includes(book.status)) {
      throw new ForbiddenError(
        'Book assets can only be modified while the book is in draft or rejected status.',
      );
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
      throw new NotFoundError('Publisher profile not found.');
    }

    if (
      publisher.verification.status !== PublisherVerificationStatus.APPROVED
    ) {
      throw new ForbiddenError(
        'Your publisher account must be approved before completing asset uploads.',
      );
    }

    if (!Types.ObjectId.isValid(bookId)) {
      throw new BadRequestError('Invalid book ID.');
    }

    const bookObjectId = new Types.ObjectId(bookId);

    const book = await this._bookRepository.findByIdAndPublisherId(
      bookObjectId,
      publisher._id,
    );

    if (!book) {
      throw new NotFoundError('Book not found.');
    }

    const editableStatuses: BookStatus[] = [
      BookStatus.DRAFT,
      BookStatus.REJECTED,
    ];

    if (!editableStatuses.includes(book.status)) {
      throw new ForbiddenError(
        'Book assets can only be modified while the book is in draft or rejected status.',
      );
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
      throw new NotFoundError('Book not found.');
    }

    return {
      assetType: dto.assetType,
      key: dto.key,
    };
  }

  private async validateUploadedMedia(
  key: string,
  allowedContentTypes: readonly string[],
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
  ): Promise<BookDocument> {

    const publisher = await this._publisherRepository.findByUserId(userId);

    if (!publisher) {
      throw new NotFoundError('Publisher profile not found.');
    }

    if (
      publisher.verification.status !== PublisherVerificationStatus.APPROVED
    ) {
      throw new ForbiddenError(
        'Your publisher account must be approved before submitting books.',
      );
    }

    if (!Types.ObjectId.isValid(bookId)) {
      throw new BadRequestError('Invalid book ID.');
    }

    const book = await this._bookRepository.findByIdAndPublisherId(
      new Types.ObjectId(bookId),
      publisher._id,
    );

    if (!book) {
      throw new NotFoundError('Book not found.');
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

    if (book.authorIds.length === 0) {
      throw new BadRequestError('At least one author is required.');
    }

    if (book.categoryIds.length === 0) {
      throw new BadRequestError('At least one category is required.');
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
      throw new BadRequestError(
        'One or more authors are invalid or do not belong to your publisher account.',
      );
    }

    if (!book.previewText?.trim()) {
        throw new BadRequestError(
            "Preview text is required before submitting the book."
        );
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

    // Validate chapter content.
    for (const chapter of chapters) {
      if (!chapter.title.trim() || !chapter.readingContent.trim()) {
        throw new BadRequestError(
          `Chapter ${chapter.chapterNumber} must have a title and reading content.`,
        );
      }
    }

    // Update submission information.
    book.status = BookStatus.PENDING_REVIEW;
    book.submittedAt = new Date();
    book.submissionCount += 1;

    // Clear previous review information during resubmission.
    book.set({
      reviewedAt: undefined,
      reviewedBy: undefined,
      rejectionReason: undefined,
    });

    // Save and return the updated book.
    return await book.save();
  }
}

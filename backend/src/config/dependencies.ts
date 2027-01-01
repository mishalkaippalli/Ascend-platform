import { AuthController } from '../controllers/auth.controller';
import { UserController } from '../controllers/user.controller';
import { PublisherController } from '../controllers/publisher.controller';

import { IUserRepository } from '../interfaces/repository/IUserRepository';
import { IPublisherRepository } from '../interfaces/repository/IPublisherRepository';

import { UserRepository } from '../repositories/user.repository';
import { PublisherRepository } from '../repositories/publisher.repository';
import { RefreshSessionRepository } from '../repositories/refresh-session.repository';

import { IPublisherService } from '../interfaces/service/publisher/IPublisherService';

import { UserService } from '../services/user/user.service';
import { PublisherService } from '../services/publisher/publisher.service';

import { AuthService } from '../services/auth/auth.service';
import { Argon2PasswordHasher } from '../services/auth/argon2-password-hasher';
import { RedisOtpService } from '../services/auth/redis-otp.service';
import { NodemailerEmailService } from '../services/auth/nodemailer-email.service';
import { JwtTokenService } from '../services/auth/jwt-token.service';
import { Sha256RefreshTokenHasher } from '../services/auth/sha256-refresh-token-hasher';
import { RedisPasswordResetTokenService } from '../services/auth/redis-password-reset-token.service';

import { AuthenticateMiddleware } from '../middlewares/authenticate.middleware';
import { createAuthRateLimiter } from '../middlewares/auth-rate-limit.middleware';
import { AuthorizationMiddleware } from '../middlewares/authorization.middleware';

import { BookRepository } from '../repositories/book/book.repository';
import { IBookRepository } from '../interfaces/repository/IBookRepository';

import { IBookService } from '../interfaces/service/book/IBookService';
import { BookService } from '../services/book/book.service';

import { BookController } from '../controllers/book.controller';

import { MyBooksController } from '../controllers/my-books.controller';
import type { IMyBooksService } from '../interfaces/service/book/IMyBooksService';
import { MyBooksService } from '../services/book/my-books.service';

import { ReadingProgressController } from '../controllers/reading-progress.controller';
import type { IReadingProgressRepository } from '../interfaces/repository/IReadingProgressRepository';
import type { IReadingProgressService } from '../interfaces/service/book/IReadingProgressService';
import { ReadingProgressRepository } from '../repositories/reading-progress/reading-progress.repository';
import { ReadingProgressService } from '../services/book/reading-progress.service';

import { BookRatingReviewController } from '../controllers/book-rating-review.controller';
import type { IBookRatingReviewRepository } from '../interfaces/repository/IBookRatingReviewRepository';
import type { IBookRatingReviewService } from '../interfaces/service/book/IBookRatingReviewService';
import { BookRatingReviewRepository } from '../repositories/book/book-rating-review.repository';
import { BookRatingReviewService } from '../services/book/book-rating-review.service';

import { ChapterReadingPositionController } from '../controllers/chapter-reading-position.controller';
import type { IChapterReadingPositionRepository } from '../interfaces/repository/IChapterReadingPositionRepository';
import type { IChapterReadingPositionService } from '../interfaces/service/book/IChapterReadingPositionService';
import { ChapterReadingPositionRepository } from '../repositories/reading-progress/chapter-reading-position.repository';
import { ChapterReadingPositionService } from '../services/book/chapter-reading-position.service';

import { WishlistRepository } from '../repositories/wishlist/wishlist.repository';
import type { IWishlistRepository } from '../interfaces/repository/IWishlistRepository';
import type { IWishlistService } from '../interfaces/service/wishlist/IWishlistService';
import { WishlistService } from '../services/wishlist/wishlist.service';
import { WishlistController } from '../controllers/wishlist.controller';

import { CartRepository } from '../repositories/cart/cart.repository';
import type { ICartRepository } from '../interfaces/repository/ICartRepository';
import type { ICartService } from '../interfaces/service/cart/ICartService';
import { CartService } from '../services/cart/cart.service';
import { CartController } from '../controllers/cart.controller';

import { BookAccessRepository } from '../repositories/book-access/book-access.repository';
import type { IBookAccessRepository } from '../interfaces/repository/IBookAccessRepository';
import { OrderRepository } from '../repositories/order/order.repository';
import type { IOrderRepository } from '../interfaces/repository/IOrderRepository';
import type { IOrderService } from '../interfaces/service/order/IOrderService';
import { OrderService } from '../services/order/order.service';
import { OrderController } from '../controllers/order.controller';

import type { IPaymentGateway } from '../interfaces/service/payment/IPaymentGateway';
import type { IPaymentService } from '../interfaces/service/payment/IPaymentService';
import type { IPaymentWebhookGateway } from '../interfaces/service/payment/IPaymentWebhookGateway';
import { PaymentService } from '../services/payment/payment.service';
import { PaymentController } from '../controllers/payment.controller';
import { RazorpayPaymentGateway } from '../services/payment/razorpay-payment-gateway';
import { createRazorpayTestClient, getRazorpayWebhookSecret } from './razorpay';

import { BookChapterRepository } from '../repositories/book/book-chapter.repository';
import { IBookChapterRepository } from '../interfaces/repository/IBookChapterRepository';

import { BookChapterService } from '../services/book/book-chapter.service';
import { BookChapterController } from '../controllers/book-chapter.controller';
import { PurchasedBookController } from '../controllers/purchased-book.controller';

import { CategoryRepository } from '../repositories/category/category.repository';
import { ICategoryRepository } from '../interfaces/repository/ICategoryRepository';

import { CategoryService } from '../services/category/category.service';
import { ICategoryService } from '../interfaces/service/category/ICategoryService';

import { CategoryController } from '../controllers/category.controller';

import { AuthorRepository } from '../repositories/author.repository';
import { AuthorService } from '../services/publisher/author.service';

import { IAuthorRepository } from '../interfaces/repository/IAuthorRepository';
import { IAuthorService } from '../interfaces/service/publisher/IAuthorService';
import { AuthorController } from '../controllers/author.controller';

import { s3Client, s3BucketName, publicAssetBaseUrl } from './s3';
import { S3StorageService } from '../services/storage/S3StorageService';
import { IStorageService } from '../interfaces/service/storage/IStorageService';


import { StorageCleanupTaskRepository } from '../repositories/storage/storage-cleanup-task.repository';

import type {
  IStorageCleanupTaskRepository,
} from '../interfaces/repository/storage/IStorageCleanupTaskRepository';

import { StorageCleanupService } from '../services/storage/storage-cleanup.service';

import type {
  IStorageCleanupService,
} from '../interfaces/service/storage/IStorageCleanupService';

import { StorageCleanupCron } from '../cron/storage-cleanup.cron';
import {
  forgotPasswordByIp,
  loginByIp,
  loginByIpAndEmail,
  publisherSignupByIp,
  refreshByIp,
  resetPasswordByIp,
  signupByIp,
  verifyEmailOtpByIp,
  verifyResetOtpByIp,
} from './auth-rate-limit.config';
import { redisClient } from './redis';

// --------------------------------------------------
// Repositories
// --------------------------------------------------

const userRepository: IUserRepository = new UserRepository();

const publisherRepository: IPublisherRepository = new PublisherRepository();

const refreshSessionRepository = new RefreshSessionRepository();

const bookChapterRepository: IBookChapterRepository =
  new BookChapterRepository();

const bookRepository: IBookRepository = new BookRepository();

const wishlistRepository: IWishlistRepository = new WishlistRepository();

const cartRepository: ICartRepository = new CartRepository();

const bookAccessRepository: IBookAccessRepository = new BookAccessRepository();
const bookRatingReviewRepository: IBookRatingReviewRepository =
  new BookRatingReviewRepository();
const readingProgressRepository: IReadingProgressRepository =
  new ReadingProgressRepository();
const chapterReadingPositionRepository: IChapterReadingPositionRepository =
  new ChapterReadingPositionRepository();
const orderRepository: IOrderRepository = new OrderRepository();

const categoryRepository: ICategoryRepository = new CategoryRepository();

const authorRepository: IAuthorRepository = new AuthorRepository();

const storageCleanupTaskRepository: IStorageCleanupTaskRepository =
  new StorageCleanupTaskRepository();

// --------------------------------------------------
// Shared services / infrastructure
// --------------------------------------------------

export const paymentGateway: RazorpayPaymentGateway = new RazorpayPaymentGateway(
  createRazorpayTestClient,
  getRazorpayWebhookSecret,
);

const passwordHasher = new Argon2PasswordHasher();

const otpService = new RedisOtpService();

const emailService = new NodemailerEmailService();

const tokenService = new JwtTokenService();

const refreshTokenHasher = new Sha256RefreshTokenHasher();

const passwordResetTokenService = new RedisPasswordResetTokenService();

const storageService: IStorageService = new S3StorageService(
  s3Client,
  s3BucketName,
  publicAssetBaseUrl
);



// --------------------------------------------------
// Application services
// --------------------------------------------------

const userService = new UserService(
  userRepository,
  storageService,
  storageCleanupTaskRepository,
);

const authService = new AuthService(
  userRepository,
  passwordHasher,
  otpService,
  emailService,
  tokenService,
  refreshSessionRepository,
  refreshTokenHasher,
  passwordResetTokenService,
);

const publisherService: IPublisherService = new PublisherService(
  userRepository,
  publisherRepository,
  passwordHasher,
  otpService,
  emailService,
  storageService,
  storageCleanupTaskRepository,
);

const bookService: IBookService = new BookService(
  bookRepository,
  publisherRepository,
  authorRepository,
  storageService,
  bookChapterRepository,
  categoryRepository,
  storageCleanupTaskRepository,
  userRepository,
  bookRatingReviewRepository,
);

const bookChapterService = new BookChapterService(
  bookChapterRepository,
  bookRepository,
  publisherRepository,
  storageCleanupTaskRepository,
  storageService,
  bookAccessRepository,
  bookService,
);

const myBooksService: IMyBooksService = new MyBooksService(
  bookAccessRepository,
  bookService,
);

const readingProgressService: IReadingProgressService =
  new ReadingProgressService(
    readingProgressRepository,
    bookAccessRepository,
    bookRepository,
    bookChapterRepository,
  );

const bookRatingReviewService: IBookRatingReviewService =
  new BookRatingReviewService(
    bookRatingReviewRepository,
    bookAccessRepository,
    bookRepository,
  );

const chapterReadingPositionService: IChapterReadingPositionService =
  new ChapterReadingPositionService(
    chapterReadingPositionRepository,
    bookAccessRepository,
    bookRepository,
    bookChapterRepository,
  );

const wishlistService: IWishlistService = new WishlistService(
  wishlistRepository,
  bookRepository,
  bookService,
);

const cartService: ICartService = new CartService(
  cartRepository,
  bookRepository,
  bookService,
);

const orderService: IOrderService = new OrderService(
  cartRepository,
  bookRepository,
  bookAccessRepository,
  orderRepository,
);

const paymentGateways: ReadonlyMap<string, IPaymentGateway> = new Map([
  [paymentGateway.provider, paymentGateway],
]);

const paymentWebhookGateways: ReadonlyMap<string, IPaymentWebhookGateway> =
  new Map([[paymentGateway.provider, paymentGateway]]);

export const paymentService: IPaymentService = new PaymentService(
  orderRepository,
  paymentGateways,
  paymentGateway.provider,
  bookAccessRepository,
  cartRepository,
  paymentWebhookGateways,
);

const categoryService: ICategoryService = new CategoryService(
  categoryRepository,
);

const authorService: IAuthorService = new AuthorService(
  authorRepository,
  publisherRepository,
);

const storageCleanupService: IStorageCleanupService =
  new StorageCleanupService(
    storageCleanupTaskRepository,
    storageService,
  );

export const storageCleanupCron = new StorageCleanupCron(
  storageCleanupService,
);
// --------------------------------------------------
// Controllers
// --------------------------------------------------

export const authController = new AuthController(authService);

export const userController = new UserController(userService);

export const publisherController = new PublisherController(publisherService);

export const bookChapterController = new BookChapterController(
  bookChapterService,
);

export const bookController = new BookController(bookService);

export const myBooksController = new MyBooksController(myBooksService);

export const purchasedBookController = new PurchasedBookController(
  bookChapterService,
);

export const readingProgressController = new ReadingProgressController(
  readingProgressService,
);

export const bookRatingReviewController = new BookRatingReviewController(
  bookRatingReviewService,
);

export const chapterReadingPositionController =
  new ChapterReadingPositionController(chapterReadingPositionService);

export const wishlistController = new WishlistController(wishlistService);

export const cartController = new CartController(cartService);

export const orderController = new OrderController(orderService);

export const paymentController = new PaymentController(paymentService);

export const categoryController = new CategoryController(categoryService);

export const authorController = new AuthorController(authorService);

// --------------------------------------------------
// Middleware
// --------------------------------------------------

export function createLoginRateLimiters() {
  return {
    byIp: createAuthRateLimiter(redisClient, loginByIp),
    byIpAndEmail: createAuthRateLimiter(redisClient, loginByIpAndEmail),
    forgotPasswordByIp: createAuthRateLimiter(redisClient, forgotPasswordByIp),
    verifyResetOtpByIp: createAuthRateLimiter(redisClient, verifyResetOtpByIp),
    resetPasswordByIp: createAuthRateLimiter(redisClient, resetPasswordByIp),
    verifyEmailOtpByIp: createAuthRateLimiter(redisClient, verifyEmailOtpByIp),
    signupByIp: createAuthRateLimiter(redisClient, signupByIp),
    refreshByIp: createAuthRateLimiter(redisClient, refreshByIp),
  };
}

export function createPublisherSignupRateLimiter() {
  return createAuthRateLimiter(redisClient, publisherSignupByIp);
}

const authenticateMiddleware = new AuthenticateMiddleware(tokenService, userRepository);

const authorizationMiddleware = new AuthorizationMiddleware();

export { authenticateMiddleware, authorizationMiddleware };

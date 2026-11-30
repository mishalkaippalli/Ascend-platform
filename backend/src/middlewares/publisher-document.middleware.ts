import { RequestHandler } from 'express';
import multer from 'multer';
import { BadRequestError } from '../errors/bad-request.error';
import { MAX_REGISTRATION_DOCUMENT_SIZE } from '../validators/publisher.validator';

const parseDocument = multer({
  storage: multer.memoryStorage(),
  defParamCharset: 'utf8',
  limits: {
    fileSize: MAX_REGISTRATION_DOCUMENT_SIZE + 1,
    files: 1,
    fields: 5,
    fieldSize: 1024,
  },
}).single('registrationDocument');

export const uploadPublisherDocument: RequestHandler = (req, res, next) => {
  parseDocument(req, res, (error: unknown) => {
    if (
      error instanceof multer.MulterError &&
      error.code === 'LIMIT_FILE_SIZE'
    ) {
      return next(
        new BadRequestError('Registration document must be 10 MB or smaller'),
      );
    }
    if (error) {
      return next(
        new BadRequestError(
          'Submit a valid form with one registration document',
        ),
      );
    }
    if (!req.file) {
      return next(new BadRequestError('A registration document is required'));
    }
    next();
  });
};

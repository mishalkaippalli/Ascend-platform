import { RequestHandler } from 'express';
import multer from 'multer';
import { BadRequestError } from '../errors/bad-request.error';
import { MAX_PROFILE_PHOTO_SIZE } from '../validators/publisher.validator';

const parsePhoto = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_PROFILE_PHOTO_SIZE + 1,
    files: 1,
    fields: 0,
  },
}).single('photo');

export const uploadProfilePhoto: RequestHandler = (req, res, next) => {
  parsePhoto(req, res, (error: unknown) => {
    if (
      error instanceof multer.MulterError &&
      error.code === 'LIMIT_FILE_SIZE'
    ) {
      return next(new BadRequestError('Profile photo must be 5 MB or smaller'));
    }
    if (error) {
      return next(new BadRequestError('Submit a form with one profile photo'));
    }
    if (!req.file) {
      return next(new BadRequestError('A profile photo is required'));
    }
    if (req.file.size > MAX_PROFILE_PHOTO_SIZE) {
      return next(new BadRequestError('Profile photo must be 5 MB or smaller'));
    }
    next();
  });
};

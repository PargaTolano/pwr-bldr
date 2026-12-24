import { PICTURE_MAX_BYTES, PICTURE_MESSAGES } from "@pwr-bldr/shared";
import type { Request, RequestHandler } from "express";
import multer from "multer";
import { badRequest } from "./errorHandler";

export const MAX_IMAGES = 5;
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
export const IMAGE_MESSAGE = "Upload up to 5 JPEG, PNG, WebP or GIF images of at most 5 MB each.";

/**
 * A cross-site form can post multipart data but cannot set this header, so requiring it keeps
 * the CSRF protection that JSON bodies give the other routes.
 */
export const isUpload = (req: Request) =>
  req.get("X-Requested-With") === "pwr-bldr" &&
  !!req.get("content-type")?.startsWith("multipart/form-data");

const parse = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_IMAGE_BYTES, files: MAX_IMAGES, fields: 1, fieldSize: 100_000 },
}).array("images", MAX_IMAGES);

const FILE_LIMITS = ["LIMIT_FILE_SIZE", "LIMIT_FILE_COUNT", "LIMIT_UNEXPECTED_FILE"];

/** Reads a `data` text part and the `images` files into memory. */
export const exerciseUpload: RequestHandler = (req, res, next) => {
  if (!isUpload(req)) throw badRequest("The request could not be read.");
  parse(req, res, (error: unknown) => {
    if (!error) return next();
    const tooMuch = error instanceof multer.MulterError && FILE_LIMITS.includes(error.code);
    next(
      tooMuch
        ? badRequest(IMAGE_MESSAGE, { images: [IMAGE_MESSAGE] })
        : badRequest("The request could not be read."),
    );
  });
};

const parsePicture = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: PICTURE_MAX_BYTES, files: 1, fields: 1, fieldSize: 10_000 },
}).single("picture");

/** Reads a `data` text part and at most one `picture` file into memory. */
export const profileUpload: RequestHandler = (req, res, next) => {
  if (!isUpload(req)) throw badRequest("The request could not be read.");
  parsePicture(req, res, (error: unknown) => {
    if (!error) return next();
    const tooBig = error instanceof multer.MulterError && error.code === "LIMIT_FILE_SIZE";
    next(
      tooBig
        ? badRequest(PICTURE_MESSAGES.size, { picture: [PICTURE_MESSAGES.size] })
        : badRequest("The request could not be read."),
    );
  });
};

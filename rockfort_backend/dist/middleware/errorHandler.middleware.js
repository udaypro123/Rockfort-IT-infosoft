import multer from 'multer';
import mongoose from 'mongoose';
import jwt from 'jsonwebtoken';
const errorHandler = (cause, _req, res, _next) => {
    void _next;
    const error = cause instanceof Error ? cause : new Error('An unexpected error occurred');
    let statusCode = 500;
    let message = error.message;
    if (cause instanceof multer.MulterError) {
        statusCode = cause.code === 'LIMIT_FILE_SIZE' ? 413 : 400;
        message =
            cause.code === 'LIMIT_FILE_SIZE'
                ? 'File exceeds the 15 MB upload limit'
                : 'Unsupported or invalid document upload';
    }
    else if (cause instanceof mongoose.Error.CastError) {
        statusCode = 404;
        message = 'Resource not found';
    }
    else if (cause instanceof mongoose.Error.ValidationError) {
        statusCode = 400;
        message = Object.values(cause.errors)
            .map((validationError) => validationError.message)
            .join(', ');
    }
    else if (cause instanceof jwt.JsonWebTokenError) {
        statusCode = 401;
        message = 'Invalid token';
    }
    else if (typeof cause === 'object' &&
        cause !== null &&
        'code' in cause &&
        cause.code === 11000) {
        statusCode = 409;
        message = 'Duplicate field value';
    }
    else if (typeof cause === 'object' &&
        cause !== null &&
        'statusCode' in cause &&
        typeof cause.statusCode === 'number' &&
        cause.statusCode >= 400 &&
        cause.statusCode < 600) {
        statusCode = cause.statusCode;
    }
    if (statusCode >= 500)
        console.error(error);
    res.status(statusCode).json({
        success: false,
        message,
        ...(process.env.NODE_ENV === 'development' && { stack: error.stack }),
    });
};
export default errorHandler;

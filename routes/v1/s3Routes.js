const express = require("express");
const router = express.Router();
const {
  generateUploadUrl,
  confirmUpload,
  getFileUrl,
} = require("../../controller/s3Controller");
const { verifyAccessToken } = require("../../middleware/config");

/**
 * @route   POST /upload-url
 * @desc    Generate presigned URL for file upload
 * @access  Public/Private (depending on your auth setup)
 * @body    { fileName: string, fileType: string, fileSize?: number }
 */
router.post("/upload-url", verifyAccessToken, generateUploadUrl);

/**
 * @route   POST /confirm-upload
 * @desc    Confirm file upload and get file URL
 * @access  Public/Private (depending on your auth setup)
 * @body    { key: string, eTag?: string }
 */
router.post("/confirm-upload", verifyAccessToken, confirmUpload);

/**
 * @route   GET /file-url/:key
 * @desc    Get public URL for uploaded file
 * @access  Public/Private (depending on your auth setup)
 * @param   key - S3 object key
 */
router.get("/file-url/:key(*)", verifyAccessToken, getFileUrl);

module.exports = router;

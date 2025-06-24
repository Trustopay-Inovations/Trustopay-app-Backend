const {
  getPresignedUploadUrl,
  uploadDataToPresignedUrl,
  getPresignedDownloadUrl,
} = require("../s3/preSignedUrl");

/**
 * Generate a presigned URL for file upload
 * @param {Object} req - Express request object
 * @param {Object} res - Express response object
 */
const generateUploadUrl = async (req, res) => {
  try {
    const { fileName, fileType, fileSize } = req.body;

    // Validate required fields
    if (!fileName || !fileType) {
      return res.status(400).json({
        success: false,
        message: "fileName and fileType are required",
      });
    }

    // Generate presigned URL
    const { presignedUrl, key } = await getPresignedUploadUrl({
      fileName,
      fileType,
      fileSize,
    });

    res.status(200).json({
      success: true,
      data: {
        presignedUrl,
        key,
        fileName,
        fileType,
      },
      message: "Presigned URL generated successfully",
    });
  } catch (error) {
    console.error("Error generating presigned URL:", error);
    res.status(500).json({
      success: false,
      message: error.message || "Failed to generate presigned URL",
    });
  }
};

/**
 * Confirm file upload success (optional endpoint to verify upload)
 * @param {Object} req - Express request object
 * @param {Object} res - Express response object
 */
const confirmUpload = async (req, res) => {
  try {
    const { key, eTag } = req.body;

    if (!key) {
      return res.status(400).json({
        success: false,
        message: "key is required",
      });
    }

    // You can add additional logic here like:
    // - Save file info to database
    // - Send notifications
    // - Update user profile with new file URL
    // - Generate public URL if needed

    const fileUrl = `https://${process.env.S3_BUCKET_NAME}.s3.${process.env.AWS_REGION}.amazonaws.com/${key}`;

    res.status(200).json({
      success: true,
      data: {
        key,
        eTag,
        fileUrl,
        message: "File upload confirmed successfully",
      },
    });
  } catch (error) {
    console.error("Error confirming upload:", error);
    res.status(500).json({
      success: false,
      message: error.message || "Failed to confirm upload",
    });
  }
};

/**
 * Get a presigned download URL for an uploaded file
 * @param {Object} req - Express request object
 * @param {Object} res - Express response object
 */
const getFileUrl = async (req, res) => {
  try {
    const { key } = req.params;

    if (!key) {
      return res.status(400).json({
        success: false,
        message: "File key is required",
      });
    }

    // Generate a presigned download URL (valid for 60 seconds)
    const presignedDownloadUrl = await getPresignedDownloadUrl({
      key,
      expiresIn: 60,
    });

    res.status(200).json({
      success: true,
      data: {
        key,
        fileUrl: presignedDownloadUrl,
      },
    });
  } catch (error) {
    console.error("Error getting file URL:", error);
    res.status(500).json({
      success: false,
      message: error.message || "Failed to get file URL",
    });
  }
};

module.exports = {
  generateUploadUrl,
  confirmUpload,
  getFileUrl,
};

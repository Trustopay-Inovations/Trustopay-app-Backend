const { S3Client, PutObjectCommand } = require("@aws-sdk/client-s3");
const { getSignedUrl } = require("@aws-sdk/s3-request-presigner");
const AWS = require("aws-sdk");
const s3 = new AWS.S3();

const s3Client = new S3Client({
  region: process.env.AWS_REGION,
});

const BUCKET_NAME = process.env.S3_BUCKET_NAME;
const MAX_FILE_SIZE = process.env.MAX_FILE_SIZE || 10 * 1024 * 1024; // 10MB default

/**
 * Controller-style method to generate an AWS S3 presigned URL for uploading a file.
 * This function is typically called from a backend route handler.
 *
 * @async
 * @function getPresignedUploadUrl
 * @param {object} params - Parameters for generating the presigned URL.
 * @param {string} params.fileName - The desired name of the file in S3 (e.g., 'image.png').
 * @param {string} params.fileType - The MIME type of the file (e.g., 'image/png').
 * @param {number} [params.fileSize] - Optional file size for validation.
 * @returns {Promise<{presignedUrl: string, key: string}>} An object containing the presigned URL for PUT operation and the S3 object key.
 * @throws {Error} If S3_BUCKET_NAME environment variable is not set.
 * @throws {Error} If AWS SDK region cannot be determined.
 * @throws {Error} If AWS SDK credentials cannot be resolved.
 * @throws {Error} If there's an issue generating the presigned URL.
 */
async function getPresignedUploadUrl({ fileName, fileType, fileSize }) {
  try {
    // Validate environment variables
    if (!BUCKET_NAME) {
      const errMsg = "S3_BUCKET_NAME environment variable is not set.";
      console.error(errMsg);
      throw new Error(errMsg);
    }
    if (!process.env.AWS_REGION) {
      const errMsg = "AWS_REGION environment variable is not set.";
      console.error(errMsg);
      throw new Error(errMsg);
    }

    // Validate input parameters
    if (!fileName || !fileType) {
      const errMsg = "fileName and fileType are required parameters.";
      console.error(errMsg, { fileName, fileType });
      throw new Error(errMsg);
    }
    if (fileSize && fileSize > MAX_FILE_SIZE) {
      const errMsg = `File size exceeds maximum allowed size of ${MAX_FILE_SIZE} bytes.`;
      console.error(errMsg, { fileSize });
      throw new Error(errMsg);
    }

    // Validate AWS SDK config
    try {
      const resolvedRegion = await s3Client.config.region();
      if (!resolvedRegion) {
        throw new Error("AWS region could not be determined.");
      }
      await s3Client.config.credentials();
    } catch (sdkError) {
      console.error("AWS SDK configuration error:", sdkError);
      throw new Error(`AWS SDK configuration error: ${sdkError.message}`);
    }

    // Sanitize fileName and create key
    const safeFileName = fileName.replace(/[^a-zA-Z0-9._-]/g, "_");
    const key = `uploads/${Date.now()}_${safeFileName}`;

    const putObjectParams = {
      Bucket: BUCKET_NAME,
      Key: key,
      ContentType: fileType,
    };
    if (fileSize) {
      putObjectParams.ContentLength = fileSize;
    }

    const command = new PutObjectCommand(putObjectParams);

    try {
      const presignedUrl = await getSignedUrl(s3Client, command, {
        expiresIn: 3600,
      });
      return { presignedUrl, key };
    } catch (signError) {
      console.error("Error generating presigned URL:", signError);
      throw new Error(
        "Could not generate presigned URL. Check S3 bucket permissions and configuration."
      );
    }
  } catch (error) {
    // Final catch for any error in the function
    console.error("getPresignedUploadUrl error:", error);
    throw error;
  }
}

/**
 * Uploads data (e.g., a file) to a given S3 presigned URL using an HTTP PUT request.
 *
 * @async
 * @function uploadDataToPresignedUrl
 * @param {string} presignedUrl - The presigned URL obtained from S3 for the PUT operation.
 * @param {Buffer|ReadableStream|Blob|string} fileData - The data to upload.
 *        In Node.js, this is typically a Buffer or ReadableStream from `fs`.
 *        In a browser, this would be a File or Blob object from an input field.
 * @param {string} fileType - The MIME type of the file (e.g., 'image/png'). This MUST match the
 *        ContentType that was specified when the presigned URL was generated.
 * @returns {Promise<{status: number, statusText: string, ok: boolean, eTag: string | null}>}
 *          An object detailing the S3 upload response, including HTTP status, text, and ETag.
 * @throws {Error} If the upload fails due to a network error or if S3 returns a non-OK HTTP response.
 */
async function uploadDataToPresignedUrl(presignedUrl, fileData, fileType) {
  try {
    if (!presignedUrl || !fileData || !fileType) {
      const errMsg = "presignedUrl, fileData, and fileType are required.";
      console.error(errMsg, { presignedUrl, fileType });
      throw new Error(errMsg);
    }

    let response;
    try {
      response = await fetch(presignedUrl, {
        method: "PUT",
        body: fileData,
        headers: {
          "Content-Type": fileType,
        },
      });
    } catch (fetchError) {
      console.error("Network error during S3 upload:", fetchError);
      throw new Error("Network error during S3 upload: " + fetchError.message);
    }

    if (!response.ok) {
      const errorBody = await response.text();
      const errMsg = `Failed to upload to S3: ${response.status} ${response.statusText}. S3 Response: ${errorBody}`;
      console.error("S3 Upload Error:", errMsg);
      throw new Error(errMsg);
    }

    return {
      status: response.status,
      statusText: response.statusText,
      ok: response.ok,
      eTag: response.headers.get("ETag"),
    };
  } catch (error) {
    console.error("uploadDataToPresignedUrl error:", error);
    throw error;
  }
}

/**
 * Generates a presigned URL for downloading an object from S3.
 *
 * @async
 * @function getPresignedDownloadUrl
 * @param {object} params - Parameters for generating the presigned URL.
 * @param {string} params.key - The S3 object key (e.g., 'uploads/image.png').
 * @param {number} [params.expiresIn=60] - Optional expiration time in seconds (default is 60 seconds).
 * @returns {Promise<string>} A presigned URL for downloading the S3 object.
 * @throws {Error} If S3_BUCKET_NAME environment variable is not set.
 * @throws {Error} If the key parameter is missing.
 * @throws {Error} If there's an issue generating the presigned URL.
 */
const getPresignedDownloadUrl = async ({ key, expiresIn = 60 }) => {
  try {
    if (!BUCKET_NAME) {
      const errMsg = "S3_BUCKET_NAME environment variable is not set.";
      console.error(errMsg);
      throw new Error(errMsg);
    }
    if (!key) {
      const errMsg = "S3 object key is required for download URL.";
      console.error(errMsg);
      throw new Error(errMsg);
    }
    const params = {
      Bucket: BUCKET_NAME,
      Key: key,
      Expires: expiresIn,
    };
    try {
      return await s3.getSignedUrlPromise("getObject", params);
    } catch (signError) {
      console.error("Error generating presigned download URL:", signError);
      throw new Error(
        "Could not generate presigned download URL. Check S3 bucket permissions and configuration."
      );
    }
  } catch (error) {
    console.error("getPresignedDownloadUrl error:", error);
    throw error;
  }
};

module.exports = {
  getPresignedUploadUrl,
  uploadDataToPresignedUrl,
  getPresignedDownloadUrl,
};

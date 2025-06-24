const { S3Client, PutObjectCommand } = require("@aws-sdk/client-s3");
const { getSignedUrl } = require("@aws-sdk/s3-request-presigner");
// Using built-in fetch available in Node.js 18+
const AWS = require("aws-sdk");
const s3 = new AWS.S3();

const s3Client = new S3Client({
  region: process.env.AWS_REGION, // Explicitly set region or let SDK derive it
  // To use specific credentials not in standard env vars/roles:
  // credentials: {
  //   accessKeyId: process.env.AWS_ACCESS_KEY_ID,
  //   secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
  //   sessionToken: process.env.AWS_SESSION_TOKEN, // Optional for temporary credentials
  // }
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
  // Validation
  if (!BUCKET_NAME) {
    console.error("S3_BUCKET_NAME environment variable is not set.");
    throw new Error(
      "S3_BUCKET_NAME environment variable is not set. Please configure it."
    );
  }

  if (!fileName || !fileType) {
    throw new Error("fileName and fileType are required parameters.");
  }

  // Optional file size validation
  if (fileSize && fileSize > MAX_FILE_SIZE) {
    throw new Error(
      `File size exceeds maximum allowed size of ${MAX_FILE_SIZE} bytes.`
    );
  }

  try {
    const resolvedRegion = await s3Client.config.region();
    if (!resolvedRegion) {
      throw new Error(
        "AWS region could not be determined. Ensure AWS_REGION is set or S3 client is configured with a region."
      );
    }
    await s3Client.config.credentials(); // Checks if credentials can be resolved
  } catch (error) {
    console.error(
      "AWS SDK configuration error (region or credentials):",
      error.message
    );
    throw new Error(`AWS SDK configuration error: ${error.message}`);
  }

  // Sanitize fileName and create a unique key to prevent overwrites and organize uploads
  const safeFileName = fileName.replace(/[^a-zA-Z0-9._-]/g, "_");
  const key = `uploads/${Date.now()}_${safeFileName}`;

  const putObjectParams = {
    Bucket: BUCKET_NAME,
    Key: key,
    ContentType: fileType,
    // ACL: 'public-read', // Optional: Set ACL if the object needs to be publicly readable. Defaults to private.
    // Metadata: { 'your-custom-metadata': 'value' }, // Optional: Add custom metadata
  };

  // Add content length if provided
  if (fileSize) {
    putObjectParams.ContentLength = fileSize;
  }

  const command = new PutObjectCommand(putObjectParams);

  try {
    const presignedUrl = await getSignedUrl(s3Client, command, {
      expiresIn: 3600, // URL expires in 1 hour (3600 seconds)
    });
    return { presignedUrl, key };
  } catch (error) {
    console.error("Error generating presigned URL:", error);
    throw new Error(
      "Could not generate presigned URL. Check S3 bucket permissions and configuration."
    );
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
    const response = await fetch(presignedUrl, {
      method: "PUT",
      body: fileData,
      headers: {
        "Content-Type": fileType,
      },
    });

    if (!response.ok) {
      const errorBody = await response.text(); // Get error details from S3 response
      console.error(
        `S3 Upload Error: ${response.status} ${response.statusText}`,
        errorBody
      );
      throw new Error(
        `Failed to upload to S3: ${response.status} ${response.statusText}. S3 Response: ${errorBody}`
      );
    }

    // S3 PUT operation with a presigned URL typically returns an empty body with a 200 OK status.
    // The ETag (entity tag) is available in the headers, which is a hash of the object.
    return {
      status: response.status,
      statusText: response.statusText,
      ok: response.ok,
      eTag: response.headers.get("ETag"), // ETag can be used to verify integrity
    };
  } catch (error) {
    // Log the originally caught error if it's a network error or similar from fetch itself
    if (!error.message.startsWith("Failed to upload to S3:")) {
      console.error(
        "Error during uploadDataToPresignedUrl execution (e.g., network issue):",
        error
      );
    }
    // Re-throw the error for the caller to handle appropriately
    throw error;
  }
}

const getPresignedDownloadUrl = async ({ key, expiresIn = 60 }) => {
  const params = {
    Bucket: process.env.S3_BUCKET_NAME,
    Key: key,
    Expires: expiresIn, // seconds
  };
  return s3.getSignedUrlPromise("getObject", params);
};

module.exports = {
  getPresignedUploadUrl,
  uploadDataToPresignedUrl,
  getPresignedDownloadUrl,
};

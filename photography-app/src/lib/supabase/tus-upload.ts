"use client";

import { Upload } from "tus-js-client";

export type SignedStorageUpload = {
  bucket: "portfolio-originals" | "portfolio-public";
  path: string;
  token: string;
  contentType: string;
};

export function uploadSignedStorageFile(
  endpoint: string,
  upload: SignedStorageUpload,
  file: File,
  onProgress: (bytesUploaded: number) => void,
): Promise<void> {
  const apiKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!apiKey) {
    return Promise.reject(new Error("Supabase is not configured for image uploads."));
  }

  return new Promise((resolve, reject) => {
    const tusUpload = new Upload(file, {
      endpoint,
      headers: {
        apikey: apiKey,
        "x-signature": upload.token,
      },
      metadata: {
        bucketName: upload.bucket,
        objectName: upload.path,
        contentType: upload.contentType,
        cacheControl: "31536000",
      },
      chunkSize: 6 * 1024 * 1024,
      retryDelays: [0, 3000, 5000, 10000, 20000],
      uploadDataDuringCreation: true,
      removeFingerprintOnSuccess: true,
      fingerprint: async () => `${endpoint}:${upload.bucket}:${upload.path}:${file.size}:${file.lastModified}`,
      onProgress: (bytesUploaded) => onProgress(bytesUploaded),
      onError: (error) => reject(error),
      onSuccess: () => resolve(),
    });

    void tusUpload.findPreviousUploads().then((previousUploads) => {
      if (previousUploads.length > 0) {
        tusUpload.resumeFromPreviousUpload(previousUploads[0]);
      }
      tusUpload.start();
    }).catch(reject);
  });
}

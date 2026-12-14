"use client";

import { createBrowserClient } from "@supabase/ssr";
import { Upload } from "tus-js-client";

export type StorageUploadTarget = {
  bucket: "portfolio-originals" | "portfolio-public";
  path: string;
  contentType: string;
};

export async function uploadStorageFile(
  endpoint: string,
  upload: StorageUploadTarget,
  file: File,
  onProgress: (bytesUploaded: number) => void,
): Promise<void> {
  const projectUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const apiKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!projectUrl || !apiKey) {
    throw new Error("Supabase is not configured for image uploads.");
  }

  const supabase = createBrowserClient(projectUrl, apiKey);
  const { data: { session }, error } = await supabase.auth.getSession();
  if (error) {
    console.error("Could not read the studio session for image uploads.", error);
    throw new Error("Could not verify the studio session. Sign in again and retry.");
  }
  if (!session) {
    throw new Error("Your studio session has expired. Sign in again and retry.");
  }

  return new Promise((resolve, reject) => {
    const tusUpload = new Upload(file, {
      endpoint,
      headers: {
        apikey: apiKey,
        authorization: `Bearer ${session.access_token}`,
        "x-upsert": "true",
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
      onError: (error) => reject(new Error(error.message)),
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

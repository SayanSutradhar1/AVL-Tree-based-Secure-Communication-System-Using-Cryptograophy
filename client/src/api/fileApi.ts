import api from "./axios";

// Configurable Chunk Size: 1MB
export const CHUNK_SIZE = 1 * 1024 * 1024;

export interface UploadSessionInitResponse {
  message: string;
  uploadId: string;
  filename: string;
  totalChunks: number;
  chunkSize: number;
  status: string;
  serverPublicKey?: string;
}

export interface UploadSessionStatusResponse {
  uploadId: string;
  filename: string;
  size: number;
  totalChunks: number;
  uploadedChunks: number[];
  missingChunks: number[];
  status: string;
}

export interface FileMetadata {
  fileId: string;
  filename: string;
  size: number;
  checksum: string;
}

/**
 * Calculates SHA-256 checksum of an ArrayBuffer using native Web Crypto API.
 */
export async function calculateSHA256(arrayBuffer: ArrayBuffer): Promise<string> {
  const hashBuffer = await crypto.subtle.digest("SHA-256", arrayBuffer);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((b) => b.toString(16).padStart(2, "0")).join("");
}

/**
 * Initializes an upload session.
 */
export async function initUploadSession(params: {
  groupId: string;
  filename: string;
  size: number;
  totalChunks: number;
  chunkSize: number;
  finalChecksum: string;
  clientPublicKey?: string;
}): Promise<UploadSessionInitResponse> {
  const response = await api.fileApi.post<UploadSessionInitResponse>("/upload/init", params);
  return response.data;
}

/**
 * Uploads a single chunk of a file.
 */
export async function uploadFileChunk(params: {
  uploadId: string;
  chunkIndex: number;
  chunkChecksum: string;
  encryptedChunkKey?: string;
  chunkIv?: string;
  chunkTag?: string;
  chunkHmac?: string;
  chunkSignature?: string;
  data: Blob;
  onProgress?: (progress: number) => void;
}): Promise<any> {
  const {
    uploadId,
    chunkIndex,
    chunkChecksum,
    encryptedChunkKey,
    chunkIv,
    chunkTag,
    chunkHmac,
    chunkSignature,
    data,
    onProgress,
  } = params;

  let url = `/upload/chunk?uploadId=${uploadId}&chunkIndex=${chunkIndex}&chunkChecksum=${chunkChecksum}`;
  if (encryptedChunkKey) url += `&encryptedChunkKey=${encryptedChunkKey}`;
  if (chunkIv) url += `&chunkIv=${chunkIv}`;
  if (chunkTag) url += `&chunkTag=${chunkTag}`;
  if (chunkHmac) url += `&chunkHmac=${chunkHmac}`;
  if (chunkSignature) url += `&chunkSignature=${chunkSignature}`;

  const response = await api.fileApi.post(
    url,
    data,
    {
      headers: {
        "Content-Type": "application/octet-stream",
      },
      onUploadProgress: (progressEvent) => {
        if (onProgress && progressEvent.total) {
          const percent = Math.round((progressEvent.loaded * 100) / progressEvent.total);
          onProgress(percent);
        }
      },
    }
  );
  return response.data;
}

/**
 * Completes the upload session to merge all chunks.
 */
export async function completeUploadSession(uploadId: string): Promise<FileMetadata> {
  const response = await api.fileApi.post<FileMetadata>("/upload/complete", { uploadId });
  return response.data;
}

/**
 * Fetches the status of an active upload session.
 */
export async function getUploadSessionStatus(
  uploadId: string
): Promise<UploadSessionStatusResponse> {
  const response = await api.fileApi.get<UploadSessionStatusResponse>(`/upload/status/${uploadId}`);
  return response.data;
}

/**
 * Cancels an active upload session.
 */
export async function cancelUploadSession(uploadId: string): Promise<void> {
  await api.fileApi.delete(`/upload/${uploadId}`);
}

/**
 * Fetches and triggers a secure download of a file using the JWT token in headers.
 */
export async function downloadSecureFile(
  fileId: string,
  filename: string,
  onProgress?: (progress: number) => void
): Promise<void> {
  const response = await api.fileApi.get(`/download/${fileId}`, {
    responseType: "blob",
    onDownloadProgress: (progressEvent) => {
      if (onProgress && progressEvent.total) {
        const percent = Math.round((progressEvent.loaded * 100) / progressEvent.total);
        onProgress(percent);
      }
    },
  });

  const blob = new Blob([response.data]);
  const url = window.URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.setAttribute("download", filename);
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(url);
}

export interface GroupFile {
  fileId: string;
  filename: string;
  size: number;
  finalChecksum: string;
  createdAt: string;
}

/**
 * Fetches all completed files for a group.
 */
export async function getGroupFiles(groupId: string): Promise<GroupFile[]> {
  const response = await api.fileApi.get<GroupFile[]>(`/download/group/${groupId}`);
  return response.data;
}

/**
 * Fetches the secure file as a raw Blob for client-side preview.
 */
export async function fetchSecureFileBlob(fileId: string): Promise<Blob> {
  const response = await api.fileApi.get(`/download/${fileId}`, {
    responseType: "blob",
  });
  return response.data;
}

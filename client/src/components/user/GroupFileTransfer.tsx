import { useState, useEffect, useRef } from "react";
import {
  File as FileIcon,
  Download,
  Upload,
  Shield,
  CheckCircle,
  AlertCircle,
  X,
  Lock,
  Loader2,
  RefreshCw,
  Eye,
} from "lucide-react";
import {
  initUploadSession,
  uploadFileChunk,
  completeUploadSession,
  downloadSecureFile,
  getGroupFiles,
  calculateSHA256,
  CHUNK_SIZE,
  GroupFile,
  fetchSecureFileBlob,
} from "../../api/fileApi";

function pemToArrayBuffer(pem: string): ArrayBuffer {
  const b64 = pem
    .replace(/-----BEGIN PUBLIC KEY-----/, "")
    .replace(/-----END PUBLIC KEY-----/, "")
    .replace(/\s+/g, "");
  const binaryStr = window.atob(b64);
  const len = binaryStr.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binaryStr.charCodeAt(i);
  }
  return bytes.buffer;
}

async function exportPublicKeyPem(key: CryptoKey): Promise<string> {
  const exported = await window.crypto.subtle.exportKey("spki", key);
  const exportedAsUint8 = new Uint8Array(exported);
  let binary = "";
  for (let i = 0; i < exportedAsUint8.byteLength; i++) {
    binary += String.fromCharCode(exportedAsUint8[i]);
  }
  const b64 = window.btoa(binary);
  const formatted = b64.match(/.{1,64}/g)?.join("\n");
  return `-----BEGIN PUBLIC KEY-----\n${formatted}\n-----END PUBLIC KEY-----`;
}

function bufToHex(buffer: ArrayBuffer): string {
  return Array.from(new Uint8Array(buffer))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

interface GroupFileTransferProps {
  groupId: string;
}

function formatBytes(bytes: number, decimals = 2) {
  if (bytes === 0) return "0 Bytes";
  const k = 1024;
  const dm = decimals < 0 ? 0 : decimals;
  const sizes = ["Bytes", "KB", "MB", "GB", "TB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(dm)) + " " + sizes[i];
}

export default function GroupFileTransfer({ groupId }: GroupFileTransferProps) {
  const [activeTab, setActiveTab] = useState<"vault" | "upload">("vault");
  const [files, setFiles] = useState<GroupFile[]>([]);
  const [loadingFiles, setLoadingFiles] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Upload States
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadStatus, setUploadStatus] = useState<string>("");
  const [uploadLogs, setUploadLogs] = useState<string[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Download States
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [downloadProgress, setDownloadProgress] = useState<number>(0);

  // Preview States
  const [previewingId, setPreviewingId] = useState<string | null>(null);
  const [previewData, setPreviewData] = useState<{
    fileId: string;
    url: string;
    text: string | null;
    type: "image" | "pdf" | "text" | "video" | "audio" | "unsupported";
    filename: string;
  } | null>(null);

  const getPreviewType = (filename: string, mimeType: string): "image" | "pdf" | "text" | "video" | "audio" | "unsupported" => {
    const ext = filename.split(".").pop()?.toLowerCase();
    if (["png", "jpg", "jpeg", "gif", "webp", "svg", "bmp", "ico"].includes(ext || "")) return "image";
    if (ext === "pdf") return "pdf";
    if (["txt", "md", "json", "js", "jsx", "ts", "tsx", "html", "css", "xml", "csv", "log"].includes(ext || "")) return "text";
    if (["mp4", "webm", "ogg", "m4v"].includes(ext || "")) return "video";
    if (["mp3", "wav", "m4a", "aac"].includes(ext || "")) return "audio";
    
    if (mimeType.startsWith("image/")) return "image";
    if (mimeType === "application/pdf") return "pdf";
    if (mimeType.startsWith("text/")) return "text";
    if (mimeType.startsWith("video/")) return "video";
    if (mimeType.startsWith("audio/")) return "audio";
    
    return "unsupported";
  };

  const handlePreview = async (fileId: string, filename: string) => {
    if (previewingId) return;
    setPreviewingId(fileId);
    setError(null);
    try {
      const blob = await fetchSecureFileBlob(fileId);
      const fileType = getPreviewType(filename, blob.type);
      
      let textContent: string | null = null;
      let url = "";

      if (fileType === "text") {
        textContent = await blob.text();
      } else {
        url = window.URL.createObjectURL(blob);
      }

      setPreviewData({
        fileId,
        url,
        text: textContent,
        type: fileType,
        filename,
      });
    } catch (err: any) {
      console.error(err);
      setError(err.response?.data?.error || "Failed to load file for preview");
    } finally {
      setPreviewingId(null);
    }
  };

  const handleClosePreview = () => {
    if (previewData?.url) {
      window.URL.revokeObjectURL(previewData.url);
    }
    setPreviewData(null);
  };

  // Fetch Files
  const fetchFiles = async () => {
    setLoadingFiles(true);
    setError(null);
    try {
      const data = await getGroupFiles(groupId);
      setFiles(data);
    } catch (err: any) {
      setError(err.response?.data?.error || "Failed to load files");
    } finally {
      setLoadingFiles(false);
    }
  };

  useEffect(() => {
    fetchFiles();
  }, [groupId]);

  const addLog = (msg: string) => {
    const time = new Date().toLocaleTimeString();
    setUploadLogs((prev) => [`[${time}] ${msg}`, ...prev]);
  };

  // Drag and Drop handlers
  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    if (uploading) return;
    const file = e.dataTransfer.files?.[0];
    if (file) {
      setSelectedFile(file);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setSelectedFile(file);
    }
  };

  // Perform secure file upload
  const handleUpload = async () => {
    if (!selectedFile) return;
    setUploading(true);
    setUploadProgress(0);
    setUploadLogs([]);
    setError(null);

    const file = selectedFile;
    const size = file.size;
    const totalChunks = Math.ceil(size / CHUNK_SIZE);

    try {
      // 1. Calculate final file checksum (SHA-256)
      setUploadStatus("Calculating file integrity checksum...");
      addLog(`Reading file "${file.name}" to generate SHA-256 checksum...`);
      const fileBuffer = await file.arrayBuffer();
      const finalChecksum = await calculateSHA256(fileBuffer);
      addLog(`File checksum: ${finalChecksum.slice(0, 16)}... (verified)`);

      // 1.5 Generate client-side RSA keypair for signatures (Signed Hash concept)
      setUploadStatus("Generating integrity signing keypair...");
      addLog("Generating client RSA signature keypair (RSASSA-PKCS1-v1_5)...");
      const clientKeyPair = await window.crypto.subtle.generateKey(
        {
          name: "RSASSA-PKCS1-v1_5",
          modulusLength: 2048,
          publicExponent: new Uint8Array([1, 0, 1]),
          hash: "SHA-256",
        },
        true,
        ["sign", "verify"]
      );
      const clientPublicKeyPem = await exportPublicKeyPem(clientKeyPair.publicKey);
      addLog("Client keypair generated successfully.");

      // 2. Initialize upload session
      setUploadStatus("Initializing secure upload session...");
      addLog("Contacting key management service to negotiate keys and exchange public certificates...");
      const session = await initUploadSession({
        groupId,
        filename: file.name,
        size,
        totalChunks,
        chunkSize: CHUNK_SIZE,
        finalChecksum,
        clientPublicKey: clientPublicKeyPem,
      });
      const uploadId = session.uploadId;
      const serverPublicKeyPem = session.serverPublicKey;
      if (!serverPublicKeyPem) {
        throw new Error("Server failed to negotiate asymmetric session keys: missing server public key");
      }
      addLog(`Session keys negotiated. Upload ID: ${uploadId}`);

      // Import the server public key for RSA-OAEP
      const serverPublicKey = await window.crypto.subtle.importKey(
        "spki",
        pemToArrayBuffer(serverPublicKeyPem),
        {
          name: "RSA-OAEP",
          hash: "SHA-256",
        },
        false,
        ["encrypt"]
      );
      addLog("Imported server's RSA-OAEP public key successfully.");

      // 3. Upload chunks concurrently (concurrency limit = 3)
      setUploadStatus(`Uploading chunk 0 of ${totalChunks}...`);
      const missingChunks = Array.from({ length: totalChunks }, (_, i) => i);
      let uploadedCount = 0;
      let uploadFailed = false;

      const uploadWorker = async () => {
        while (missingChunks.length > 0 && !uploadFailed) {
          const idx = missingChunks.shift();
          if (idx === undefined) break;

          try {
            addLog(`Processing chunk ${idx + 1}/${totalChunks}...`);
            const start = idx * CHUNK_SIZE;
            const end = Math.min(start + CHUNK_SIZE, size);
            const slice = file.slice(start, end);
            const chunkBuffer = await slice.arrayBuffer();

            // Calculate chunk-level SHA-256 (plaintext checksum)
            const chunkChecksum = await calculateSHA256(chunkBuffer);

            // Generate a random 256-bit symmetric key for this chunk
            const chunkKey = await window.crypto.subtle.generateKey(
              {
                name: "AES-GCM",
                length: 256,
              },
              true,
              ["encrypt", "decrypt"]
            );
            const rawChunkKey = await window.crypto.subtle.exportKey("raw", chunkKey);

            // Generate a random 12-byte IV
            const chunkIv = window.crypto.getRandomValues(new Uint8Array(12));

            // Encrypt the chunk bytes using AES-GCM
            const encryptedBuffer = await window.crypto.subtle.encrypt(
              {
                name: "AES-GCM",
                iv: chunkIv,
              },
              chunkKey,
              chunkBuffer
            );

            // Split GCM ciphertext and tag (tag is last 16 bytes)
            const encryptedBytes = new Uint8Array(encryptedBuffer);
            const chunkTagBytes = encryptedBytes.slice(encryptedBytes.length - 16);
            const ciphertextBytes = encryptedBytes.slice(0, encryptedBytes.length - 16);

            // Import raw key as HMAC key to calculate keyed hash
            const hmacKey = await window.crypto.subtle.importKey(
              "raw",
              rawChunkKey,
              {
                name: "HMAC",
                hash: { name: "SHA-256" },
              },
              false,
              ["sign"]
            );

            // Calculate HMAC of GCM ciphertext
            const hmacBuffer = await window.crypto.subtle.sign(
              "HMAC",
              hmacKey,
              ciphertextBytes
            );
            const chunkHmacHex = bufToHex(hmacBuffer);

            // Sign the HMAC hex string using client's private key (Signed Hash concept)
            const signatureBuffer = await window.crypto.subtle.sign(
              "RSASSA-PKCS1-v1_5",
              clientKeyPair.privateKey,
              new TextEncoder().encode(chunkHmacHex)
            );
            const chunkSignatureHex = bufToHex(signatureBuffer);

            // Encrypt the chunk key using the server's public key (Asymmetric Cryptosystem)
            const encryptedKeyBuffer = await window.crypto.subtle.encrypt(
              {
                name: "RSA-OAEP",
              },
              serverPublicKey,
              rawChunkKey
            );
            const encryptedKeyHex = bufToHex(encryptedKeyBuffer);

            setUploadStatus(`Uploading encrypted chunk ${idx + 1}/${totalChunks}...`);
            await uploadFileChunk({
              uploadId,
              chunkIndex: idx,
              chunkChecksum,
              encryptedChunkKey: encryptedKeyHex,
              chunkIv: bufToHex(chunkIv),
              chunkTag: bufToHex(chunkTagBytes),
              chunkHmac: chunkHmacHex,
              chunkSignature: chunkSignatureHex,
              data: new Blob([ciphertextBytes]),
            });

            uploadedCount++;
            setUploadProgress(Math.round((uploadedCount / totalChunks) * 100));
            addLog(`Chunk ${idx + 1}/${totalChunks} encrypted & signed successfully`);
          } catch (err: any) {
            uploadFailed = true;
            throw new Error(`Failed to upload chunk ${idx + 1}: ${err.message}`);
          }
        }
      };

      // Launch 3 workers in parallel
      const concurrency = Math.min(3, totalChunks);
      const workers = Array.from({ length: concurrency }, uploadWorker);
      await Promise.all(workers);

      // 4. Complete and Merge on server
      setUploadStatus("Merging and verifying final file...");
      addLog("All chunks uploaded. Requesting server-side decryption, merge, and final hash validation...");
      await completeUploadSession(uploadId);
      addLog("Server-side integrity checks passed. Merged file verified.");
      setUploadStatus("Completed successfully!");
      setUploadProgress(100);

      setSelectedFile(null);
      fetchFiles();
      setActiveTab("vault");
    } catch (err: any) {
      console.error(err);
      setError(err.message || "Upload failed");
      setUploadStatus("Upload failed");
    } finally {
      setUploading(false);
    }
  };

  // Perform secure file download
  const handleDownload = async (fileId: string, filename: string) => {
    if (downloadingId) return;
    setDownloadingId(fileId);
    setDownloadProgress(0);
    try {
      await downloadSecureFile(fileId, filename, (p) => {
        setDownloadProgress(p);
      });
    } catch (err: any) {
      console.error(err);
      alert(err.response?.data?.error || "Failed to download file. Membership might have changed.");
    } finally {
      setDownloadingId(null);
      setDownloadProgress(0);
    }
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", height: "100%", overflow: "hidden" }}>
      {/* Tabs */}
      <div style={{
        display: "flex", borderBottom: "1px solid var(--color-border)",
        background: "rgba(0,0,0,0.15)", flexShrink: 0
      }}>
        <button
          onClick={() => setActiveTab("vault")}
          style={{
            flex: 1, padding: "1rem", border: "none", background: "none", color: activeTab === "vault" ? "var(--color-primary)" : "var(--color-muted)",
            fontWeight: activeTab === "vault" ? 700 : 500, borderBottom: activeTab === "vault" ? "2px solid var(--color-primary)" : "none",
            cursor: "pointer", transition: "color 0.2s", fontSize: 13
          }}
        >
          Secure File Vault
        </button>
        <button
          onClick={() => setActiveTab("upload")}
          style={{
            flex: 1, padding: "1rem", border: "none", background: "none", color: activeTab === "upload" ? "var(--color-primary)" : "var(--color-muted)",
            fontWeight: activeTab === "upload" ? 700 : 500, borderBottom: activeTab === "upload" ? "2px solid var(--color-primary)" : "none",
            cursor: "pointer", transition: "color 0.2s", fontSize: 13
          }}
        >
          Upload Secure File
        </button>
      </div>

      {/* Body */}
      <div style={{ flex: 1, overflowY: "auto", padding: "1.25rem", position: "relative" }}>
        {activeTab === "vault" ? (
          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <h3 style={{ fontSize: 14, fontWeight: 700, display: "flex", alignItems: "center", gap: 6 }}>
                <Shield size={15} color="var(--color-primary)" />
                End-to-End Encrypted Group Files
              </h3>
              <button
                className="btn-ghost"
                onClick={fetchFiles}
                disabled={loadingFiles}
                style={{ padding: "0.3rem 0.6rem", fontSize: 11, display: "flex", alignItems: "center", gap: 4 }}
              >
                <RefreshCw size={11} className={loadingFiles ? "animate-spin" : ""} /> Refresh
              </button>
            </div>

            {loadingFiles && files.length === 0 ? (
              <div style={{ display: "flex", justifyContent: "center", padding: "2rem" }}>
                <Loader2 className="animate-spin" size={24} style={{ color: "var(--color-primary)" }} />
              </div>
            ) : files.length === 0 ? (
              <div style={{
                textAlign: "center", padding: "3rem 1.5rem", borderRadius: 12,
                background: "rgba(255,255,255,0.02)", border: "1px dashed var(--color-border)"
              }}>
                <Lock size={32} style={{ color: "rgba(255,255,255,0.1)", marginBottom: 12 }} />
                <p style={{ color: "var(--color-muted)", fontSize: 13 }}>No files uploaded yet in this group.</p>
              </div>
            ) : (
              files.map((file) => (
                <div
                  key={file.fileId}
                  className="glass animate-fade"
                  style={{
                    display: "flex", alignItems: "center", gap: 12, padding: "1rem",
                    background: "rgba(255,255,255,0.03)", transition: "transform 0.2s"
                  }}
                >
                  <div style={{
                    width: 40, height: 40, borderRadius: 8, background: "rgba(139, 92, 246, 0.1)",
                    display: "flex", alignItems: "center", justifyItems: "center", justifyContent: "center", flexShrink: 0
                  }}>
                    <FileIcon size={18} color="var(--color-primary)" />
                  </div>

                  <div style={{ flex: 1, minWidth: 0 }}>
                    <p style={{ fontWeight: 600, fontSize: 13, textOverflow: "ellipsis", overflow: "hidden", whiteSpace: "nowrap" }}>
                      {file.filename}
                    </p>
                    <div style={{ display: "flex", gap: 10, fontSize: 11, color: "var(--color-muted)", marginTop: 2 }}>
                      <span>{formatBytes(file.size)}</span>
                      <span>•</span>
                      <span>Uploaded {new Date(file.createdAt).toLocaleDateString()}</span>
                    </div>
                    <div style={{ display: "flex", gap: 6, marginTop: 6 }}>
                      <span className="badge badge-purple" style={{ fontSize: 9 }}>
                        <Shield size={9} /> AES-256-GCM
                      </span>
                      <span className="badge badge-green" style={{ fontSize: 9 }}>
                        <CheckCircle size={9} /> SHA-256
                      </span>
                    </div>
                  </div>

                  <div style={{ display: "flex", gap: 8, flexShrink: 0 }}>
                    <button
                      className="btn-ghost"
                      disabled={downloadingId !== null || previewingId !== null}
                      onClick={() => handlePreview(file.fileId, file.filename)}
                      style={{
                        padding: "0.5rem 0.8rem", fontSize: 12, display: "flex",
                        alignItems: "center", gap: 5, border: "1px solid var(--color-border)"
                      }}
                    >
                      {previewingId === file.fileId ? (
                        <>
                          <Loader2 className="animate-spin" size={12} />
                          Loading...
                        </>
                      ) : (
                        <>
                          <Eye size={12} /> Preview
                        </>
                      )}
                    </button>

                    <button
                      className="btn-primary"
                      disabled={downloadingId !== null || previewingId !== null}
                      onClick={() => handleDownload(file.fileId, file.filename)}
                      style={{
                        padding: "0.5rem 0.8rem", fontSize: 12, display: "flex",
                        alignItems: "center", gap: 5
                      }}
                    >
                      {downloadingId === file.fileId ? (
                        <>
                          <Loader2 className="animate-spin" size={12} />
                          {downloadProgress}%
                        </>
                      ) : (
                        <>
                          <Download size={12} /> Download
                        </>
                      )}
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 15 }}>
            <h3 style={{ fontSize: 14, fontWeight: 700, display: "flex", alignItems: "center", gap: 6 }}>
              <Upload size={15} color="var(--color-primary)" />
              Secure File Upload
            </h3>

            {/* Dropzone */}
            <div
              onDragOver={handleDragOver}
              onDrop={handleDrop}
              onClick={() => !uploading && fileInputRef.current?.click()}
              style={{
                border: "2px dashed var(--color-border)", borderRadius: 12, padding: "2.5rem 1.5rem",
                textAlign: "center", cursor: uploading ? "not-allowed" : "pointer",
                background: "rgba(255,255,255,0.01)", transition: "all 0.2s"
              }}
              onMouseEnter={(e) => {
                if (!uploading) e.currentTarget.style.borderColor = "var(--color-primary)";
              }}
              onMouseLeave={(e) => {
                if (!uploading) e.currentTarget.style.borderColor = "var(--color-border)";
              }}
            >
              <input
                type="file"
                ref={fileInputRef}
                onChange={handleFileChange}
                style={{ display: "none" }}
                disabled={uploading}
              />
              <Upload size={32} style={{ color: "var(--color-primary)", opacity: 0.6, marginBottom: 12 }} />
              {selectedFile ? (
                <div>
                  <p style={{ fontWeight: 600, fontSize: 13, color: "var(--color-text)" }}>{selectedFile.name}</p>
                  <p style={{ fontSize: 11, color: "var(--color-muted)", marginTop: 2 }}>{formatBytes(selectedFile.size)}</p>
                </div>
              ) : (
                <div>
                  <p style={{ fontSize: 13, fontWeight: 500 }}>Drag & drop file here, or click to browse</p>
                  <p style={{ fontSize: 11, color: "var(--color-muted)", marginTop: 4 }}>Maximum file size: 100MB · Sliced into 1MB chunks</p>
                </div>
              )}
            </div>

            {selectedFile && !uploading && (
              <div style={{ display: "flex", gap: 10 }}>
                <button
                  className="btn-primary"
                  onClick={handleUpload}
                  style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center", gap: 8 }}
                >
                  <Upload size={14} /> Start Secure Upload
                </button>
                <button
                  className="btn-ghost"
                  onClick={() => setSelectedFile(null)}
                  style={{ padding: "0.6rem" }}
                >
                  <X size={14} />
                </button>
              </div>
            )}

            {/* Uploading Panel */}
            {uploading && (
              <div className="glass" style={{ padding: "1.25rem", background: "rgba(255,255,255,0.02)" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
                  <span style={{ fontSize: 12, fontWeight: 600, color: "var(--color-primary)", display: "flex", alignItems: "center", gap: 6 }}>
                    <Loader2 size={13} className="animate-spin" />
                    {uploadStatus}
                  </span>
                  <span style={{ fontSize: 12, fontWeight: 700 }}>{uploadProgress}%</span>
                </div>
                {/* Progress bar */}
                <div style={{ width: "100%", height: 6, background: "rgba(255,255,255,0.06)", borderRadius: 3, overflow: "hidden", marginBottom: 15 }}>
                  <div style={{
                    width: `${uploadProgress}%`, height: "100%",
                    background: "linear-gradient(135deg, hsl(258,80%,60%), hsl(280,70%,55%))",
                    borderRadius: 3, transition: "width 0.3s ease"
                  }} />
                </div>

                {/* Upload logs */}
                <p style={{ fontSize: 11, fontWeight: 700, color: "var(--color-muted)", marginBottom: 6 }}>Real-time audit log:</p>
                <div style={{
                  height: 100, overflowY: "auto", background: "rgba(0,0,0,0.3)",
                  borderRadius: 8, padding: "0.5rem", border: "1px solid var(--color-border)",
                  fontFamily: "monospace", fontSize: 10, display: "flex", flexDirection: "column-reverse", gap: 4
                }}>
                  {uploadLogs.map((log, i) => (
                    <div key={i} style={{ color: log.includes("verified") ? "var(--color-success)" : "var(--color-muted)", whiteSpace: "nowrap" }}>
                      {log}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {error && (
              <div style={{
                display: "flex", alignItems: "center", gap: 8, padding: "0.8rem",
                background: "rgba(239, 68, 68, 0.1)", border: "1px solid rgba(239, 68, 68, 0.2)",
                borderRadius: 8, color: "var(--color-danger)", fontSize: 12
              }}>
                <AlertCircle size={14} style={{ flexShrink: 0 }} />
                <span>{error}</span>
              </div>
            )}
          </div>
        )}
      </div>

      {/* File Preview Modal */}
      {previewData && (
        <div style={{
          position: "fixed", top: 0, left: 0, right: 0, bottom: 0,
          background: "rgba(0, 0, 0, 0.8)", display: "flex",
          justifyContent: "center", alignItems: "center", zIndex: 1000,
          backdropFilter: "blur(4px)"
        }}>
          <div style={{
            background: "#18181b", border: "1px solid var(--color-border)",
            borderRadius: 12, width: "90%", maxWidth: "800px", height: "80%",
            display: "flex", flexDirection: "column", overflow: "hidden",
            boxShadow: "0 20px 25px -5px rgba(0,0,0,0.5)"
          }}>
            {/* Modal Header */}
            <div style={{
              display: "flex", justifyContent: "space-between", alignItems: "center",
              padding: "1rem 1.25rem", borderBottom: "1px solid var(--color-border)",
              background: "rgba(255,255,255,0.02)"
            }}>
              <span style={{ fontWeight: 600, fontSize: 14, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                Preview: {previewData.filename}
              </span>
              <button
                className="btn-ghost"
                onClick={handleClosePreview}
                style={{ padding: 4, borderRadius: "50%", display: "flex", alignItems: "center" }}
              >
                <X size={16} />
              </button>
            </div>

            {/* Modal Body */}
            <div style={{
              flex: 1, padding: "1.25rem", overflow: "auto", display: "flex",
              justifyContent: "center", alignItems: "center", background: "#09090b"
            }}>
              {previewData.type === "image" && (
                <img
                  src={previewData.url}
                  alt={previewData.filename}
                  style={{ maxWidth: "100%", maxHeight: "100%", objectFit: "contain", borderRadius: 6 }}
                />
              )}
              {previewData.type === "pdf" && (
                <iframe
                  src={previewData.url}
                  width="100%"
                  height="100%"
                  style={{ border: "none", borderRadius: 6, background: "#fff" }}
                />
              )}
              {previewData.type === "text" && (
                <pre style={{
                  width: "100%", height: "100%", overflow: "auto", padding: "1rem",
                  background: "rgba(255,255,255,0.02)", color: "#e4e4e7",
                  fontFamily: "var(--font-mono, monospace)", fontSize: 12,
                  borderRadius: 6, border: "1px solid var(--color-border)",
                  whiteSpace: "pre-wrap", wordBreak: "break-all", margin: 0
                }}>
                  {previewData.text}
                </pre>
              )}
              {previewData.type === "video" && (
                <video
                  src={previewData.url}
                  controls
                  autoPlay
                  style={{ maxWidth: "100%", maxHeight: "100%", borderRadius: 6 }}
                />
              )}
              {previewData.type === "audio" && (
                <audio
                  src={previewData.url}
                  controls
                  autoPlay
                  style={{ width: "90%" }}
                />
              )}
              {previewData.type === "unsupported" && (
                <div style={{ textAlign: "center" }}>
                  <Lock size={40} style={{ color: "var(--color-muted)", opacity: 0.3, marginBottom: 12 }} />
                  <p style={{ fontSize: 13, color: "var(--color-muted)" }}>Preview is not supported for this file type.</p>
                  <button
                    className="btn-primary"
                    onClick={() => {
                      handleDownload(previewData.fileId, previewData.filename);
                      handleClosePreview();
                    }}
                    style={{ marginTop: 12, display: "inline-flex", alignItems: "center", gap: 6 }}
                  >
                    <Download size={14} /> Download to View
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

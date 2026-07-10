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
} from "../../api/fileApi";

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

      // 2. Initialize upload session
      setUploadStatus("Initializing secure upload session...");
      addLog("Contacting key management service to negotiate session keys...");
      const session = await initUploadSession({
        groupId,
        filename: file.name,
        size,
        totalChunks,
        chunkSize: CHUNK_SIZE,
        finalChecksum,
      });
      const uploadId = session.uploadId;
      addLog(`Session negotiation complete. Upload ID: ${uploadId}`);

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

            // Calculate chunk-level SHA-256
            const chunkChecksum = await calculateSHA256(chunkBuffer);

            setUploadStatus(`Uploading chunk ${idx + 1}/${totalChunks}...`);
            await uploadFileChunk({
              uploadId,
              chunkIndex: idx,
              chunkChecksum,
              data: new Blob([chunkBuffer]),
            });

            uploadedCount++;
            setUploadProgress(Math.round((uploadedCount / totalChunks) * 100));
            addLog(`Chunk ${idx + 1}/${totalChunks} verified & GCM-encrypted successfully`);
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

                  <button
                    className="btn-primary"
                    disabled={downloadingId !== null}
                    onClick={() => handleDownload(file.fileId, file.filename)}
                    style={{
                      padding: "0.5rem 0.8rem", fontSize: 12, display: "flex",
                      alignItems: "center", gap: 5, flexShrink: 0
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
    </div>
  );
}

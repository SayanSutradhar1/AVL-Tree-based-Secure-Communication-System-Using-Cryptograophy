import fs from "fs";
import { Response } from "express";
import FileMetadataModel from "../models/FileMetadata";

export class DownloadService {
  /**
   * Streams the requested file to the client response, handling Range requests if present.
   */
  async streamFile(
    fileId: string,
    rangeHeader: string | undefined,
    res: Response
  ): Promise<void> {
    const file = await FileMetadataModel.findOne({ fileId });
    if (!file) {
      res.status(404).json({ error: "File not found" });
      return;
    }

    const filePath = file.filePath;
    if (!fs.existsSync(filePath)) {
      res.status(404).json({ error: "File data not found on disk" });
      return;
    }

    const stat = fs.statSync(filePath);
    const fileSize = stat.size;

    // Set standard download headers
    res.setHeader("Accept-Ranges", "bytes");
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="${encodeURIComponent(file.filename)}"`
    );

    if (!rangeHeader) {
      // Stream the full file
      res.writeHead(200, {
        "Content-Length": fileSize,
        "Content-Type": "application/octet-stream",
      });
      const stream = fs.createReadStream(filePath);
      stream.pipe(res);
      return;
    }

    // Parse Range Header: "bytes=start-end"
    const parts = rangeHeader.replace(/bytes=/, "").split("-");
    const startStr = parts[0];
    const endStr = parts[1];

    const start = parseInt(startStr, 10);
    const end = endStr ? parseInt(endStr, 10) : fileSize - 1;

    // Validate bounds
    if (isNaN(start) || start < 0 || start >= fileSize || end >= fileSize || start > end) {
      res.writeHead(416, {
        "Content-Range": `bytes */${fileSize}`,
      });
      res.end();
      return;
    }

    const chunksize = end - start + 1;
    res.writeHead(206, {
      "Content-Range": `bytes ${start}-${end}/${fileSize}`,
      "Content-Length": chunksize,
      "Content-Type": "application/octet-stream",
    });

    const stream = fs.createReadStream(filePath, { start, end });
    stream.pipe(res);
  }
}

export const downloadService = new DownloadService();
export default downloadService;

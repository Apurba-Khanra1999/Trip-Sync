import fs from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";
import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
  DeleteObjectCommand,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { isS3Configured } from "@/lib/env";
import { AppError } from "@/lib/api-error";

const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB

const ALLOWED_EXTENSIONS = new Set([
  ".pdf",
  ".png",
  ".jpg",
  ".jpeg",
  ".webp",
  ".txt",
  ".csv",
]);

const ALLOWED_MIME_TYPES = new Set([
  "application/pdf",
  "image/png",
  "image/jpeg",
  "image/webp",
  "text/plain",
  "text/csv",
]);

let s3Client: S3Client | null = null;

function getS3Client(): S3Client | null {
  if (!isS3Configured()) return null;
  if (!s3Client) {
    s3Client = new S3Client({
      endpoint: process.env.STORAGE_ENDPOINT!,
      region: process.env.STORAGE_REGION || "auto",
      credentials: {
        accessKeyId: process.env.STORAGE_ACCESS_KEY!,
        secretAccessKey: process.env.STORAGE_SECRET_KEY!,
      },
      forcePathStyle: true,
    });
  }
  return s3Client;
}

function detectMimeFromBuffer(buf: Buffer, fallbackExt: string): string | null {
  if (buf.length >= 4 && buf.subarray(0, 4).toString("ascii") === "%PDF") {
    return "application/pdf";
  }
  if (
    buf.length >= 8 &&
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47
  ) {
    return "image/png";
  }
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return "image/jpeg";
  }
  if (
    buf.length >= 12 &&
    buf.subarray(0, 4).toString("ascii") === "RIFF" &&
    buf.subarray(8, 12).toString("ascii") === "WEBP"
  ) {
    return "image/webp";
  }
  if (fallbackExt === ".txt") return "text/plain";
  if (fallbackExt === ".csv") return "text/csv";
  return null;
}

export function validateUploadedFile(fileName: string, buffer: Buffer): string {
  if (buffer.length === 0 || buffer.length > MAX_FILE_SIZE_BYTES) {
    throw new AppError("File size must be between 1 byte and 10 MB", 400);
  }
  const ext = path.extname(fileName).toLowerCase();
  if (!ALLOWED_EXTENSIONS.has(ext)) {
    throw new AppError("Unsupported file extension", 400);
  }
  const detectedMime = detectMimeFromBuffer(buffer, ext);
  if (!detectedMime || !ALLOWED_MIME_TYPES.has(detectedMime)) {
    throw new AppError("File content does not match an allowed format", 400);
  }
  return detectedMime;
}

const LOCAL_UPLOAD_ROOT = path.join(process.cwd(), "uploads");

export async function storeTripFile(params: {
  tripId: string;
  fileName: string;
  buffer: Buffer;
  mimeType: string;
}): Promise<string> {
  const safeName = params.fileName.replace(/[^a-zA-Z0-9._-]/g, "_");
  const key = `trips/${params.tripId}/${crypto.randomUUID()}-${safeName}`;

  const s3 = getS3Client();
  if (s3) {
    await s3.send(
      new PutObjectCommand({
        Bucket: process.env.STORAGE_BUCKET!,
        Key: key,
        Body: params.buffer,
        ContentType: params.mimeType,
      })
    );
    return key;
  }

  const targetPath = path.join(LOCAL_UPLOAD_ROOT, key);
  await fs.mkdir(path.dirname(targetPath), { recursive: true });
  await fs.writeFile(targetPath, params.buffer);
  return key;
}

export async function getTripFileDownload(key: string): Promise<
  | { type: "redirect"; url: string }
  | { type: "buffer"; buffer: Buffer }
> {
  const s3 = getS3Client();
  if (s3) {
    const url = await getSignedUrl(
      s3,
      new GetObjectCommand({
        Bucket: process.env.STORAGE_BUCKET!,
        Key: key,
      }),
      { expiresIn: 300 }
    );
    return { type: "redirect", url };
  }

  const resolved = path.resolve(LOCAL_UPLOAD_ROOT, key);
  if (!resolved.startsWith(path.resolve(LOCAL_UPLOAD_ROOT))) {
    throw new AppError("Invalid file key", 400);
  }
  const buffer = await fs.readFile(resolved);
  return { type: "buffer", buffer };
}

export async function deleteTripFile(key: string): Promise<void> {
  const s3 = getS3Client();
  if (s3) {
    await s3.send(
      new DeleteObjectCommand({
        Bucket: process.env.STORAGE_BUCKET!,
        Key: key,
      })
    );
    return;
  }

  const resolved = path.resolve(LOCAL_UPLOAD_ROOT, key);
  if (resolved.startsWith(path.resolve(LOCAL_UPLOAD_ROOT))) {
    await fs.unlink(resolved).catch(() => {});
  }
}

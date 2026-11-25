import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { Router } from 'express';
import multer from 'multer';
import { config } from '../config.js';
import { bad_request } from '../utils/app_error.js';
import { write_audit_log } from '../utils/audit.js';
import { db } from '../db/connection.js';

export const UPLOAD_URL_PREFIX = '/uploads/';
export const UPLOAD_URL_PATTERN = /^\/uploads\/[a-f0-9]{32}\.(jpg|png|gif|webp)$/;

type ImageType = { ext: 'jpg' | 'png' | 'gif' | 'webp' };

export function detect_image_type(buffer: Buffer): ImageType | null {
  if (buffer.length < 12) return null;
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return { ext: 'jpg' };
  if (buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return { ext: 'png' };
  const head = buffer.subarray(0, 6).toString('ascii');
  if (head === 'GIF87a' || head === 'GIF89a') return { ext: 'gif' };
  if (buffer.subarray(0, 4).toString('ascii') === 'RIFF' && buffer.subarray(8, 12).toString('ascii') === 'WEBP') {
    return { ext: 'webp' };
  }
  return null;
}

const ALLOWED_MIME = new Set(['image/jpeg', 'image/png', 'image/gif', 'image/webp']);

const uploader = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: config.max_upload_bytes, files: 1, fields: 0, parts: 2 },
  fileFilter: (_req, file, callback) => {
    if (!ALLOWED_MIME.has(file.mimetype)) {
      callback(bad_request('invalid_file_type', 'only jpg, png, gif and webp images are allowed'));
      return;
    }
    callback(null, true);
  },
});

export const upload_router = Router();

upload_router.post('/', uploader.single('image'), (req, res) => {
  const file = req.file;
  if (!file) throw bad_request('file_required', 'send one image in the "image" field');

  const type = detect_image_type(file.buffer);
  if (!type) throw bad_request('invalid_file_type', 'the file is not a valid jpg, png, gif or webp image');

  fs.mkdirSync(config.upload_dir, { recursive: true });
  const name = `${crypto.randomBytes(16).toString('hex')}.${type.ext}`;
  fs.writeFileSync(path.join(config.upload_dir, name), file.buffer, { flag: 'wx', mode: 0o644 });

  write_audit_log(db, { actor_id: req.user!.id, action: 'upload.create', target_type: 'upload', target_id: null });
  res.status(201).json({ image_url: `${UPLOAD_URL_PREFIX}${name}`, size: file.size });
});

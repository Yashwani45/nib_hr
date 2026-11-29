// backend/middleware/upload.middleware.js
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const ApiError = require('../utils/apiError');

// Ensure upload folder exists
const uploadDir = path.join(__dirname, '../uploads');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1e9);
    cb(null, file.fieldname + '-' + uniqueSuffix + path.extname(file.originalname));
  },
});

const fileFilter = (req, file, cb) => {
  if (!file || !file.originalname) {
    return cb(null, true);
  }

  const allowedExtensions = [
    // Images
    '.png', '.jpg', '.jpeg', '.gif', '.webp', '.svg', '.bmp', '.tiff', '.ico', '.heic',
    // Documents & Text
    '.pdf', '.doc', '.docx', '.txt', '.rtf', '.odt', '.log',
    // Spreadsheets & Data
    '.xls', '.xlsx', '.csv', '.tsv', '.ods', '.json', '.xml',
    // Presentations
    '.ppt', '.pptx', '.odp',
    // Archives & Compressed files
    '.zip', '.rar', '.7z', '.tar', '.gz',
    // Media & Screen Recordings
    '.mp4', '.mov', '.avi', '.webm', '.mkv', '.mp3', '.wav', '.ogg'
  ];

  const ext = path.extname(file.originalname || '').toLowerCase();
  const mime = (file.mimetype || '').toLowerCase();

  // Block dangerous executable scripts/binaries
  const dangerousExtensions = ['.exe', '.bat', '.cmd', '.sh', '.vbs', '.msi', '.scr', '.pif', '.jar'];
  if (ext && dangerousExtensions.includes(ext)) {
    return cb(new ApiError(400, 'Executable scripts and binaries (.exe, .bat, etc.) are restricted for security reasons.'));
  }

  const isAllowedExt = ext ? allowedExtensions.includes(ext) : false;
  const isAllowedMime =
    mime.startsWith('image/') ||
    mime.startsWith('video/') ||
    mime.startsWith('audio/') ||
    mime.startsWith('text/') ||
    mime.includes('pdf') ||
    mime.includes('word') ||
    mime.includes('document') ||
    mime.includes('excel') ||
    mime.includes('sheet') ||
    mime.includes('presentation') ||
    mime.includes('powerpoint') ||
    mime.includes('zip') ||
    mime.includes('tar') ||
    mime.includes('compressed') ||
    mime.includes('rar') ||
    mime.includes('csv') ||
    mime.includes('json') ||
    mime.includes('octet-stream');

  if (isAllowedExt || isAllowedMime || !ext) {
    return cb(null, true);
  }

  return cb(new ApiError(400, 'Invalid file type. Please upload images, documents, spreadsheets, PDFs, or archive files.'));
};

const upload = multer({
  storage,
  fileFilter,
  limits: { fileSize: 25 * 1024 * 1024 }, // 25 MB limit
});

module.exports = upload;

import multer from 'multer';
import multerS3 from 'multer-s3';
import aws from 'aws-sdk';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';

// AWS 키가 있으면 원래대로 S3에, 없으면(로컬, 도커) 서버의 uploads/ 폴더에 저장한다
export const UPLOAD_DIR = path.join(__dirname, '..', 'uploads');
const useS3 = Boolean(process.env.AWS_KEY);

const s3 = useS3 && new aws.S3({
  accessKeyId: process.env.AWS_KEY,
  secretAccessKey: process.env.AWS_SECRET,
  region: 'ap-northeast-2',
});

// 사진만 받는다. 올린 파일을 서버가 그대로 보여주므로 웹 페이지나 SVG 는 막는다
const TYPES = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/gif': 'gif', 'image/webp': 'webp', 'image/heic': 'heic', 'image/heif': 'heif' };

const fileName = (req, file, cb) =>
  cb(null, `${Date.now()}_${crypto.randomBytes(6).toString('hex')}.${TYPES[file.mimetype]}`);

const upload = multer({
  limits: { fileSize: 20 * 1024 * 1024 },
  fileFilter: (req, file, cb) => (TYPES[file.mimetype] ? cb(null, true) : cb(new Error('사진 파일만 올릴 수 있어요'))),
  storage: useS3 ? multerS3({
    s3,
    acl: 'public-read',
    bucket: 'armystagram',
    metadata: function(req, file, cb) {
      cb(null, { fieldName: file.fieldname });
    },
    key: fileName,
  }) : multer.diskStorage({
    destination: function(req, file, cb) {
      fs.mkdirSync(UPLOAD_DIR, { recursive: true });
      cb(null, UPLOAD_DIR);
    },
    filename: fileName,
  }),
});

const receive = upload.array('arrayOfFilesName', 9);

export const uploadMiddleware = (req, res, next) => {
  if (!req.user) return res.status(401).json({ error: '로그인이 필요해요' });
  return receive(req, res, (error) => (error ? res.status(400).json({ error: error.message }) : next()));
};

export const uploadController = (req, res) => {
  const { files } = req;
  let locations = [];
  const base = process.env.PUBLIC_URL || `${req.protocol}://${req.get('host')}`;
  files.map((file) => {
    locations.push(file.location || `${base}/uploads/${encodeURIComponent(file.filename)}`);
  });
  console.log('< Upload files >');
  console.log(locations);
  res.json(locations);
};

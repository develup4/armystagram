import multer from 'multer';
import multerS3 from 'multer-s3';
import aws from 'aws-sdk';
import fs from 'fs';
import path from 'path';

// AWS 키가 있으면 원래대로 S3에, 없으면(로컬, 도커) 서버의 uploads/ 폴더에 저장한다
export const UPLOAD_DIR = path.join(__dirname, '..', 'uploads');
const useS3 = Boolean(process.env.AWS_KEY);

const s3 = useS3 && new aws.S3({
  accessKeyId: process.env.AWS_KEY,
  secretAccessKey: process.env.AWS_SECRET,
  region: 'ap-northeast-2',
});

const fileName = (req, file, cb) => cb(null, `${Date.now().toString()}_${file.originalname}`);

const upload = multer({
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

export const uploadMiddleware = upload.array('arrayOfFilesName', 9);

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

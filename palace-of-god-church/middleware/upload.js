const multer = require('multer');
const path = require('path');
const crypto = require('crypto');

function makeStorage(subdir) {
  return multer.diskStorage({
    destination: path.join(__dirname, '..', 'uploads', subdir),
    filename: (req, file, cb) => {
      const ext = path.extname(file.originalname);
      const name = crypto.randomUUID() + ext;
      cb(null, name);
    }
  });
}

const imageFilter = (req, file, cb) => {
  if (!file.mimetype.startsWith('image/')) return cb(new Error('Only image files are allowed'));
  cb(null, true);
};

const bookFileFilter = (req, file, cb) => {
  const allowed = ['application/pdf', 'application/epub+zip', 'application/x-mobipocket-ebook'];
  if (!allowed.includes(file.mimetype) && !/\.(pdf|epub|mobi)$/i.test(file.originalname)) {
    return cb(new Error('Only PDF, EPUB, or MOBI files are allowed for the full book'));
  }
  cb(null, true);
};

const IMAGE_MAX_BYTES = 20 * 1024 * 1024; // 20MB per image

const uploadCover = multer({ storage: makeStorage('covers'), fileFilter: imageFilter, limits: { fileSize: IMAGE_MAX_BYTES } });
const uploadGallery = multer({ storage: makeStorage('gallery'), fileFilter: imageFilter, limits: { fileSize: IMAGE_MAX_BYTES } });
const uploadBookFile = multer({ storage: makeStorage('books'), fileFilter: bookFileFilter, limits: { fileSize: 60 * 1024 * 1024 } });

// Combined uploader for the admin book form: cover image + full book file in one request
const uploadBookAssets = multer({
  storage: multer.diskStorage({
    destination: (req, file, cb) => {
      cb(null, path.join(__dirname, '..', 'uploads', file.fieldname === 'bookFile' ? 'books' : 'covers'));
    },
    filename: (req, file, cb) => cb(null, crypto.randomUUID() + path.extname(file.originalname))
  }),
  fileFilter: (req, file, cb) => {
    if (file.fieldname === 'cover') return imageFilter(req, file, cb);
    if (file.fieldname === 'bookFile') return bookFileFilter(req, file, cb);
    cb(null, true);
  },
  limits: { fileSize: 60 * 1024 * 1024 }
});

module.exports = { uploadCover, uploadGallery, uploadBookFile, uploadBookAssets };

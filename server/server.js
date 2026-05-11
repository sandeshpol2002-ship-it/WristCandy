const express = require('express');
const multer = require('multer');
const AWS = require('aws-sdk');
const cors = require('cors');
const fs = require('fs');
const path = require('path');
const admin = require('firebase-admin');
require('dotenv').config({ path: path.join(__dirname, '.env') });

const app = express();
const PORT = process.env.PORT || 3000;
const clientDir = path.resolve(__dirname, '../client');

const parseCsv = (value = '') =>
  value
    .split(',')
    .map(item => item.trim())
    .filter(Boolean);

const allowedOrigins = parseCsv(process.env.CORS_ORIGIN || process.env.CLIENT_URL || '');
const corsOptions = {
  origin(origin, callback) {
    if (!origin || allowedOrigins.length === 0 || allowedOrigins.includes('*') || allowedOrigins.includes(origin)) {
      callback(null, true);
      return;
    }

    callback(new Error(`Origin ${origin} is not allowed by CORS`));
  },
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
  credentials: true
};

app.use(cors(corsOptions));
app.options('*', cors(corsOptions));
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true }));

if (fs.existsSync(clientDir)) {
  app.use(express.static(clientDir));
}

const storage = multer.memoryStorage();
const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (file.mimetype.startsWith('image/')) {
      cb(null, true);
      return;
    }

    cb(new Error('Only image files are allowed!'), false);
  }
});

const s3 = new AWS.S3({
  region: process.env.AWS_REGION,
  accessKeyId: process.env.AWS_ACCESS_KEY_ID,
  secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY
});

const normalizePrivateKey = key => (key ? key.replace(/\\\r?\n/g, '\n').replace(/\\n/g, '\n') : key);

const readServiceAccountTripletFromEnv = () => {
  const rawPrivateKey =
    process.env.FIREBASE_PRIVATE_KEY ||
    (process.env.FIREBASE_PRIVATE_KEY_BASE64
      ? Buffer.from(process.env.FIREBASE_PRIVATE_KEY_BASE64, 'base64').toString('utf8')
      : '');

  if (process.env.FIREBASE_PROJECT_ID && process.env.FIREBASE_CLIENT_EMAIL && rawPrivateKey) {
    const privateKey = normalizePrivateKey(rawPrivateKey);

    if (!privateKey.includes('BEGIN PRIVATE KEY')) {
      console.warn('Ignoring FIREBASE_PRIVATE_KEY because it is not a PEM private key.');
      return null;
    }

    return {
      project_id: process.env.FIREBASE_PROJECT_ID,
      client_email: process.env.FIREBASE_CLIENT_EMAIL,
      private_key: privateKey
    };
  }

  return null;
};

const getFirebaseCredential = () => {
  const envServiceAccount = readServiceAccountTripletFromEnv();
  if (envServiceAccount) {
    return admin.credential.cert(envServiceAccount);
  }

  throw new Error(
    'Firebase credentials not found. Set FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, and FIREBASE_PRIVATE_KEY environment variables.'
  );
};

try {
  admin.initializeApp({
    credential: getFirebaseCredential()
  });
  console.log('Firebase Admin SDK initialized successfully');
} catch (error) {
  console.error('Firebase initialization failed:', error.message);
  process.exit(1);
}

const db = admin.firestore();

const serializeTimestamp = value => {
  if (!value) return null;
  if (typeof value.toDate === 'function') return value.toDate();
  return value;
};

const getAuthToken = req => {
  const authHeader = req.headers.authorization || '';
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  return match ? match[1] : null;
};

const checkAuth = async (req, res, next) => {
  try {
    const token = getAuthToken(req);
    if (!token) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    req.user = await admin.auth().verifyIdToken(token);
    return next();
  } catch (error) {
    console.error('Authentication error:', error.message);
    return res.status(401).json({ error: 'Unauthorized' });
  }
};

const sendClientPage = fileName => (req, res, next) => {
  const filePath = path.join(clientDir, fileName);

  if (fs.existsSync(filePath)) {
    res.sendFile(filePath);
    return;
  }

  next();
};

app.get('/health', (req, res) => {
  res.status(200).json({ status: 'ok', service: 'wristcandy-api' });
});

app.get('/', (req, res, next) => {
  const indexPath = path.join(clientDir, 'index.html');

  if (fs.existsSync(indexPath)) {
    res.sendFile(indexPath);
    return;
  }

  if (req.accepts('json')) {
    res.json({ status: 'ok', service: 'wristcandy-api' });
    return;
  }

  next();
});

app.get('/admin', sendClientPage('admin.html'));
app.get('/admin-login', sendClientPage('admin-login.html'));
app.get('/admin-dashboard', sendClientPage('admin-dashboard.html'));
app.get('/login', sendClientPage('login.html'));
app.get('/male', sendClientPage('male.html'));
app.get('/female', sendClientPage('female.html'));
app.get('/unisex', sendClientPage('unisex.html'));
app.get('/brands', sendClientPage('brands.html'));
app.get('/contact', sendClientPage('contact.html'));
app.get('/cart', sendClientPage('cart.html'));
app.get('/checkout', sendClientPage('checkout.html'));
app.get('/orders', sendClientPage('orders.html'));
app.get('/product', sendClientPage('product.html'));

app.post('/api/upload', checkAuth, upload.single('image'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No file uploaded' });
    }

    if (!process.env.S3_BUCKET_NAME) {
      return res.status(500).json({ error: 'S3 bucket is not configured' });
    }

    const file = req.file;
    const productId = req.body.productId;
    const imageNumber = req.body.imageNumber;

    if (!productId || !imageNumber) {
      return res.status(400).json({ error: 'Missing productId or imageNumber' });
    }

    const fileExtension = path.extname(file.originalname);
    const newFileName = `${productId}-${imageNumber}${fileExtension}`;

    const data = await s3
      .upload({
        Bucket: process.env.S3_BUCKET_NAME,
        Key: newFileName,
        Body: file.buffer,
        ContentType: file.mimetype,
        ACL: process.env.S3_UPLOAD_ACL || 'public-read'
      })
      .promise();

    return res.json({ url: data.Location });
  } catch (error) {
    console.error('Error uploading to S3:', error.message);
    return res.status(500).json({ error: error.message });
  }
});

app.post('/api/products', checkAuth, async (req, res) => {
  try {
    const { category, product } = req.body;

    if (!category || !product || !product.id) {
      return res.status(400).json({ error: 'Missing required fields' });
    }

    await db.collection(category).doc(product.id).set(product);
    return res.json({ success: true, message: 'Product added successfully' });
  } catch (error) {
    console.error('Error adding product to Firestore:', error.message);
    return res.status(500).json({ error: error.message });
  }
});

app.get('/api/products/:category', async (req, res) => {
  try {
    const { category } = req.params;

    if (category === 'all') {
      const collections = ['homeproducts', 'male', 'female', 'unisex'];
      const productsArrays = await Promise.all(
        collections.map(collectionName =>
          db
            .collection(collectionName)
            .get()
            .then(snapshot =>
              snapshot.docs.map(doc => ({
                id: doc.id,
                ...doc.data(),
                category: collectionName
              }))
            )
        )
      );

      return res.json(productsArrays.flat());
    }

    const snapshot = await db.collection(category).get();
    const products = snapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data(),
      category
    }));

    return res.json(products);
  } catch (error) {
    console.error('Error getting products from Firestore:', error.message);
    return res.status(500).json({ error: error.message });
  }
});

app.delete('/api/products/:category/:id', checkAuth, async (req, res) => {
  try {
    const { category, id } = req.params;

    if (!category || !id) {
      return res.status(400).json({ error: 'Missing required fields' });
    }

    await db.collection(category).doc(id).delete();
    return res.json({ success: true, message: 'Product deleted successfully' });
  } catch (error) {
    console.error('Error deleting product from Firestore:', error.message);
    return res.status(500).json({ error: error.message });
  }
});

app.get('/api/check-admin', checkAuth, async (req, res) => {
  try {
    return res.json({ isAdmin: Boolean(req.user.admin) });
  } catch (error) {
    console.error('Error checking admin status:', error.message);
    return res.status(500).json({ error: error.message });
  }
});

app.get('/api/enquiries', checkAuth, async (req, res) => {
  try {
    const snapshot = await db.collection('enquiries').orderBy('createdAt', 'desc').get();
    const enquiries = snapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data(),
      createdAt: serializeTimestamp(doc.data().createdAt)
    }));

    return res.json(enquiries);
  } catch (error) {
    console.error('Error getting enquiries:', error.message);
    return res.status(500).json({ error: error.message });
  }
});

const updateEnquiry = async (req, res) => {
  try {
    const { id } = req.params;
    const status = req.body.status || req.body.newStatus;
    const response = req.body.response || req.body.message;

    if (!id || (!status && !response)) {
      return res.status(400).json({ error: 'Missing required fields' });
    }

    const updates = {};
    if (status) updates.status = status;
    if (response) {
      updates.response = response;
      updates.respondedAt = admin.firestore.FieldValue.serverTimestamp();
    }

    await db.collection('enquiries').doc(id).update(updates);
    return res.json({ success: true, message: 'Enquiry updated successfully' });
  } catch (error) {
    console.error('Error updating enquiry:', error.message);
    return res.status(500).json({ error: error.message });
  }
};

app.put('/api/enquiries/:id', checkAuth, updateEnquiry);
app.post('/api/enquiries/:id/respond', checkAuth, updateEnquiry);

app.use('/api', (req, res) => {
  res.status(404).json({ error: 'API route not found' });
});

if (require.main === module) {
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on port ${PORT}`);
  });
}

module.exports = app;

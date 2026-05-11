const admin = require('firebase-admin');
const serviceAccount = require('./wristcandy_service_key.json');

admin.initializeApp({
  credential: admin.credential.cert(serviceAccount)
});

const email = process.argv[2] || process.env.ADMIN_EMAIL;

async function setAdmin() {
  try {
    if (!email) {
      throw new Error('Provide an admin email with `npm run set-admin -- user@example.com` or ADMIN_EMAIL.');
    }

    // Get user by email
    const user = await admin.auth().getUserByEmail(email);
    console.log(`Found user: ${user.uid}`);
    
    // Set custom claims
    await admin.auth().setCustomUserClaims(user.uid, { admin: true });
    console.log(`Successfully set admin claim for ${email}`);
    
    // Verify the claims were set
    const updatedUser = await admin.auth().getUser(user.uid);
    console.log('User custom claims:', updatedUser.customClaims);
    
    process.exit(0);
  } catch (error) {
    console.error('Error setting admin claim:', error);
    process.exit(1);
  }
}

setAdmin(); 

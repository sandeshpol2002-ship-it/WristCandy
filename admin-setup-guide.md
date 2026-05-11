# WristCandy Admin Authentication Setup Guide

This document provides step-by-step instructions for setting up Firebase Authentication and granting admin privileges to authenticated users.

## Prerequisites

- Firebase project (same one you're using for the application)
- Firebase CLI installed on your computer (`npm install -g firebase-tools`)

## Step 1: Enable Email/Password Authentication in Firebase

1. Go to the [Firebase Console](https://console.firebase.google.com/)
2. Select your project
3. In the left sidebar, navigate to "Authentication"
4. Click on the "Sign-in method" tab
5. Enable "Email/Password" authentication
6. Save your changes

## Step 2: Create Admin User

1. In the Firebase Console, navigate to "Authentication"
2. Click on the "Users" tab
3. Click "Add User"
4. Enter the email and password for your admin user
5. Click "Add User" to create the account

## Step 3: Set Up Custom Claims for Admin Privileges

To grant admin privileges, you need to set custom claims on the user. This requires using Firebase Admin SDK via Cloud Functions or a local script.

### Option 1: Using Firebase Cloud Functions (Recommended)

1. Initialize Firebase in your project (if not already done):
   ```bash
   firebase login
   firebase init functions
   ```

2. Create a function to set admin claims:
   ```javascript
   // functions/index.js
   const functions = require('firebase-functions');
   const admin = require('firebase-admin');
   admin.initializeApp();

   exports.addAdminRole = functions.https.onCall((data, context) => {
     // Check if the request is made by an admin
     if (!context.auth.token.admin) {
       return { error: 'Only admins can add other admins' };
     }
     
     // Get the user by email and add custom claim
     return admin.auth().getUserByEmail(data.email)
       .then(user => {
         return admin.auth().setCustomUserClaims(user.uid, {
           admin: true
         });
       })
       .then(() => {
         return { message: `Success! ${data.email} has been made an admin` };
       })
       .catch(err => {
         return { error: err.message };
       });
   });
   ```

3. Deploy the function:
   ```bash
   firebase deploy --only functions
   ```

### Option 2: Using a Local Script

For initial setup, you can use a local script:

1. Use the included script in the `server` folder.

2. Run the script with the admin user's email:
   ```bash
   cd server
   npm run set-admin -- admin@example.com
   ```

## Step 4: Verify Admin Status

To verify that a user has admin privileges:

1. Log in to your application with the admin user credentials
2. Check the custom claims on the ID token:
   ```javascript
   firebase.auth().currentUser.getIdTokenResult()
     .then((idTokenResult) => {
       console.log('Admin claim:', idTokenResult.claims.admin);
     })
     .catch((error) => {
       console.error('Error getting token:', error);
     });
   ```

## Security Rules

Update your Firestore security rules to restrict access to admin users:

```
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    // Allow read access to products for all users
    match /{collection}/{document} {
      allow read: true;
      
      // Only allow write access to authenticated admin users
      allow write: if request.auth != null && request.auth.token.admin == true;
    }
  }
}
```

## Troubleshooting

1. **Token not updated immediately**: After setting custom claims, the user may need to sign out and sign in again for the new token to take effect.

2. **Verify claims in the console**: You can verify if claims were properly set by checking the user's ID token in the browser console:
   ```javascript
   firebase.auth().currentUser.getIdTokenResult().then(console.log);
   ```

3. **Firebase Admin SDK initialization errors**: Make sure your service account key has the necessary permissions and is properly formatted. 

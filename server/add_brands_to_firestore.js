const admin = require("firebase-admin");

// Initialize Firebase Admin
const serviceAccount = require("./wristcandy_service_key.json");

admin.initializeApp({
  credential: admin.credential.cert(serviceAccount),
});

const db = admin.firestore();

async function addBrands() {
  // Create a standalone brands collection
  const brandsCollection = db.collection("brands");
  
  // Array of brands with their details
  const brands = [
    {
      id: "omega",
      name: "Omega",
      imageUrl: "https://prodimg1.s3.eu-north-1.amazonaws.com/omega.jpg"
    },
    {
      id: "patek",
      name: "Patek",
      imageUrl: "https://prodimg1.s3.eu-north-1.amazonaws.com/Patek.jpg"
    },
    {
      id: "rado",
      name: "Rado",
      imageUrl: "https://prodimg1.s3.eu-north-1.amazonaws.com/Rado.jpg"
    },
    {
      id: "rolex",
      name: "Rolex",
      imageUrl: "https://prodimg1.s3.eu-north-1.amazonaws.com/Rolex.jpg"
    },
    {
      id: "tag",
      name: "TagHeuer",
      imageUrl: "https://prodimg1.s3.eu-north-1.amazonaws.com/Tag.jpg"
    },
    {
      id: "tissot",
      name: "Tissot",
      imageUrl: "https://prodimg1.s3.eu-north-1.amazonaws.com/Tissot.jpg"
    }
    // Add more brands as needed
  ];

  // Add each brand to the collection
  for (const brand of brands) {
    try {
      await brandsCollection.doc(brand.id).set(brand);
      console.log(`✅ Added brand: ${brand.name}`);
    } catch (error) {
      console.error(`❌ Error adding brand ${brand.name}:`, error);
    }
  }
  
  console.log("Brand addition completed!");
}

// Run the function
addBrands().then(() => {
  console.log("Script execution completed.");
  process.exit(0);
}).catch(error => {
  console.error("Error executing script:", error);
  process.exit(1);
}); 
// Initialize Firebase (This assumes Firebase is already loaded on the page)
const firebaseConfig = window.WRISTCANDY_CONFIG && window.WRISTCANDY_CONFIG.FIREBASE;
if (!firebaseConfig || !firebaseConfig.apiKey || !firebaseConfig.projectId) {
    throw new Error('Missing Firebase web config. Run npm run build in client or set the Firebase environment variables.');
}

// Initialize Firebase if not already initialized
if (!firebase.apps.length) {
    firebase.initializeApp(firebaseConfig);
}

const db = firebase.firestore();

// Sample product data
const sampleProducts = [
    {
        name: "Classic Submariner",
        price: "₹175,000",
        description: "Iconic dive watch with unidirectional bezel and water resistance to 300m.",
        photolink1: "images/watches/submariner1.jpg",
        photolink2: "images/watches/submariner2.jpg",
        photolink3: "images/watches/submariner3.jpg"
    },
    {
        name: "Royal Oak Automatic",
        price: "₹320,000",
        description: "Distinctive octagonal bezel with exposed screws and integrated bracelet.",
        photolink1: "images/watches/royaloak1.jpg",
        photolink2: "images/watches/royaloak2.jpg",
        photolink3: "images/watches/royaloak3.jpg"
    },
    {
        name: "Nautilus Blue",
        price: "₹420,000",
        description: "Elegant sports watch with porthole-inspired case and horizontal embossed dial.",
        photolink1: "images/watches/nautilus1.jpg",
        photolink2: "images/watches/nautilus2.jpg",
        photolink3: "images/watches/nautilus3.jpg"
    },
    {
        name: "Speedmaster Professional",
        price: "₹195,000",
        description: "Legendary chronograph known as the 'Moonwatch' with manual-winding movement.",
        photolink1: "images/watches/speedmaster1.jpg",
        photolink2: "images/watches/speedmaster2.jpg",
        photolink3: "images/watches/speedmaster3.jpg"
    }
];

// Function to add sample products to Firestore
async function addSampleProducts() {
    try {
        console.log("Adding sample products to Firestore...");
        
        // Check if homeproducts collection exists and has items
        const snapshot = await db.collection("homeproducts").limit(1).get();
        
        if (!snapshot.empty) {
            console.log("Products already exist in database. Skipping import.");
            return;
        }
        
        // Add each sample product to Firestore
        const batch = db.batch();
        
        sampleProducts.forEach((product) => {
            const docRef = db.collection("homeproducts").doc();
            batch.set(docRef, product);
        });
        
        await batch.commit();
        console.log("✅ Sample products added successfully!");
    } catch (error) {
        console.error("❌ Error adding sample products:", error);
    }
}

// Add sample products
addSampleProducts(); 
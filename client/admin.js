// Firebase configuration
const firebaseConfig = window.WRISTCANDY_CONFIG && window.WRISTCANDY_CONFIG.FIREBASE;
if (!firebaseConfig || !firebaseConfig.apiKey || !firebaseConfig.projectId) {
    throw new Error('Missing Firebase web config. Run npm run build in client or set the Firebase environment variables.');
}

// Initialize Firebase
firebase.initializeApp(firebaseConfig);
const db = firebase.firestore();

const getApiBaseUrl = () => {
    const configuredUrl = window.WRISTCANDY_CONFIG && window.WRISTCANDY_CONFIG.API_BASE_URL;
    if (configuredUrl) return configuredUrl.replace(/\/$/, '');

    const isLocalhost = ['localhost', '127.0.0.1'].includes(window.location.hostname);
    return isLocalhost ? 'http://localhost:3000/api' : '/api';
};

const API_BASE_URL = getApiBaseUrl();

// DOM Elements
const productForm = document.getElementById('productForm');
const statusMessage = document.getElementById('status-message');
const filterCategory = document.getElementById('filterCategory');
const productTableBody = document.getElementById('productTableBody');

// Get authentication token for API requests
const getAuthToken = async () => {
    const currentUser = firebase.auth().currentUser;
    if (!currentUser) {
        throw new Error('User not authenticated');
    }
    return currentUser.getIdToken();
};

// Image preview
const setupImagePreviews = () => {
    const imageInputs = [
        document.getElementById('image1'),
        document.getElementById('image2'),
        document.getElementById('image3')
    ];

    imageInputs.forEach((input, index) => {
        input.addEventListener('change', (e) => {
            const file = e.target.files[0];
            if (file) {
                const reader = new FileReader();
                reader.onload = function(event) {
                    const previewElement = document.getElementById(`preview${index + 1}`);
                    previewElement.innerHTML = `<img src="${event.target.result}" alt="Preview">`;
                };
                reader.readAsDataURL(file);
            }
        });
    });
};

// Upload image to S3 via server API
const uploadToS3 = async (file, productId, imageNumber) => {
    const formData = new FormData();
    formData.append('image', file);
    formData.append('productId', productId);
    formData.append('imageNumber', imageNumber);
    
    try {
        // Get the auth token
        const token = await getAuthToken();
        
        const response = await fetch(`${API_BASE_URL}/upload`, {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${token}`
            },
            body: formData
        });
        
        if (!response.ok) {
            const errorData = await response.json();
            throw new Error(errorData.error || 'Upload failed');
        }
        
        const data = await response.json();
        return data.url; // Return the URL of the uploaded file
    } catch (error) {
        console.error('Error uploading to S3:', error);
        throw error;
    }
};

// Show status message
const showStatusMessage = (message, type) => {
    statusMessage.textContent = message;
    statusMessage.className = `status-msg ${type}`;
    statusMessage.style.display = 'block';
    
    // Hide message after 5 seconds
    setTimeout(() => {
        statusMessage.style.display = 'none';
    }, 5000);
};

// Load products to display in the table
const loadProducts = async (category = 'all') => {
    try {
        productTableBody.innerHTML = '';
        
        // Show loading indicator
        productTableBody.innerHTML = `
            <tr>
                <td colspan="7" style="text-align: center;">
                    <i class="fas fa-spinner fa-spin"></i> Loading products...
                </td>
            </tr>
        `;
        
        // Fetch products from API
        const response = await fetch(`${API_BASE_URL}/products/${category}`);
        
        if (!response.ok) {
            const errorData = await response.json();
            throw new Error(errorData.error || 'Failed to fetch products');
        }
        
        const products = await response.json();
        renderProductsTable(products);
    } catch (error) {
        console.error('Error loading products:', error);
        showStatusMessage('Failed to load products: ' + error.message, 'error');
        
        productTableBody.innerHTML = `
            <tr>
                <td colspan="7" style="text-align: center; color: red;">
                    Error loading products. Please try again.
                </td>
            </tr>
        `;
    }
};

// Render products in the table
const renderProductsTable = (products) => {
    productTableBody.innerHTML = '';
    
    if (products.length === 0) {
        productTableBody.innerHTML = `
            <tr>
                <td colspan="7" style="text-align: center;">No products found</td>
            </tr>
        `;
        return;
    }

    products.forEach(product => {
        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td><img src="${product.photolink1}" alt="${product.name}" class="thumbnail"></td>
            <td>${product.name}</td>
            <td>${product.brand || '-'}</td>
            <td>${getCategoryName(product.category)}</td>
            <td>${product.operatingSystem || '-'}</td>
            <td>${formatPrice(product.price)}</td>
            <td>
                <button class="action-btn edit-btn" data-id="${product.id}" data-category="${product.category}">
                    <i class="fas fa-edit"></i>
                </button>
                <button class="action-btn delete-btn" data-id="${product.id}" data-category="${product.category}">
                    <i class="fas fa-trash"></i>
                </button>
            </td>
        `;
        productTableBody.appendChild(tr);
    });

    // Add event listeners to edit and delete buttons
    document.querySelectorAll('.edit-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            // Edit functionality can be added later
            alert('Edit functionality will be implemented in the next version');
        });
    });

    document.querySelectorAll('.delete-btn').forEach(btn => {
        btn.addEventListener('click', async () => {
            const id = btn.getAttribute('data-id');
            const category = btn.getAttribute('data-category');
            
            if (confirm(`Are you sure you want to delete ${id}?`)) {
                try {
                    // Get auth token
                    const token = await getAuthToken();
                    
                    const response = await fetch(`${API_BASE_URL}/products/${category}/${id}`, {
                        method: 'DELETE',
                        headers: {
                            'Authorization': `Bearer ${token}`
                        }
                    });
                    
                    if (!response.ok) {
                        const errorData = await response.json();
                        throw new Error(errorData.error || 'Failed to delete product');
                    }
                    
                    showStatusMessage(`Product ${id} deleted successfully`, 'success');
                    loadProducts(filterCategory.value);
                } catch (error) {
                    console.error('Error deleting product:', error);
                    showStatusMessage('Failed to delete product: ' + error.message, 'error');
                }
            }
        });
    });
};

// Get friendly category name
const getCategoryName = (category) => {
    const categoryMap = {
        'homeproducts': 'Featured (Home)',
        'male': 'Men',
        'female': 'Women',
        'unisex': 'Unisex'
    };
    return categoryMap[category] || category;
};

// Format price for display
const formatPrice = (price) => {
    return `₹${price}/-`;
};

// Handle form submission
productForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    
    const category = document.getElementById('productCategory').value;
    const id = document.getElementById('productId').value;
    const name = document.getElementById('productName').value;
    const price = document.getElementById('productPrice').value;
    const description = document.getElementById('productDescription').value;
    
    // Get additional specifications
    const brand = document.getElementById('productBrand').value;
    const strapMaterial = document.getElementById('productStrapMaterial').value;
    const dialSize = document.getElementById('productDialSize').value;
    const dialColor = document.getElementById('productDialColor').value;
    const operatingSystem = document.getElementById('productOperatingSystem').value;
    const weight = document.getElementById('productWeight').value;
    const glassMaterial = document.getElementById('productGlassMaterial').value;
    const uses = document.getElementById('productUses').value;
    const waterResistance = document.getElementById('productWaterResistance').value;
    const warranty = document.getElementById('productWarranty').value;
    
    const image1 = document.getElementById('image1').files[0];
    const image2 = document.getElementById('image2').files[0];
    const image3 = document.getElementById('image3').files[0];
    
    if (!category || !id || !name || !price || !description || !image1 || !image2 || !image3) {
        showStatusMessage('Please fill in all required fields and upload all images', 'error');
        return;
    }
    
    // Disable submit button and show loading state
    const submitButton = productForm.querySelector('button[type="submit"]');
    const originalButtonText = submitButton.innerHTML;
    submitButton.disabled = true;
    submitButton.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Processing...';
    
    try {
        // Upload images to S3
        const photolink1 = await uploadToS3(image1, id, 1);
        const photolink2 = await uploadToS3(image2, id, 2);
        const photolink3 = await uploadToS3(image3, id, 3);
        
        // Create product object
        const product = {
            id,
            name,
            price: price.trim(), // Store price as string exactly as entered
            description,
            brand,                // New field
            strapMaterial,        // New field
            dialSize,             // New field
            dialColor,            // New field
            operatingSystem,      // New field
            weight,               // New field
            glassMaterial,        // New field
            uses,                 // New field
            waterResistance,      // New field
            warranty,             // New field
            photolink1,
            photolink2,
            photolink3
        };
        
        // Get the auth token
        const token = await getAuthToken();
        
        // Add to Firestore via API
        const response = await fetch(`${API_BASE_URL}/products`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`
            },
            body: JSON.stringify({ category, product })
        });
        
        if (!response.ok) {
            const errorData = await response.json();
            throw new Error(errorData.error || 'Failed to add product');
        }
        
        // Reset form
        productForm.reset();
        document.getElementById('preview1').innerHTML = '<i class="fas fa-image" style="font-size: 2rem; color: #ddd;"></i>';
        document.getElementById('preview2').innerHTML = '<i class="fas fa-image" style="font-size: 2rem; color: #ddd;"></i>';
        document.getElementById('preview3').innerHTML = '<i class="fas fa-image" style="font-size: 2rem; color: #ddd;"></i>';
        
        showStatusMessage(`Product ${name} added successfully to ${getCategoryName(category)}`, 'success');
        
        // Reload products table
        loadProducts(filterCategory.value);
    } catch (error) {
        console.error('Error adding product:', error);
        showStatusMessage('Failed to add product: ' + error.message, 'error');
    } finally {
        // Re-enable submit button
        submitButton.disabled = false;
        submitButton.innerHTML = originalButtonText;
    }
});

// Filter products by category
filterCategory.addEventListener('change', () => {
    loadProducts(filterCategory.value);
});

// Initialize
document.addEventListener('DOMContentLoaded', () => {
    firebase.auth().onAuthStateChanged(user => {
        if (!user) {
            window.location.href = 'admin-login.html';
            return;
        }

        setupImagePreviews();
        loadProducts('all');
    });
});

// ✅ Make sure Firebase is loaded before initializing
if (typeof firebase === "undefined") {
    console.error("❌ Firebase SDK not loaded! Check your <script> links in index.html.");
} else {
    console.log("✅ Firebase SDK loaded successfully.");
}

// Firebase configuration
const firebaseConfig = window.WRISTCANDY_CONFIG && window.WRISTCANDY_CONFIG.FIREBASE;
if (!firebaseConfig || !firebaseConfig.apiKey || !firebaseConfig.projectId) {
    throw new Error('Missing Firebase web config. Run npm run build in client or set the Firebase environment variables.');
}

// Initialize Firebase (only once)
if (!firebase.apps.length) {
    firebase.initializeApp(firebaseConfig);
} else {
    firebase.app(); // If already initialized, use that one
}

// Get Firebase services
const db = firebase.firestore();
const auth = firebase.auth();
console.log("✅ Firebase initialized");

const getApiBaseUrl = () => {
    const configuredUrl = window.WRISTCANDY_CONFIG && window.WRISTCANDY_CONFIG.API_BASE_URL;
    if (configuredUrl) return configuredUrl.replace(/\/$/, '');

    const isLocalhost = ['localhost', '127.0.0.1'].includes(window.location.hostname);
    return isLocalhost ? 'http://localhost:3000/api' : '/api';
};

const API_BASE_URL = getApiBaseUrl();

// DOM Elements for Auth UI
const loginLink = document.getElementById('login-link');
const userWelcome = document.getElementById('user-welcome');
const userName = document.getElementById('user-name');
const logoutBtn = document.getElementById('logout-btn');
const cartCount = document.querySelector('.cart-count');

// Check authentication state
auth.onAuthStateChanged(user => {
    if (user) {
        // User is signed in
        console.log('User signed in:', user.email);
        
        if (loginLink) loginLink.style.display = 'none';
        if (userWelcome) userWelcome.style.display = 'flex';
        
        // Get user's name from Firestore
        db.collection('users').doc(user.uid).get()
            .then(doc => {
                if (doc.exists && doc.data().name) {
                    if (userName) userName.textContent = doc.data().name.split(' ')[0]; // Show first name only
                } else {
                    if (userName) userName.textContent = user.email.split('@')[0]; // Use email username if name not available
                }
            });
        
        // Update cart count from user's cart data
        updateCartCount(user.uid);
    } else {
        // User is signed out
        console.log('User signed out');
        
        if (loginLink) loginLink.style.display = 'block';
        if (userWelcome) userWelcome.style.display = 'none';
        
        // Reset cart count
        if (cartCount) cartCount.textContent = '0';
    }
});

// Update cart count from Firestore
async function updateCartCount(userId) {
    try {
        const cartSnapshot = await db.collection('users').doc(userId)
            .collection('cartProducts').get();
        
        if (cartCount) {
            cartCount.textContent = cartSnapshot.size.toString();
        }
    } catch (error) {
        console.error('Error updating cart count:', error);
    }
}

// Logout functionality
if (logoutBtn) {
    logoutBtn.addEventListener('click', () => {
        auth.signOut().then(() => {
            console.log('User logged out');
            // No redirect needed as onAuthStateChanged will handle the UI update
        }).catch(error => {
            console.error('Error logging out:', error);
        });
    });
}

// Card slideshow functionality - used on login page
function initializeCardSlideshow() {
    console.log("Initializing card slideshow if present...");
    const cards = document.querySelectorAll('.card');
    const indicators = document.querySelectorAll('.indicator');
    
    // Only proceed if we have cards and indicators
    if (cards.length === 0 || indicators.length === 0) {
        console.log("No card slideshow elements found on this page");
        return;
    }
    
    console.log("Card slideshow elements found, initializing...");
    let currentCardIndex = 0;

    function showCard(index) {
        cards.forEach(card => card.classList.remove('active'));
        indicators.forEach(indicator => indicator.classList.remove('active'));

        cards[index].classList.add('active');
        indicators[index].classList.add('active');
        currentCardIndex = index;
    }

    // Initialize first card
    showCard(0);

    // Auto rotate cards
    setInterval(() => {
        let nextIndex = (currentCardIndex + 1) % cards.length;
        showCard(nextIndex);
    }, 5000);

    // Manual card navigation with indicators
    indicators.forEach((indicator, index) => {
        indicator.addEventListener('click', () => {
            showCard(index);
        });
    });
}

// Function to load products dynamically
async function loadProducts() {
    console.log("🔄 Starting to load products...");
    const productContainer = document.querySelector('.product-carousel');
    if (!productContainer) {
        console.error("❌ Product container (.product-carousel) not found in the DOM!");
        return;
    }
    
    console.log("✅ Product container found, clearing existing content");
    productContainer.innerHTML = ""; // Clear existing HTML

    try {
        console.log("📡 Fetching products from Firestore 'homeproducts' collection...");
        const productsSnapshot = await db.collection("homeproducts").get();
        
        console.log(`📦 Found ${productsSnapshot.size} products in the collection`);
        
        if (productsSnapshot.empty) {
            console.warn("⚠️ No products found in the 'homeproducts' collection");
            productContainer.innerHTML = `
                <div style="text-align: center; padding: 2rem;">
                    <p>No products available at the moment. Please check back later.</p>
                </div>
            `;
            return;
        }
        
        productsSnapshot.forEach((doc) => {
            const product = doc.data();
            console.log(`🏷️ Processing product: ${product.name}`);

            // Create the product card dynamically
            const productCard = `
                <div class="product-card" data-id="${doc.id}" data-category="homeproducts">
                    <div class="product-images">
                        <div class="image-slider">
                            <img src="${product.photolink1}" alt="${product.name} Front">
                            <img src="${product.photolink2}" alt="${product.name} Side">
                            <img src="${product.photolink3}" alt="${product.name} Back">
                        </div>
                        <button class="slide-btn prev-btn">
                            <i class="fas fa-chevron-left"></i>
                        </button>
                        <button class="slide-btn next-btn">
                            <i class="fas fa-chevron-right"></i>
                        </button>
                    </div>
                    <div class="product-info">
                        <h4>${product.name}</h4>
                        <p class="price">₹${product.price}/-</p>
                        <p class="description">${product.description}</p>
                        <button class="buy-now">Add to Cart</button>
                    </div>
                </div>
            `;

            productContainer.innerHTML += productCard;
        });

        console.log("✅ Products loaded successfully! Setting up UI interactions...");

        // Make product cards clickable to go to product details page
        document.querySelectorAll('.product-card').forEach(card => {
            card.addEventListener('click', function(e) {
                // Don't navigate if clicking on buttons or image slider controls
                if (!e.target.closest('.buy-now') && 
                    !e.target.closest('.slide-btn') && 
                    !e.target.closest('.wishlist-btn')) {
                    const productId = this.getAttribute('data-id');
                    const category = this.getAttribute('data-category');
                    window.location.href = `product.html?id=${productId}&category=${category}`;
                }
            });
            
            // Add cursor pointer to indicate clickable
            card.style.cursor = 'pointer';
        });

        // Now that products are loaded, set up the various functionalities
        setupImageSliders();
        setupAddToCart();
        setupCarouselNavigation();
        
        console.log("🎉 Product carousel fully initialized!");
    } catch (error) {
        console.error("❌ Error loading products:", error);
        productContainer.innerHTML = `
            <div style="text-align: center; padding: 2rem; color: #e74c3c;">
                <p>Error loading products. Please try refreshing the page.</p>
            </div>
        `;
    }
}

// Function to set up image sliders
function setupImageSliders() {
    document.querySelectorAll('.product-card').forEach(card => {
        const slider = card.querySelector('.image-slider');
        const images = card.querySelectorAll('.image-slider img');
        const prevBtn = card.querySelector('.prev-btn');
        const nextBtn = card.querySelector('.next-btn');
        let currentIndex = 0;

        function updateSlider() {
            slider.style.transform = `translateX(-${currentIndex * 100}%)`;
        }

        prevBtn.addEventListener('click', (e) => {
            e.preventDefault();
            currentIndex = (currentIndex - 1 + images.length) % images.length;
            updateSlider();
        });

        nextBtn.addEventListener('click', (e) => {
            e.preventDefault();
            currentIndex = (currentIndex + 1) % images.length;
            updateSlider();
        });

        // Touch swipe functionality
        let touchStartX = 0;
        let touchEndX = 0;

        slider.addEventListener('touchstart', e => {
            touchStartX = e.changedTouches[0].screenX;
        });

        slider.addEventListener('touchend', e => {
            touchEndX = e.changedTouches[0].screenX;
            if (touchStartX - touchEndX > 50) {
                nextBtn.click();
            } else if (touchEndX - touchStartX > 50) {
                prevBtn.click();
            }
        });
    });
}

// Function to set up Add to Cart functionality
function setupAddToCart() {
    const buyButtons = document.querySelectorAll('.buy-now');
    
    buyButtons.forEach(button => {
        button.addEventListener('click', async () => {
            // Get product details
            const productCard = button.closest('.product-card');
            const productId = productCard.getAttribute('data-id');
            const category = productCard.getAttribute('data-category');
            
            // Check if user is logged in
            const user = auth.currentUser;
            
            if (user) {
                try {
                    // Add to Firestore cart
                    await addToCart(user.uid, productId, category);
                    
                    // Update UI
                    const currentCount = parseInt(cartCount.textContent) || 0;
                    cartCount.textContent = (currentCount + 1).toString();
                    
                    // Animation for added to cart
                    button.textContent = "Added to Cart!";
                    button.style.backgroundColor = "#d4af37";
                    
                    setTimeout(() => {
                        button.textContent = "Add to Cart";
                        button.style.backgroundColor = "#1a1a1a";
                    }, 1500);
                } catch (error) {
                    console.error('Error adding to cart:', error);
                }
            } else {
                // Prompt user to login
                alert('Please login to add items to your cart');
                window.location.href = 'login.html';
            }
        });
    });
}

// Add product to user's cart in Firestore
async function addToCart(userId, productId, category) {
    try {
        // Check if product already exists in cart
        const cartRef = db.collection('users').doc(userId).collection('cartProducts');
        const existingItem = await cartRef.where('productId', '==', productId).get();
        
        if (!existingItem.empty) {
            // Product already in cart, increment quantity
            const doc = existingItem.docs[0];
            const currentQuantity = doc.data().quantity || 1;
            
            await cartRef.doc(doc.id).update({
                quantity: currentQuantity + 1
            });
            
            console.log('Product quantity updated in cart');
        } else {
            // Add new product to cart
            await cartRef.add({
                productId,
                category,
                quantity: 1,
                addedAt: firebase.firestore.FieldValue.serverTimestamp()
            });
            
            console.log('Product added to cart');
        }
    } catch (error) {
        console.error('Error adding to cart:', error);
        throw error;
    }
}

// Add product to cart with specified quantity (used on product details page)
async function addToCartDetails(userId, productId, category, quantity = 1) {
    try {
        // Check if product already exists in cart
        const cartRef = db.collection('users').doc(userId).collection('cartProducts');
        const existingItem = await cartRef.where('productId', '==', productId).get();
        
        if (!existingItem.empty) {
            // Product already in cart, update quantity
            const doc = existingItem.docs[0];
            const currentQuantity = doc.data().quantity || 1;
            
            await cartRef.doc(doc.id).update({
                quantity: currentQuantity + quantity
            });
            
            console.log('Product quantity updated in cart');
        } else {
            // Add new product to cart
            await cartRef.add({
                productId,
                category,
                quantity: quantity,
                addedAt: firebase.firestore.FieldValue.serverTimestamp()
            });
            
            console.log('Product added to cart');
        }
        
        // Update cart badge count
        updateCartCount(userId);
        
        return true;
    } catch (error) {
        console.error('Error adding to cart:', error);
        throw error;
    }
}

// Function to update cart count badge
async function updateCartBadge(userId) {
    try {
        const cartSnapshot = await db.collection('users').doc(userId)
            .collection('cartProducts').get();
        
        const cartCount = document.querySelector('.cart-count');
        if (cartCount) {
            cartCount.textContent = cartSnapshot.size.toString();
        }
    } catch (error) {
        console.error('Error updating cart badge:', error);
    }
}

// Function to set up carousel navigation for mobile
function setupCarouselNavigation() {
    const productCarousel = document.querySelector('.product-carousel');
    const prevCarouselBtn = document.querySelector('.prev-carousel');
    const nextCarouselBtn = document.querySelector('.next-carousel');
    
    if (productCarousel && prevCarouselBtn && nextCarouselBtn) {
        const productCards = document.querySelectorAll('.product-card');
        
        // Responsive behavior for carousel
        if (window.innerWidth <= 768) {
            let currentCardIndex = 0;
            
            function showCard(index) {
                productCards.forEach((card, i) => {
                    card.style.display = i === index ? 'block' : 'none';
                });
            }
            
            showCard(currentCardIndex);
            
            prevCarouselBtn.addEventListener('click', () => {
                currentCardIndex = (currentCardIndex - 1 + productCards.length) % productCards.length;
                showCard(currentCardIndex);
            });
            
            nextCarouselBtn.addEventListener('click', () => {
                currentCardIndex = (currentCardIndex + 1) % productCards.length;
                showCard(currentCardIndex);
            });
        }
    }
}

// LOGIN PAGE FUNCTIONS
function initializeLoginPage() {
    console.log("🔑 Initializing login page...");

    // DOM elements
    const loginToggle = document.getElementById('login-toggle');
    const signupToggle = document.getElementById('signup-toggle');
    const loginForm = document.getElementById('login-form');
    const signupForm = document.getElementById('signup-form');
    const verificationMessage = document.getElementById('verification-message');
    const authMessage = document.getElementById('auth-message');
    const resendEmailBtn = document.getElementById('resend-email');
    const googleAuthBtn = document.getElementById('google-auth');
    const facebookAuthBtn = document.getElementById('facebook-auth');
    const forgotPasswordLink = document.getElementById('forgot-password');
    const loading = document.getElementById('loading');

    // Hide loading animation after page load
    window.addEventListener('load', () => {
        setTimeout(() => {
            loading.classList.add('hidden');
        }, 800);
    });

    // Toggle between login and signup forms
    loginToggle.addEventListener('click', () => {
        loginToggle.classList.add('active');
        signupToggle.classList.remove('active');
        loginForm.classList.add('active');
        signupForm.classList.remove('active');
        verificationMessage.style.display = 'none';
        clearAuthMessage();
        clearFormErrors();
    });

    signupToggle.addEventListener('click', () => {
        signupToggle.classList.add('active');
        loginToggle.classList.remove('active');
        signupForm.classList.add('active');
        loginForm.classList.remove('active');
        verificationMessage.style.display = 'none';
        clearAuthMessage();
        clearFormErrors();
    });

    // Login Form Submission
    loginForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        clearFormErrors();
        
        const email = document.getElementById('login-email').value;
        const password = document.getElementById('login-password').value;
        
        // Validate inputs
        let isValid = true;
        
        if (!validateEmail(email)) {
            showFormError('login-email-error');
            isValid = false;
        }
        
        if (password.length < 6) {
            showFormError('login-password-error');
            isValid = false;
        }
        
        if (!isValid) return;
        
        // Show loading
        loading.classList.remove('hidden');
        
        try {
            // Sign in with email and password
            const userCredential = await auth.signInWithEmailAndPassword(email, password);
            const user = userCredential.user;
            
            if (user.emailVerified) {
                // Redirect to home page if email is verified
                showAuthMessage('Login successful. Redirecting...', 'success');
                setTimeout(() => {
                    window.location.href = 'index.html';
                }, 1500);
            } else {
                // Show verification required message
                auth.signOut();
                showAuthMessage('Please verify your email before logging in.', 'error');
                
                // Display verification message with resend option
                loginForm.style.display = 'none';
                verificationMessage.style.display = 'block';
            }
        } catch (error) {
            console.error('Login error:', error);
            
            // Handle specific error codes
            if (error.code === 'auth/user-not-found' || error.code === 'auth/wrong-password') {
                showAuthMessage('Invalid email or password. Please try again.', 'error');
            } else if (error.code === 'auth/too-many-requests') {
                showAuthMessage('Too many failed login attempts. Please try again later or reset your password.', 'error');
            } else {
                showAuthMessage('An error occurred during login. Please try again.', 'error');
            }
        } finally {
            loading.classList.add('hidden');
        }
    });       

    // Sign Up Form Submission
    signupForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        clearFormErrors();
        
        const name = document.getElementById('signup-name').value;
        const email = document.getElementById('signup-email').value;
        const password = document.getElementById('signup-password').value;
        const confirmPassword = document.getElementById('signup-confirm').value;
        
        // Validate inputs
        let isValid = true;
        
        if (name.trim() === '') {
            showFormError('signup-name-error');
            isValid = false;
        }
        
        if (!validateEmail(email)) {
            showFormError('signup-email-error');
            isValid = false;
        }
        
        if (password.length < 6) {
            showFormError('signup-password-error');
            isValid = false;
        }
        
        if (password !== confirmPassword) {
            showFormError('signup-confirm-error');
            isValid = false;
        }
        
        if (!isValid) return;
        
        // Show loading
        loading.classList.remove('hidden');
        
        try {
            // Create user with email and password
            const userCredential = await auth.createUserWithEmailAndPassword(email, password);
            const user = userCredential.user;
            
            // Send email verification
            await user.sendEmailVerification();
            
            // Save user data to Firestore
            await db.collection('users').doc(user.uid).set({
                name: name,
                email: email,
                createdAt: firebase.firestore.FieldValue.serverTimestamp()
            });
            
            // Sign out the user until email is verified
            await auth.signOut();
            
            // Show verification message
            signupForm.style.display = 'none';
            verificationMessage.style.display = 'block';
            
        } catch (error) {
            console.error('Signup error:', error);
            
            if (error.code === 'auth/email-already-in-use') {
                showAuthMessage('Email is already in use. Please use a different email or try logging in.', 'error');
            } else {
                showAuthMessage('An error occurred during sign up. Please try again.', 'error');
            }
        } finally {
            loading.classList.add('hidden');
        }
    });

    // Google Authentication
    if (googleAuthBtn) {
        googleAuthBtn.addEventListener('click', async () => {
            loading.classList.remove('hidden');
            
            try {
                const provider = new firebase.auth.GoogleAuthProvider();
                const result = await auth.signInWithPopup(provider);
                const user = result.user;
                
                // Check if user exists in Firestore
                const userDoc = await db.collection('users').doc(user.uid).get();
                
                if (!userDoc.exists) {
                    // Create new user record if first time
                    await db.collection('users').doc(user.uid).set({
                        name: user.displayName,
                        email: user.email,
                        photoURL: user.photoURL,
                        createdAt: firebase.firestore.FieldValue.serverTimestamp()
                    });
                }
                
                // Redirect to home page
                showAuthMessage('Login successful. Redirecting...', 'success');
                setTimeout(() => {
                    window.location.href = 'index.html';
                }, 1500);
                
            } catch (error) {
                console.error('Google auth error:', error);
                showAuthMessage('Google authentication failed. Please try again.', 'error');
            } finally {
                loading.classList.add('hidden');
            }
        });
    }

    // Facebook Authentication
    if (facebookAuthBtn) {
        facebookAuthBtn.addEventListener('click', async () => {
            loading.classList.remove('hidden');
            
            try {
                const provider = new firebase.auth.FacebookAuthProvider();
                const result = await auth.signInWithPopup(provider);
                const user = result.user;
                
                // Check if user exists in Firestore
                const userDoc = await db.collection('users').doc(user.uid).get();
                
                if (!userDoc.exists) {
                    // Create new user record if first time
                    await db.collection('users').doc(user.uid).set({
                        name: user.displayName,
                        email: user.email,
                        photoURL: user.photoURL,
                        createdAt: firebase.firestore.FieldValue.serverTimestamp()
                    });
                }
                
                // Redirect to home page
                showAuthMessage('Login successful. Redirecting...', 'success');
                setTimeout(() => {
                    window.location.href = 'index.html';
                }, 1500);
                
            } catch (error) {
                console.error('Facebook auth error:', error);
                showAuthMessage('Facebook authentication failed. Please try again.', 'error');
            } finally {
                loading.classList.add('hidden');
            }
        });
    }

    // Forgot Password
    if (forgotPasswordLink) {
        forgotPasswordLink.addEventListener('click', async (e) => {
            e.preventDefault();
            
            const email = document.getElementById('login-email').value;
            
            if (!validateEmail(email)) {
                showAuthMessage('Please enter a valid email address.', 'error');
                return;
            }
            
            loading.classList.remove('hidden');
            
            try {
                await auth.sendPasswordResetEmail(email);
                showAuthMessage('Password reset email sent. Please check your inbox.', 'success');
            } catch (error) {
                console.error('Password reset error:', error);
                showAuthMessage('Failed to send password reset email. Please try again.', 'error');
            } finally {
                loading.classList.add('hidden');
            }
        });
    }

    // Resend Verification Email
    if (resendEmailBtn) {
        resendEmailBtn.addEventListener('click', async () => {
            const email = document.getElementById('signup-email').value;
            
            if (!validateEmail(email)) {
                showAuthMessage('Please enter a valid email address.', 'error');
                return;
            }
            
            loading.classList.remove('hidden');
            
            try {
                // Sign in to get the current user
                await auth.signInWithEmailAndPassword(email, document.getElementById('signup-password').value);
                const user = auth.currentUser;
                
                if (user) {
                    await user.sendEmailVerification();
                    await auth.signOut();
                    showAuthMessage('Verification email resent. Please check your inbox.', 'success');
                }
            } catch (error) {
                console.error('Resend verification error:', error);
                showAuthMessage('Failed to resend verification email. Please try again.', 'error');
            } finally {
                loading.classList.add('hidden');
            }
        });
    }

    // Login page utility functions
    function validateEmail(email) {
        const re = /^(([^<>()\[\]\\.,;:\s@"]+(\.[^<>()\[\]\\.,;:\s@"]+)*)|(".+"))@((\[[0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3}])|(([a-zA-Z\-0-9]+\.)+[a-zA-Z]{2,}))$/;
        return re.test(email.toLowerCase());
    }

    function showFormError(errorId) {
        document.getElementById(errorId).style.display = 'block';
    }

    function clearFormErrors() {
        const errors = document.querySelectorAll('.form-error');
        errors.forEach(error => error.style.display = 'none');
    }

    function showAuthMessage(message, type) {
        authMessage.textContent = message;
        authMessage.className = 'auth-message';
        authMessage.classList.add(`auth-${type}`);
        authMessage.style.display = 'block';
    }

    function clearAuthMessage() {
        authMessage.style.display = 'none';
        authMessage.textContent = '';
    }
}

// Update copyright year
    const copyrightEl = document.querySelector('.copyright p');
    if (copyrightEl) {
        console.log("©️ Updating copyright year...");
        copyrightEl.textContent = `© ${new Date().getFullYear()} WristCandy. All rights reserved.`;
    }
    
    console.log("✅ Page initialization complete!");


// Page initialization
document.addEventListener('DOMContentLoaded', function() {
    console.log("🚀 DOM fully loaded - initializing page...");
    
    // Initialize specific pages based on URL
    const currentPath = window.location.pathname;
    
    // Male products page
    if (currentPath.includes('male.html')) {
        console.log("👔 Male products page detected");
        setupViewModeToggle();
        setupFilters();
        loadMaleProducts();
    }
    
    // Female products page
    else if (currentPath.includes('female.html')) {
        console.log("👗 Female products page detected");
        setupViewModeToggle();
        setupFilters();
        loadFemaleProducts();
    }
    
    // Unisex products page
    else if (currentPath.includes('unisex.html')) {
        console.log("⌚ Unisex products page detected");
        setupViewModeToggle();
        setupFilters();
        loadUnisexProducts();
    }
});

// Function to load brands from Firestore and display them in a continuous marquee
async function loadBrands() {
    console.log("🔄 Starting to load brands...");
    const brandsSlider = document.querySelector('.brands-slider');
    
    if (!brandsSlider) {
        console.error("❌ Brands slider element not found in the DOM!");
        return;
    }
    
    console.log("✅ Brands slider found, clearing existing content");
    brandsSlider.innerHTML = "";

    try {
        console.log("📡 Fetching brands from Firestore 'brands' collection...");
        const brandsSnapshot = await db.collection("brands").get();
        
        console.log(`📦 Found ${brandsSnapshot.size} brands in the collection`);
        
        if (brandsSnapshot.empty) {
            console.warn("⚠️ No brands found in the 'brands' collection");
            brandsSlider.innerHTML = `
                <div style="text-align: center; padding: 2rem;">
                    <p>No brands available at the moment.</p>
                </div>
            `;
            return;
        }
        
        // Create array of brands
        const brands = [];
        brandsSnapshot.forEach((doc) => {
            const brand = doc.data();
            // Make sure brand has valid image URL
            if (brand.imageUrl) {
                brands.push(brand);
            } else {
                console.warn(`⚠️ Brand ${brand.name || doc.id} has no valid imageUrl property`);
            }
        });
        
        if (brands.length === 0) {
            brandsSlider.innerHTML = `
                <div style="text-align: center; padding: 2rem;">
                    <p>No brand images available at the moment.</p>
                </div>
            `;
            return;
        }
        
        // Create marquee structure
        // We'll create two identical sets of brands to ensure smooth infinite scrolling
        const marqueeInner = document.createElement('div');
        marqueeInner.className = 'marquee-inner';
        
        // Build two identical sets of brands for continuous scrolling
        for (let i = 0; i < 2; i++) {
            const brandSet = document.createElement('div');
            brandSet.className = 'brand-set';
            
            // Add brands to this set
            brands.forEach(brand => {
                const brandItem = document.createElement('div');
                brandItem.className = 'brand-item';
                
                const img = document.createElement('img');
                img.src = brand.imageUrl;
                img.alt = brand.name;
                img.title = brand.name;
                
                // Add error handling for images
                img.onerror = function() {
                    console.warn(`⚠️ Failed to load image for brand: ${brand.name}`);
                    this.src = 'data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMjAwIiBoZWlnaHQ9IjEwMCIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj48cmVjdCB3aWR0aD0iMjAwIiBoZWlnaHQ9IjEwMCIgZmlsbD0iI2YwZjBmMCIvPjx0ZXh0IHg9IjUwJSIgeT0iNTAlIiBmb250LWZhbWlseT0iQXJpYWwsIHNhbnMtc2VyaWYiIGZvbnQtc2l6ZT0iMTQiIHRleHQtYW5jaG9yPSJtaWRkbGUiIGRvbWluYW50LWJhc2VsaW5lPSJtaWRkbGUiIGZpbGw9IiM5OTkiPkxvZ288L3RleHQ+PC9zdmc+';
                    this.alt = `${brand.name} (image not available)`;
                };
                
                // Add click handler to go to the brand page
                brandItem.addEventListener('click', () => {
                    window.location.href = `brands.html?brand=${brand.id}`;
                });
                
                brandItem.appendChild(img);
                brandSet.appendChild(brandItem);
            });
            
            marqueeInner.appendChild(brandSet);
        }
        
        brandsSlider.appendChild(marqueeInner);
        
        console.log("✅ Brands loaded successfully! Setting up auto-scroll");
        
        // Set up the auto-scroll animation
        setupBrandsMarquee();
        
    } catch (error) {
        console.error("❌ Error loading brands:", error);
        brandsSlider.innerHTML = `
            <div style="text-align: center; padding: 2rem; color: #e74c3c;">
                <p>Error loading brands. Please try refreshing the page.</p>
            </div>
        `;
    }
}

// Function to set up brands marquee
function setupBrandsMarquee() {
    const marqueeInner = document.querySelector('.marquee-inner');
    if (!marqueeInner) return;
    
    // Calculate animation duration based on number of brands and screen width
    // Adjust this for faster/slower scrolling
    const brandSet = document.querySelector('.brand-set');
    if (!brandSet) return;
    
    const brandSetWidth = brandSet.offsetWidth;
    const secondsPerPixel = 0.01; // Adjust this to control speed (higher = slower)
    const duration = brandSetWidth * secondsPerPixel;
    
    // Apply CSS animation
    marqueeInner.style.animationDuration = `${duration}s`;
    marqueeInner.classList.add('scrolling');
    
    // Pause animation on hover
    const brandsContainer = document.querySelector('.brands-slideshow-container');
    if (brandsContainer) {
        brandsContainer.addEventListener('mouseenter', () => {
            marqueeInner.style.animationPlayState = 'paused';
        });
        
        brandsContainer.addEventListener('mouseleave', () => {
            marqueeInner.style.animationPlayState = 'running';
        });
    }
}

// Function to handle hero video background
function setupHeroVideos() {
    console.log("🎬 Setting up hero video backgrounds...");
    const videos = document.querySelectorAll('.video-panel video');
    
    if (!videos.length) {
        console.log("❌ No hero videos found");
        return;
    }
    
    // Function to handle video loading errors
    function handleVideoError(event) {
        const videoElement = event.target;
        const videoPanel = videoElement.closest('.video-panel');
        
        console.error("❌ Error loading video:", videoElement.querySelector('source').src);
        
        // Add a fallback background color/image
        videoPanel.style.background = "linear-gradient(45deg, #1a1a1a, #333)";
        videoElement.style.display = "none";
    }
    
    // Manage playback and loading for each video
    videos.forEach((video, index) => {
        // Add error handling
        video.addEventListener('error', handleVideoError);
        
        // If video is taking too long to load, trigger playback anyway
        setTimeout(() => {
            if (video.readyState === 0) { // HAVE_NOTHING - no information available
                console.warn(`⚠️ Video ${index + 1} taking too long to load, forcing playback attempt`);
                video.load();
                video.play().catch(err => {
                    console.error(`❌ Could not play video ${index + 1}:`, err);
                });
            }
        }, 2000);
        
        // Try to play the video
        video.play().catch(err => {
            console.warn(`⚠️ Initial play attempt for video ${index + 1} failed:`, err);
            // This often happens due to browser autoplay policies
            // We'll try again when user interacts with the page
        });
    });
    
    // Resume videos on first user interaction (helps with autoplay restrictions)
    function resumeVideos() {
        videos.forEach((video, index) => {
            if (video.paused) {
                video.play().catch(err => {
                    console.error(`❌ Could not play video ${index + 1} on user interaction:`, err);
                });
            }
        });
        // Remove the listeners after first interaction
        document.removeEventListener('click', resumeVideos);
        document.removeEventListener('touchstart', resumeVideos);
    }
    
    document.addEventListener('click', resumeVideos);
    document.addEventListener('touchstart', resumeVideos);
    
    console.log("✅ Hero video setup complete");
}

// Function to load male products dynamically from Firestore
async function loadMaleProducts(page = 1) {
    console.log(`🔄 Starting to load male products (page ${page})...`);
    const productsContainer = document.getElementById('products-container');
    
    if (!productsContainer) {
        console.error("❌ Products container (#products-container) not found in the DOM!");
        return;
    }
    
    console.log("✅ Products container found, clearing existing content");
    productsContainer.innerHTML = `
        <div class="loading-indicator">
            <i class="fas fa-spinner fa-spin"></i>
            <p>Loading products...</p>
        </div>
    `; 
    
    // Get filter values
    const sortBy = document.getElementById('sort-select').value;
    const brandFilter = document.getElementById('brand-select').value;
    const typeFilter = document.getElementById('type-select').value;
    
    try {
        console.log("📡 Fetching products from Firestore 'male' collection...");
        let productsQuery = db.collection("male");
        
        // Apply filters
        if (brandFilter !== 'all') {
            console.log(`🔍 Filtering by brand: ${brandFilter}`);
            productsQuery = productsQuery.where('brand', '==', brandFilter);
        }
        
        if (typeFilter !== 'all') {
            console.log(`🔍 Filtering by type: ${typeFilter}`);
            productsQuery = productsQuery.where('type', '==', typeFilter);
        }
        
        // Get the products
        const productsSnapshot = await productsQuery.get();
        
        console.log(`📦 Found ${productsSnapshot.size} products in the collection`);
        
        if (productsSnapshot.empty) {
            console.warn("⚠️ No products found in the 'male' collection");
            productsContainer.innerHTML = `
                <div style="text-align: center; padding: 2rem;">
                    <p>No products available matching your criteria. Please try different filters.</p>
                </div>
            `;
            
            // Hide pagination if no products
            document.querySelector('.pagination').style.display = 'none';
            return;
        }
        
        // Convert to array for sorting and pagination
        let products = [];
        productsSnapshot.forEach((doc) => {
            products.push({
                id: doc.id,
                ...doc.data()
            });
        });
        
        // Apply sorting
        console.log(`🔄 Sorting products by: ${sortBy}`);
        switch(sortBy) {
            case 'price-low':
                products.sort((a, b) => {
                    // Parse prices by removing non-numeric characters for comparison only
                    const priceA = parseFloat(a.price.replace(/[^0-9.-]+/g, ""));
                    const priceB = parseFloat(b.price.replace(/[^0-9.-]+/g, ""));
                    return priceA - priceB;
                });
                break;
            case 'price-high':
                products.sort((a, b) => {
                    // Parse prices by removing non-numeric characters for comparison only
                    const priceA = parseFloat(a.price.replace(/[^0-9.-]+/g, ""));
                    const priceB = parseFloat(b.price.replace(/[^0-9.-]+/g, ""));
                    return priceB - priceA;
                });
                break;
            case 'newest':
                products.sort((a, b) => {
                    const dateA = a.createdAt ? a.createdAt.toDate() : new Date(0);
                    const dateB = b.createdAt ? b.createdAt.toDate() : new Date(0);
                    return dateB - dateA;
                });
                break;
            case 'best-selling':
                products.sort((a, b) => (b.salesCount || 0) - (a.salesCount || 0));
                break;
            // For 'featured', use the default order or a featured flag
            case 'featured':
            default:
                products.sort((a, b) => (b.featured || 0) - (a.featured || 0));
        }
        
        // Show pagination if we have enough products
        const pagination = document.querySelector('.pagination');
        const productsPerPage = 8; // Adjust based on your design
        const totalPages = Math.ceil(products.length / productsPerPage);
        
        if (pagination) {
            if (totalPages > 1) {
                pagination.style.display = 'flex';
                setupPagination(totalPages, page);
            } else {
                pagination.style.display = 'none';
            }
        }
        
        // Apply pagination
        const startIndex = (page - 1) * productsPerPage;
        const endIndex = startIndex + productsPerPage;
        const paginatedProducts = products.slice(startIndex, endIndex);
        
        // Clear container
        productsContainer.innerHTML = '';
        
        // Create product cards for each product - using the same format as index.html
        paginatedProducts.forEach((product) => {
            // Create the product card HTML directly (like in loadProducts function)
            const productCard = `
                <div class="product-card" data-id="${product.id}" data-category="male">
                    <div class="product-images">
                        <div class="image-slider">
                            <img src="${product.photolink1}" alt="${product.name} Front">
                            <img src="${product.photolink2}" alt="${product.name} Side">
                            <img src="${product.photolink3}" alt="${product.name} Back">
                        </div>
                        <button class="slide-btn prev-btn">
                            <i class="fas fa-chevron-left"></i>
                        </button>
                        <button class="slide-btn next-btn">
                            <i class="fas fa-chevron-right"></i>
                        </button>
                    </div>
                    <div class="product-info">
                        <h4>${product.name}</h4>
                        <p class="price">₹${product.price}/-</p>
                        <p class="description">${product.description}</p>
                        <button class="buy-now">Add to Cart</button>
                    </div>
                </div>
            `;

            // Add to container
            productsContainer.innerHTML += productCard;
        });
        
        // If no products after filtering
        if (paginatedProducts.length === 0) {
            productsContainer.innerHTML = `
                <div style="text-align: center; padding: 2rem;">
                    <p>No products available matching your criteria. Please try different filters.</p>
                </div>
            `;
            
            // Hide pagination
            if (pagination) pagination.style.display = 'none';
        }
        
        console.log("✅ Male products loaded successfully! Setting up UI interactions...");
        
        // Make product cards clickable to go to product details page
        document.querySelectorAll('.product-card').forEach(card => {
            card.addEventListener('click', function(e) {
                // Don't navigate if clicking on buttons or image slider controls
                if (!e.target.closest('.buy-now') && 
                    !e.target.closest('.slide-btn') && 
                    !e.target.closest('.wishlist-btn')) {
                    const productId = this.getAttribute('data-id');
                    const category = this.getAttribute('data-category');
                    window.location.href = `product.html?id=${productId}&category=${category}`;
                }
            });
            
            // Add cursor pointer to indicate clickable
            card.style.cursor = 'pointer';
        });
        
        // Setup product interactions - same as index.html
        setupImageSliders();
        setupAddToCart();
        setupCarouselNavigation();
        
        // Scroll to top of products section
        document.querySelector('.products-section').scrollIntoView({ behavior: 'smooth', block: 'start' });
        
        console.log("🎉 Male products page fully initialized!");
    } catch (error) {
        console.error("❌ Error loading male products:", error);
        productsContainer.innerHTML = `
            <div style="text-align: center; padding: 2rem; color: #e74c3c;">
                <p>Error loading products. Please try refreshing the page.</p>
            </div>
        `;
    }
}

// Function to setup pagination
function setupPagination(totalPages, currentPage) {
    const pagination = document.querySelector('.pagination');
    if (!pagination) return;
    
    // Clear existing pagination buttons
    pagination.innerHTML = '';
    
    // Determine pagination range
    let startPage = Math.max(1, currentPage - 1);
    let endPage = Math.min(totalPages, startPage + 2);
    
    // Adjust if we're at the end
    if (endPage - startPage < 2) {
        startPage = Math.max(1, endPage - 2);
    }
    
    // Add first page button if not included in range
    if (startPage > 1) {
        const firstPageBtn = document.createElement('button');
        firstPageBtn.className = 'page-btn';
        firstPageBtn.textContent = '1';
        firstPageBtn.addEventListener('click', () => loadMaleProducts(1));
        pagination.appendChild(firstPageBtn);
        
        // Add ellipsis if needed
        if (startPage > 2) {
            const ellipsis = document.createElement('span');
            ellipsis.className = 'page-ellipsis';
            ellipsis.textContent = '...';
            pagination.appendChild(ellipsis);
        }
    }
    
    // Add page buttons
    for (let i = startPage; i <= endPage; i++) {
        const pageBtn = document.createElement('button');
        pageBtn.className = `page-btn ${i === currentPage ? 'active' : ''}`;
        pageBtn.textContent = i.toString();
        pageBtn.addEventListener('click', () => {
            if (i !== currentPage) {
                loadMaleProducts(i);
            }
        });
        pagination.appendChild(pageBtn);
    }
    
    // Add last page button if not included in range
    if (endPage < totalPages) {
        // Add ellipsis if needed
        if (endPage < totalPages - 1) {
            const ellipsis = document.createElement('span');
            ellipsis.className = 'page-ellipsis';
            ellipsis.textContent = '...';
            pagination.appendChild(ellipsis);
        }
        
        const lastPageBtn = document.createElement('button');
        lastPageBtn.className = 'page-btn';
        lastPageBtn.textContent = totalPages.toString();
        lastPageBtn.addEventListener('click', () => loadMaleProducts(totalPages));
        pagination.appendChild(lastPageBtn);
    }
    
    // Add next button
    if (currentPage < totalPages) {
        const nextBtn = document.createElement('button');
        nextBtn.className = 'page-btn';
        nextBtn.innerHTML = '<i class="fas fa-chevron-right"></i>';
        nextBtn.addEventListener('click', () => loadMaleProducts(currentPage + 1));
        pagination.appendChild(nextBtn);
    }
    
    // Add previous button if not on first page
    if (currentPage > 1) {
        const prevBtn = document.createElement('button');
        prevBtn.className = 'page-btn';
        prevBtn.innerHTML = '<i class="fas fa-chevron-left"></i>';
        prevBtn.addEventListener('click', () => loadMaleProducts(currentPage - 1));
        
        // Insert at the beginning
        pagination.insertBefore(prevBtn, pagination.firstChild);
    }
}

// Function to setup view mode toggling (grid/list)
function setupViewModeToggle() {
    const gridViewBtn = document.getElementById('grid-view');
    const listViewBtn = document.getElementById('list-view');
    const productsContainer = document.getElementById('products-container');
    
    if (!gridViewBtn || !listViewBtn || !productsContainer) return;
    
    gridViewBtn.addEventListener('click', () => {
        gridViewBtn.classList.add('active');
        listViewBtn.classList.remove('active');
        
        // Remove list-view class from all product cards
        document.querySelectorAll('.product-card').forEach(card => {
            card.classList.remove('list-view');
        });
    });
    
    listViewBtn.addEventListener('click', () => {
        listViewBtn.classList.add('active');
        gridViewBtn.classList.remove('active');
        
        // Add list-view class to all product cards
        document.querySelectorAll('.product-card').forEach(card => {
            card.classList.add('list-view');
        });
    });
}

// Function to setup filters
function setupFilters() {
    const sortSelect = document.getElementById('sort-select');
    const brandSelect = document.getElementById('brand-select');
    const typeSelect = document.getElementById('type-select');
    
    const filterChangeHandler = () => {
        // For male.html page
        if (window.location.pathname.includes('male.html')) {
            loadMaleProducts();
        } 
        // For female.html page
        else if (window.location.pathname.includes('female.html')) {
            loadFemaleProducts();
        }
        // For unisex.html page
        else if (window.location.pathname.includes('unisex.html')) {
            loadUnisexProducts();
        }
    };
    
    // Add event listeners for filter changes
    if (sortSelect) sortSelect.addEventListener('change', filterChangeHandler);
    if (brandSelect) brandSelect.addEventListener('change', filterChangeHandler);
    if (typeSelect) typeSelect.addEventListener('change', filterChangeHandler);
}

// Function to load female products dynamically from Firestore
async function loadFemaleProducts(page = 1) {
    console.log(`🔄 Starting to load female products (page ${page})...`);
    const productsContainer = document.getElementById('products-container');
    
    if (!productsContainer) {
        console.error("❌ Products container (#products-container) not found in the DOM!");
        return;
    }
    
    console.log("✅ Products container found, clearing existing content");
    productsContainer.innerHTML = `
        <div class="loading-indicator">
            <i class="fas fa-spinner fa-spin"></i>
            <p>Loading products...</p>
        </div>
    `; 
    
    // Get filter values
    const sortBy = document.getElementById('sort-select').value;
    const brandFilter = document.getElementById('brand-select').value;
    const typeFilter = document.getElementById('type-select').value;
    
    try {
        console.log("📡 Fetching products from Firestore 'female' collection...");
        let productsQuery = db.collection("female");
        
        // Apply filters
        if (brandFilter !== 'all') {
            console.log(`🔍 Filtering by brand: ${brandFilter}`);
            productsQuery = productsQuery.where('brand', '==', brandFilter);
        }
        
        if (typeFilter !== 'all') {
            console.log(`🔍 Filtering by type: ${typeFilter}`);
            productsQuery = productsQuery.where('type', '==', typeFilter);
        }
        
        // Get the products
        const productsSnapshot = await productsQuery.get();
        
        console.log(`📦 Found ${productsSnapshot.size} products in the collection`);
        
        if (productsSnapshot.empty) {
            console.warn("⚠️ No products found in the 'female' collection");
            productsContainer.innerHTML = `
                <div style="text-align: center; padding: 2rem;">
                    <p>No products available matching your criteria. Please try different filters.</p>
                </div>
            `;
            
            // Hide pagination if no products
            document.querySelector('.pagination').style.display = 'none';
            return;
        }
        
        // Convert to array for sorting and pagination
        let products = [];
        productsSnapshot.forEach((doc) => {
            products.push({
                id: doc.id,
                ...doc.data()
            });
        });
        
        // Apply sorting
        console.log(`🔄 Sorting products by: ${sortBy}`);
        switch(sortBy) {
            case 'price-low':
                products.sort((a, b) => {
                    // Parse prices by removing non-numeric characters for comparison only
                    const priceA = parseFloat(a.price.replace(/[^0-9.-]+/g, ""));
                    const priceB = parseFloat(b.price.replace(/[^0-9.-]+/g, ""));
                    return priceA - priceB;
                });
                break;
            case 'price-high':
                products.sort((a, b) => {
                    // Parse prices by removing non-numeric characters for comparison only
                    const priceA = parseFloat(a.price.replace(/[^0-9.-]+/g, ""));
                    const priceB = parseFloat(b.price.replace(/[^0-9.-]+/g, ""));
                    return priceB - priceA;
                });
                break;
            case 'newest':
                products.sort((a, b) => {
                    const dateA = a.createdAt ? a.createdAt.toDate() : new Date(0);
                    const dateB = b.createdAt ? b.createdAt.toDate() : new Date(0);
                    return dateB - dateA;
                });
                break;
            case 'best-selling':
                products.sort((a, b) => (b.salesCount || 0) - (a.salesCount || 0));
                break;
            // For 'featured', use the default order or a featured flag
            case 'featured':
            default:
                products.sort((a, b) => (b.featured || 0) - (a.featured || 0));
        }
        
        // Show pagination if we have enough products
        const pagination = document.querySelector('.pagination');
        const productsPerPage = 8; // Adjust based on your design
        const totalPages = Math.ceil(products.length / productsPerPage);
        
        if (pagination) {
            if (totalPages > 1) {
                pagination.style.display = 'flex';
                setupFemalePagePagination(totalPages, page);
            } else {
                pagination.style.display = 'none';
            }
        }
        
        // Apply pagination
        const startIndex = (page - 1) * productsPerPage;
        const endIndex = startIndex + productsPerPage;
        const paginatedProducts = products.slice(startIndex, endIndex);
        
        // Clear container
        productsContainer.innerHTML = '';
        
        // Create product cards for each product - using the same format as index.html
        paginatedProducts.forEach((product) => {
            // Create the product card HTML directly (like in loadProducts function)
            const productCard = `
                <div class="product-card" data-id="${product.id}" data-category="female">
                    <div class="product-images">
                        <div class="image-slider">
                            <img src="${product.photolink1}" alt="${product.name} Front">
                            <img src="${product.photolink2}" alt="${product.name} Side">
                            <img src="${product.photolink3}" alt="${product.name} Back">
                        </div>
                        <button class="slide-btn prev-btn">
                            <i class="fas fa-chevron-left"></i>
                        </button>
                        <button class="slide-btn next-btn">
                            <i class="fas fa-chevron-right"></i>
                        </button>
                    </div>
                    <div class="product-info">
                        <h4>${product.name}</h4>
                        <p class="price">₹${product.price}/-</p>
                        <p class="description">${product.description}</p>
                        <button class="buy-now">Add to Cart</button>
                    </div>
                </div>
            `;

            // Add to container
            productsContainer.innerHTML += productCard;
        });
        
        // If no products after filtering
        if (paginatedProducts.length === 0) {
            productsContainer.innerHTML = `
                <div style="text-align: center; padding: 2rem;">
                    <p>No products available matching your criteria. Please try different filters.</p>
                </div>
            `;
            
            // Hide pagination
            if (pagination) pagination.style.display = 'none';
        }
        
        console.log("✅ Female products loaded successfully! Setting up UI interactions...");
        
        // Make product cards clickable to go to product details page
        document.querySelectorAll('.product-card').forEach(card => {
            card.addEventListener('click', function(e) {
                // Don't navigate if clicking on buttons or image slider controls
                if (!e.target.closest('.buy-now') && 
                    !e.target.closest('.slide-btn') && 
                    !e.target.closest('.wishlist-btn')) {
                    const productId = this.getAttribute('data-id');
                    const category = this.getAttribute('data-category');
                    window.location.href = `product.html?id=${productId}&category=${category}`;
                }
            });
            
            // Add cursor pointer to indicate clickable
            card.style.cursor = 'pointer';
        });
        
        // Setup product interactions - same as index.html
        setupImageSliders();
        setupAddToCart();
        setupCarouselNavigation();
        
        // Scroll to top of products section
        document.querySelector('.products-section').scrollIntoView({ behavior: 'smooth', block: 'start' });
        
        console.log("🎉 Female products page fully initialized!");
    } catch (error) {
        console.error("❌ Error loading female products:", error);
        productsContainer.innerHTML = `
            <div style="text-align: center; padding: 2rem; color: #e74c3c;">
                <p>Error loading products. Please try refreshing the page.</p>
            </div>
        `;
    }
}

// Function to setup pagination for female products page
function setupFemalePagePagination(totalPages, currentPage) {
    const pagination = document.querySelector('.pagination');
    if (!pagination) return;
    
    // Clear existing pagination buttons
    pagination.innerHTML = '';
    
    // Determine pagination range
    let startPage = Math.max(1, currentPage - 1);
    let endPage = Math.min(totalPages, startPage + 2);
    
    // Adjust if we're at the end
    if (endPage - startPage < 2) {
        startPage = Math.max(1, endPage - 2);
    }
    
    // Previous button
    if (currentPage > 1) {
        const prevBtn = document.createElement('button');
        prevBtn.className = 'page-btn';
        prevBtn.innerHTML = '<i class="fas fa-chevron-left"></i>';
        prevBtn.addEventListener('click', () => loadFemaleProducts(currentPage - 1));
        pagination.appendChild(prevBtn);
    }
    
    // Page buttons
    for (let i = startPage; i <= endPage; i++) {
        const pageBtn = document.createElement('button');
        pageBtn.className = i === currentPage ? 'page-btn active' : 'page-btn';
        pageBtn.textContent = i;
        pageBtn.addEventListener('click', () => {
            if (i !== currentPage) {
                loadFemaleProducts(i);
            }
        });
        pagination.appendChild(pageBtn);
    }
    
    // Ellipsis
    if (endPage < totalPages) {
        const ellipsis = document.createElement('span');
        ellipsis.className = 'page-ellipsis';
        ellipsis.textContent = '...';
        pagination.appendChild(ellipsis);
        
        // Last page
        const lastPageBtn = document.createElement('button');
        lastPageBtn.className = 'page-btn';
        lastPageBtn.textContent = totalPages;
        lastPageBtn.addEventListener('click', () => loadFemaleProducts(totalPages));
        pagination.appendChild(lastPageBtn);
    }
    
    // Next button
    if (currentPage < totalPages) {
        const nextBtn = document.createElement('button');
        nextBtn.className = 'page-btn';
        nextBtn.innerHTML = '<i class="fas fa-chevron-right"></i>';
        nextBtn.addEventListener('click', () => loadFemaleProducts(currentPage + 1));
        pagination.appendChild(nextBtn);
    }
}

// Function to load unisex products dynamically from Firestore
async function loadUnisexProducts(page = 1) {
    console.log(`🔄 Starting to load unisex products (page ${page})...`);
    const productsContainer = document.getElementById('products-container');
    
    if (!productsContainer) {
        console.error("❌ Products container (#products-container) not found in the DOM!");
        return;
    }
    
    console.log("✅ Products container found, clearing existing content");
    productsContainer.innerHTML = `
        <div class="loading-indicator">
            <i class="fas fa-spinner fa-spin"></i>
            <p>Loading products...</p>
        </div>
    `; 
    
    // Get filter values
    const sortBy = document.getElementById('sort-select').value;
    const brandFilter = document.getElementById('brand-select').value;
    const typeFilter = document.getElementById('type-select').value;
    
    try {
        console.log("📡 Fetching products from Firestore 'unisex' collection...");
        let productsQuery = db.collection("unisex");
        
        // Apply filters
        if (brandFilter !== 'all') {
            console.log(`🔍 Filtering by brand: ${brandFilter}`);
            productsQuery = productsQuery.where('brand', '==', brandFilter);
        }
        
        if (typeFilter !== 'all') {
            console.log(`🔍 Filtering by type: ${typeFilter}`);
            productsQuery = productsQuery.where('type', '==', typeFilter);
        }
        
        // Get the products
        const productsSnapshot = await productsQuery.get();
        
        console.log(`📦 Found ${productsSnapshot.size} products in the collection`);
        
        if (productsSnapshot.empty) {
            console.warn("⚠️ No products found in the 'unisex' collection");
            productsContainer.innerHTML = `
                <div style="text-align: center; padding: 2rem;">
                    <p>No products available matching your criteria. Please try different filters.</p>
                </div>
            `;
            
            // Hide pagination if no products
            document.querySelector('.pagination').style.display = 'none';
            return;
        }
        
        // Convert to array for sorting and pagination
        let products = [];
        productsSnapshot.forEach((doc) => {
            products.push({
                id: doc.id,
                ...doc.data()
            });
        });
        
        // Apply sorting
        console.log(`🔄 Sorting products by: ${sortBy}`);
        switch(sortBy) {
            case 'price-low':
                products.sort((a, b) => {
                    // Parse prices by removing non-numeric characters for comparison only
                    const priceA = parseFloat(a.price.replace(/[^0-9.-]+/g, ""));
                    const priceB = parseFloat(b.price.replace(/[^0-9.-]+/g, ""));
                    return priceA - priceB;
                });
                break;
            case 'price-high':
                products.sort((a, b) => {
                    // Parse prices by removing non-numeric characters for comparison only
                    const priceA = parseFloat(a.price.replace(/[^0-9.-]+/g, ""));
                    const priceB = parseFloat(b.price.replace(/[^0-9.-]+/g, ""));
                    return priceB - priceA;
                });
                break;
            case 'newest':
                products.sort((a, b) => {
                    const dateA = a.createdAt ? a.createdAt.toDate() : new Date(0);
                    const dateB = b.createdAt ? b.createdAt.toDate() : new Date(0);
                    return dateB - dateA;
                });
                break;
            case 'best-selling':
                products.sort((a, b) => (b.salesCount || 0) - (a.salesCount || 0));
                break;
            // For 'featured', use the default order or a featured flag
            case 'featured':
            default:
                products.sort((a, b) => (b.featured || 0) - (a.featured || 0));
        }
        
        // Show pagination if we have enough products
        const pagination = document.querySelector('.pagination');
        const productsPerPage = 8; // Adjust based on your design
        const totalPages = Math.ceil(products.length / productsPerPage);
        
        if (pagination) {
            if (totalPages > 1) {
                pagination.style.display = 'flex';
                setupUnisexPagePagination(totalPages, page);
            } else {
                pagination.style.display = 'none';
            }
        }
        
        // Apply pagination
        const startIndex = (page - 1) * productsPerPage;
        const endIndex = startIndex + productsPerPage;
        const paginatedProducts = products.slice(startIndex, endIndex);
        
        // Clear container
        productsContainer.innerHTML = '';
        
        // Create product cards for each product
        paginatedProducts.forEach((product) => {
            // Create the product card HTML directly
            const productCard = `
                <div class="product-card" data-id="${product.id}" data-category="unisex">
                    <div class="product-images">
                        <div class="image-slider">
                            <img src="${product.photolink1}" alt="${product.name} Front">
                            <img src="${product.photolink2}" alt="${product.name} Side">
                            <img src="${product.photolink3}" alt="${product.name} Back">
                        </div>
                        <button class="slide-btn prev-btn">
                            <i class="fas fa-chevron-left"></i>
                        </button>
                        <button class="slide-btn next-btn">
                            <i class="fas fa-chevron-right"></i>
                        </button>
                    </div>
                    <div class="product-info">
                        <h4>${product.name}</h4>
                        <p class="price">₹${product.price}/-</p>
                        <p class="description">${product.description}</p>
                        <button class="buy-now">Add to Cart</button>
                    </div>
                </div>
            `;

            // Add to container
            productsContainer.innerHTML += productCard;
        });
        
        // If no products after filtering
        if (paginatedProducts.length === 0) {
            productsContainer.innerHTML = `
                <div style="text-align: center; padding: 2rem;">
                    <p>No products available matching your criteria. Please try different filters.</p>
                </div>
            `;
            
            // Hide pagination
            if (pagination) pagination.style.display = 'none';
        }
        
        console.log("✅ Unisex products loaded successfully! Setting up UI interactions...");
        
        // Make product cards clickable to go to product details page
        document.querySelectorAll('.product-card').forEach(card => {
            card.addEventListener('click', function(e) {
                // Don't navigate if clicking on buttons or image slider controls
                if (!e.target.closest('.buy-now') && 
                    !e.target.closest('.slide-btn') && 
                    !e.target.closest('.wishlist-btn')) {
                    const productId = this.getAttribute('data-id');
                    const category = this.getAttribute('data-category');
                    window.location.href = `product.html?id=${productId}&category=${category}`;
                }
            });
            
            // Add cursor pointer to indicate clickable
            card.style.cursor = 'pointer';
        });
        
        // Setup product interactions
        setupImageSliders();
        setupAddToCart();
        setupCarouselNavigation();
        
        // Scroll to top of products section
        document.querySelector('.products-section').scrollIntoView({ behavior: 'smooth', block: 'start' });
        
        console.log("🎉 Unisex products page fully initialized!");
    } catch (error) {
        console.error("❌ Error loading unisex products:", error);
        productsContainer.innerHTML = `
            <div style="text-align: center; padding: 2rem; color: #e74c3c;">
                <p>Error loading products. Please try refreshing the page.</p>
            </div>
        `;
    }
}

// Function to setup pagination for unisex products page
function setupUnisexPagePagination(totalPages, currentPage) {
    const pagination = document.querySelector('.pagination');
    if (!pagination) return;
    
    // Clear existing pagination buttons
    pagination.innerHTML = '';
    
    // Determine pagination range
    let startPage = Math.max(1, currentPage - 1);
    let endPage = Math.min(totalPages, startPage + 2);
    
    // Adjust if we're at the end
    if (endPage - startPage < 2) {
        startPage = Math.max(1, endPage - 2);
    }
    
    // Previous button
    if (currentPage > 1) {
        const prevBtn = document.createElement('button');
        prevBtn.className = 'page-btn';
        prevBtn.innerHTML = '<i class="fas fa-chevron-left"></i>';
        prevBtn.addEventListener('click', () => loadUnisexProducts(currentPage - 1));
        pagination.appendChild(prevBtn);
    }
    
    // Page buttons
    for (let i = startPage; i <= endPage; i++) {
        const pageBtn = document.createElement('button');
        pageBtn.className = i === currentPage ? 'page-btn active' : 'page-btn';
        pageBtn.textContent = i;
        pageBtn.addEventListener('click', () => {
            if (i !== currentPage) {
                loadUnisexProducts(i);
            }
        });
        pagination.appendChild(pageBtn);
    }
    
    // Ellipsis
    if (endPage < totalPages) {
        const ellipsis = document.createElement('span');
        ellipsis.className = 'page-ellipsis';
        ellipsis.textContent = '...';
        pagination.appendChild(ellipsis);
        
        // Last page
        const lastPageBtn = document.createElement('button');
        lastPageBtn.className = 'page-btn';
        lastPageBtn.textContent = totalPages;
        lastPageBtn.addEventListener('click', () => loadUnisexProducts(totalPages));
        pagination.appendChild(lastPageBtn);
    }
    
    // Next button
    if (currentPage < totalPages) {
        const nextBtn = document.createElement('button');
        nextBtn.className = 'page-btn';
        nextBtn.innerHTML = '<i class="fas fa-chevron-right"></i>';
        nextBtn.addEventListener('click', () => loadUnisexProducts(currentPage + 1));
        pagination.appendChild(nextBtn);
    }
}

// Load products when the page loads
document.addEventListener("DOMContentLoaded", () => {
    console.log("🚀 DOM fully loaded!");
    
    // Determine which page we're on by checking for specific elements
    const isHomePage = document.querySelector('.product-carousel') !== null;
    const isLoginPage = document.getElementById('login-form') !== null;
    const isMalePage = document.getElementById('products-container') !== null && 
                       document.querySelector('.page-banner h1')?.textContent.includes("Men's");
    const isFemalePage = document.getElementById('products-container') !== null && 
                        document.querySelector('.page-banner h1')?.textContent.includes("Women's");
    const hasBrandsSection = document.querySelector('.brands-slider') !== null;
    const hasHeroVideos = document.querySelector('.video-panel') !== null;

    // Load products only if we're on a page with product carousel
    if (isHomePage) {
        console.log("📋 Product carousel found in DOM, initializing product loading...");
        loadProducts();
    } else {
        console.log("ℹ️ No product carousel found on this page, skipping product loading");
    }
    
    // Load male products if we're on the male products page
    if (isMalePage) {
        console.log("👔 Male products page detected, initializing male products loading...");
        setupViewModeToggle();
        setupFilters();
        loadMaleProducts();
    }
    
    // Load female products if we're on the female products page
    if (isFemalePage) {
        console.log("👩 Female products page detected, initializing female products loading...");
        setupViewModeToggle();
        setupFilters();
        loadFemaleProducts();
    }
    
    // Setup hero videos if they exist
    if (hasHeroVideos) {
        console.log("🎬 Hero videos found, initializing video backgrounds...");
        setupHeroVideos();
    }
    
    // Load brands if we're on a page with the brands section
    if (hasBrandsSection) {
        console.log("🏷️ Brands section found in DOM, initializing brands loading...");
        loadBrands();
    }
    
    // Initialize login page if we're on the login page
    if (isLoginPage) {
        console.log("🔑 Login form found, initializing login page...");
        initializeLoginPage();
    }
    
    // Initialize card slideshow if present on the page
    initializeCardSlideshow();
    
    // Set up mobile navigation toggle
    const mobileNavToggle = document.querySelectorAll('.mobile-nav-toggle');
    const navMenu = document.querySelector('nav ul');

    if (mobileNavToggle.length > 0 && navMenu) {
        console.log("📱 Setting up mobile navigation...");
        mobileNavToggle.forEach(toggle => {
            toggle.addEventListener('click', () => {
                navMenu.classList.toggle('active');
            });
        });
    }
    
    // Set up newsletter form validation
    const newsletterForm = document.querySelector('.newsletter-form');
    if (newsletterForm) {
        console.log("📧 Setting up newsletter form...");
        const emailInput = document.querySelector('.newsletter-input');
        
        newsletterForm.addEventListener('submit', (e) => {
            e.preventDefault();
            
            if (emailInput.value.trim() === '' || !emailInput.value.includes('@')) {
                emailInput.style.border = '1px solid red';
                return;
            }
            
            // Success message
            newsletterForm.innerHTML = '<p style="color: #d4af37;">Thank you for subscribing!</p>';
        });
    }
    
    // Update copyright year
    const copyrightEl = document.querySelector('.copyright p');
    if (copyrightEl) {
        console.log("©️ Updating copyright year...");
        copyrightEl.textContent = `© ${new Date().getFullYear()} WristCandy. All rights reserved.`;
    }
    
    console.log("✅ Page initialization complete!");
});

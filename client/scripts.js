// Check if Firebase is loaded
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
}

// Get Firebase services
const db = firebase.firestore();
const auth = firebase.auth();
console.log("✅ Firebase initialized");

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

// Wait for DOM to be fully loaded
document.addEventListener("DOMContentLoaded", () => {
    // Determine which page we're on by checking for specific elements
    const isHomePage = document.querySelector('.product-carousel') !== null;
    const isLoginPage = document.getElementById('login-form') !== null;

    // Run appropriate initialization based on the current page
    if (isHomePage) {
        initializeHomePage();
    }
    
    if (isLoginPage) {
        initializeLoginPage();
    }
    
    // Initialize card slideshow if present on the page
    initializeCardSlideshow();
});

// Define the initializeCardSlideshow function properly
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

// HOME PAGE FUNCTIONS
function initializeHomePage() {
    console.log("🏠 Initializing home page...");
    loadProducts();
    
    // Mobile Navigation Toggle
    const mobileNavToggle = document.querySelectorAll('.mobile-nav-toggle');
    const navMenu = document.querySelector('nav ul');
    
    if (mobileNavToggle.length > 0 && navMenu) {
        mobileNavToggle.forEach(toggle => {
            toggle.addEventListener('click', () => {
                navMenu.classList.toggle('active');
            });
        });
    }

    // Newsletter form validation
    const newsletterForm = document.querySelector('.newsletter-form');
    if (newsletterForm) {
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
    const copyrightElement = document.querySelector('.copyright p');
    if (copyrightElement) {
        copyrightElement.textContent = `© ${new Date().getFullYear()} WristCandy. All rights reserved.`;
    }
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
                <div class="product-card">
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
                        <p class="price">${product.price}</p>
                        <p class="description">${product.description}</p>
                        <button class="buy-now">Add to Cart</button>
                    </div>
                </div>
            `;

            productContainer.innerHTML += productCard;
        });

        console.log("✅ Products loaded successfully! Setting up UI interactions...");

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

      // Mobile Navigation Toggle
      const mobileNavToggle = document.querySelectorAll('.mobile-nav-toggle');
      const navMenu = document.querySelector('nav ul');
      
      mobileNavToggle.forEach(toggle => {
          toggle.addEventListener('click', () => {
              navMenu.classList.toggle('active');
          });
      });
  
      // Newsletter form validation
      const newsletterForm = document.querySelector('.newsletter-form');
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
      
      // Update copyright year
      document.querySelector('.copyright p').textContent = `© ${new Date().getFullYear()} WristCandy. All rights reserved.`;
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
    const cartCount = document.querySelector('.cart-count');
    
    if (buyButtons.length > 0 && cartCount) {
        let cartItems = parseInt(cartCount.textContent) || 0;
        
        buyButtons.forEach(button => {
            button.addEventListener('click', () => {
                cartItems++;
                cartCount.textContent = cartItems;
                
                // Animation for added to cart
                button.textContent = "Added to Cart!";
                button.style.backgroundColor = "#d4af37";
                
                setTimeout(() => {
                    button.textContent = "Add to Cart";
                    button.style.backgroundColor = "#1a1a1a";
                }, 1500);
            });
        });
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

    // Facebook Authentication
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

    // Forgot Password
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

    // Resend Verification Email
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

    // Utility Functions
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
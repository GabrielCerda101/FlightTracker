// Authentication Management
const Auth = {
    currentUser: null,
    
    // Initialize authentication state
    async init() {
        await this.checkAuthStatus();
        this.setupEventListeners();
    },
    
    // Check if user is logged in
    async checkAuthStatus() {
        try {
            const response = await fetch('/api/current-user');
            const data = await response.json();
            
            if (data.authenticated) {
                this.currentUser = {
                    id: data.user_id,
                    username: data.username
                };
                this.updateUI(true);
            } else {
                this.currentUser = null;
                this.updateUI(false);
            }
        } catch (error) {
            console.error('Error checking auth status:', error);
            this.currentUser = null;
            this.updateUI(false);
        }
    },
    
    // Update UI based on authentication state
    updateUI(isAuthenticated) {
        const userInfo = document.getElementById('user-info');
        const loginBtn = document.getElementById('login-btn');
        
        if (isAuthenticated && this.currentUser) {
            userInfo.textContent = `Welcome, ${this.currentUser.username}`;
            userInfo.style.display = 'block';
            loginBtn.textContent = 'Logout';
        } else {
            userInfo.textContent = '';
            userInfo.style.display = 'none';
            loginBtn.textContent = 'Login';
        }
    },
    
    // Setup event listeners
    setupEventListeners() {
        const loginBtn = document.getElementById('login-btn');
        const authModal = document.getElementById('auth-modal');
        const closeModal = document.getElementById('close-modal');
        const loginForm = document.getElementById('login-form');
        const registerForm = document.getElementById('register-form');
        const showRegisterLink = document.getElementById('show-register');
        const showLoginLink = document.getElementById('show-login');
        const loginTab = document.getElementById('login-tab');
        const registerTab = document.getElementById('register-tab');
        
        // Toggle between login/logout
        loginBtn.addEventListener('click', async () => {
            if (this.currentUser) {
                await this.logout();
            } else {
                authModal.style.display = 'flex';
            }
        });
        
        // Close modal
        closeModal.addEventListener('click', () => {
            authModal.style.display = 'none';
        });
        
        // Close modal when clicking outside
        authModal.addEventListener('click', (e) => {
            if (e.target === authModal) {
                authModal.style.display = 'none';
            }
        });
        
        // Switch to register tab
        showRegisterLink.addEventListener('click', (e) => {
            e.preventDefault();
            loginTab.classList.remove('active');
            registerTab.classList.add('active');
        });
        
        // Switch to login tab
        showLoginLink.addEventListener('click', (e) => {
            e.preventDefault();
            registerTab.classList.remove('active');
            loginTab.classList.add('active');
        });
        
        // Handle login form submission
        loginForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const username = document.getElementById('login-username').value;
            const password = document.getElementById('login-password').value;
            await this.login(username, password);
        });
        
        // Handle register form submission
        registerForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const username = document.getElementById('register-username').value;
            const password = document.getElementById('register-password').value;
            const confirmPassword = document.getElementById('register-confirm-password').value;
            
            if (password !== confirmPassword) {
                this.showError('register', 'Passwords do not match');
                return;
            }
            
            await this.register(username, password);
        });
    },
    
    // Login function
    async login(username, password) {
        try {
            const response = await fetch('/api/login', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({ username, password })
            });
            
            const data = await response.json();
            
            if (response.ok) {
                this.showSuccess('login', 'Login successful!');
                setTimeout(() => {
                    document.getElementById('auth-modal').style.display = 'none';
                    this.checkAuthStatus();
                }, 1000);
            } else {
                this.showError('login', data.error || 'Login failed');
            }
        } catch (error) {
            console.error('Login error:', error);
            this.showError('login', 'Network error occurred');
        }
    },
    
    // Register function
    async register(username, password) {
        try {
            const response = await fetch('/api/register', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({ username, password })
            });
            
            const data = await response.json();
            
            if (response.ok) {
                this.showSuccess('register', 'Registration successful!');
                setTimeout(() => {
                    document.getElementById('auth-modal').style.display = 'none';
                    this.checkAuthStatus();
                }, 1000);
            } else {
                this.showError('register', data.error || 'Registration failed');
            }
        } catch (error) {
            console.error('Registration error:', error);
            this.showError('register', 'Network error occurred');
        }
    },
    
    // Logout function
    async logout() {
        try {
            const response = await fetch('/api/logout', {
                method: 'POST'
            });
            
            if (response.ok) {
                this.currentUser = null;
                this.updateUI(false);
            }
        } catch (error) {
            console.error('Logout error:', error);
        }
    },
    
    // Show error message
    showError(formType, message) {
        const errorElement = document.getElementById(`${formType}-error`);
        const successElement = document.getElementById(`${formType}-success`);
        
        errorElement.textContent = message;
        errorElement.style.display = 'block';
        successElement.style.display = 'none';
    },
    
    // Show success message
    showSuccess(formType, message) {
        const errorElement = document.getElementById(`${formType}-error`);
        const successElement = document.getElementById(`${formType}-success`);
        
        successElement.textContent = message;
        successElement.style.display = 'block';
        errorElement.style.display = 'none';
    }
};

// Initialize authentication when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
    Auth.init();
});

import api from './api';

const TOKEN_KEY = 'resqroute_token';
const USER_KEY = 'resqroute_user';

/**
 * Authentication service — handles register, login, logout, and token management.
 */
const authService = {
  /**
   * Register a new user.
   * @param {{ name, email, password, confirmPassword, phone, role, vehicleNumber }} data
   * @returns {Promise<{ token, id, name, email, role, vehicleNumber }>}
   */
  async register(data) {
    const response = await api.post('/auth/register', data);
    const authData = response.data;
    this._storeAuth(authData);
    return authData;
  },

  /**
   * Login with email and password.
   * @param {{ email, password }} credentials
   * @returns {Promise<{ token, id, name, email, role, vehicleNumber }>}
   */
  async login(credentials) {
    const response = await api.post('/auth/login', credentials);
    const authData = response.data;
    this._storeAuth(authData);
    return authData;
  },

  /**
   * Logout — clear stored auth data.
   */
  logout() {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
  },

  /**
   * Get the stored JWT token.
   * @returns {string|null}
   */
  getToken() {
    return localStorage.getItem(TOKEN_KEY);
  },

  /**
   * Get the stored user object.
   * @returns {{ id, name, email, role, vehicleNumber }|null}
   */
  getUser() {
    const userStr = localStorage.getItem(USER_KEY);
    if (!userStr) return null;
    try {
      return JSON.parse(userStr);
    } catch {
      return null;
    }
  },

  /**
   * Check if a user is currently authenticated.
   * @returns {boolean}
   */
  isAuthenticated() {
    return !!this.getToken();
  },

  /**
   * Check if the current user has a specific role.
   * @param {'AMBULANCE'|'VEHICLE'} role
   * @returns {boolean}
   */
  hasRole(role) {
    const user = this.getUser();
    return user?.role === role;
  },

  /**
   * Store authentication data in localStorage.
   * @private
   */
  _storeAuth(authData) {
    localStorage.setItem(TOKEN_KEY, authData.token);
    localStorage.setItem(
      USER_KEY,
      JSON.stringify({
        id: authData.id,
        name: authData.name,
        email: authData.email,
        role: authData.role,
        vehicleNumber: authData.vehicleNumber,
      })
    );
  },
};

export default authService;

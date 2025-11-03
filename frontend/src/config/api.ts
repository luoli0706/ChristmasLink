import axios from 'axios';

// 根据环境确定API基础URL
const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || (import.meta.env.DEV ? '' : 'http://117.72.61.26:7776');

const apiClient = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

apiClient.interceptors.request.use((config) => {
  // 优先使用 admin_token，如果没有则使用 token
  const token = localStorage.getItem('admin_token') || localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// 响应拦截器：处理401错误
apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      // Token过期或无效，清除本地存储
      localStorage.removeItem('admin_token');
      localStorage.removeItem('admin_username');
      localStorage.removeItem('token');
      console.log('⚠️ Token已过期或无效，请重新登录');
    }
    return Promise.reject(error);
  }
);

export const api = {
  // Auth
  adminLogin: (data: any) => apiClient.post('/api/admin/login', data),

  // Pools
  createPool: (data: any) => apiClient.post('/api/admin/pools', data),
  getPools: () => apiClient.get('/api/admin/pools'),
  getPoolById: (id: string) => apiClient.get(`/api/admin/pools/${id}`),
  deletePool: (id: number) => apiClient.delete(`/api/admin/pools/${id}`),
  joinPool: (data: any) => apiClient.post('/api/pools/join', data),

  // Match
  startMatch: (data: any) => apiClient.post('/api/admin/match', data),

  // History
  getHistory: (data: any) => apiClient.post('/api/history', data),
  getUserMatchDetails: (recordId: number, data: any) => apiClient.post(`/api/history/${recordId}/details`, data),
  getAdminHistory: () => apiClient.get('/api/admin/history'),
  getHistoryById: (id: number) => apiClient.get(`/api/admin/history/${id}`),
  deleteHistoryRecord: (id: number) => apiClient.delete(`/api/admin/history/${id}`),

  // Users
  searchUser: (data: any) => apiClient.post('/api/admin/users/search', data),
  deletePoolUser: (poolId: number, userId: number) => apiClient.delete(`/api/admin/pools/${poolId}/users/${userId}`),
};


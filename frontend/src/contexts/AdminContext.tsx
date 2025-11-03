import React, { createContext, useContext, useState, useEffect } from 'react';
import type { ReactNode } from 'react';

interface AdminContextType {
  isAdmin: boolean;
  adminToken: string | null;
  adminUsername: string | null;
  login: (username: string, password: string) => Promise<boolean>;
  logout: () => void;
  checkAuth: () => Promise<boolean>;
}

const AdminContext = createContext<AdminContextType | undefined>(undefined);

export const useAdmin = () => {
  const context = useContext(AdminContext);
  if (context === undefined) {
    throw new Error('useAdmin must be used within an AdminProvider');
  }
  return context;
};

interface AdminProviderProps {
  children: ReactNode;
}

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:7776';

export const AdminProvider: React.FC<AdminProviderProps> = ({ children }) => {
  const [isAdmin, setIsAdmin] = useState<boolean>(false);
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [adminUsername, setAdminUsername] = useState<string | null>(null);
  const [isInitialized, setIsInitialized] = useState<boolean>(false);

  /**
   * 验证token是否有效
   */
  const checkAuth = async (): Promise<boolean> => {
    const savedToken = localStorage.getItem('admin_token');
    const savedUsername = localStorage.getItem('admin_username');
    
    if (!savedToken) {
      return false;
    }

    try {
      // 尝试使用token访问受保护的API来验证token有效性
      const response = await fetch(`${API_BASE_URL}/api/admin/history`, {
        headers: {
          'Authorization': `Bearer ${savedToken}`,
        },
      });

      if (response.ok) {
        setIsAdmin(true);
        setAdminToken(savedToken);
        setAdminUsername(savedUsername);
        return true;
      } else {
        // Token无效，清除本地存储
        logout();
        return false;
      }
    } catch (error) {
      console.error('Token验证失败:', error);
      logout();
      return false;
    }
  };

  /**
   * 管理员登录
   */
  const login = async (username: string, password: string): Promise<boolean> => {
    try {
      const response = await fetch(`${API_BASE_URL}/api/admin/login`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ username, password }),
      });

      const data = await response.json();
      
      if (data.success && data.data?.token) {
        const token = data.data.token;
        setIsAdmin(true);
        setAdminToken(token);
        setAdminUsername(username);
        localStorage.setItem('admin_token', token);
        localStorage.setItem('admin_username', username);
        console.log('✅ 管理员登录成功:', username);
        return true;
      } else {
        console.error('❌ 管理员登录失败:', data.message);
        return false;
      }
    } catch (error) {
      console.error('❌ 管理员登录错误:', error);
      return false;
    }
  };

  /**
   * 管理员登出
   */
  const logout = () => {
    setIsAdmin(false);
    setAdminToken(null);
    setAdminUsername(null);
    localStorage.removeItem('admin_token');
    localStorage.removeItem('admin_username');
    console.log('🚪 管理员已登出');
  };

  // 初始化时检查是否已登录
  useEffect(() => {
    const initAuth = async () => {
      await checkAuth();
      setIsInitialized(true);
    };
    initAuth();
  }, []);

  const value: AdminContextType = {
    isAdmin,
    adminToken,
    adminUsername,
    login,
    logout,
    checkAuth,
  };

  // 等待初始化完成再渲染子组件，防止闪烁
  if (!isInitialized) {
    return (
      <div style={{ 
        display: 'flex', 
        justifyContent: 'center', 
        alignItems: 'center', 
        height: '100vh',
        fontSize: '1.2rem',
        color: '#666'
      }}>
        加载中...
      </div>
    );
  }

  return (
    <AdminContext.Provider value={value}>
      {children}
    </AdminContext.Provider>
  );
};

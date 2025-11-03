import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAdmin } from '../contexts/AdminContext';

interface ProtectedRouteProps {
  children: React.ReactNode;
  requireAdmin?: boolean;
}

/**
 * ProtectedRoute 组件用于保护需要特定权限的路由
 * @param children - 要保护的子组件
 * @param requireAdmin - 是否需要管理员权限，默认为 true
 */
const ProtectedRoute: React.FC<ProtectedRouteProps> = ({ 
  children, 
  requireAdmin = true 
}) => {
  const { isAdmin, adminToken } = useAdmin();
  const location = useLocation();

  // 如果需要管理员权限但用户未登录，重定向到管理员登录页
  if (requireAdmin && (!isAdmin || !adminToken)) {
    return <Navigate to="/admin/login" state={{ from: location }} replace />;
  }

  // 权限验证通过，渲染子组件
  return <>{children}</>;
};

export default ProtectedRoute;

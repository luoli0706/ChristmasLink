import React from 'react';
import { useTheme } from '../contexts/ThemeContext';
import { useAdmin } from '../contexts/AdminContext';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import '../styles/Header.css';

const Header: React.FC = () => {
  const { theme, toggleTheme } = useTheme();
  const { isAdmin, adminUsername, logout } = useAdmin();
  const location = useLocation();
  const navigate = useNavigate();
  const currentPath = location.pathname;

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  // 在Portal页面不显示Header
  if (currentPath === '/') {
    return null;
  }

  return (
    <header className="header">
      <div className="header-content">
        <Link to={isAdmin ? "/home" : "/"} className="logo">
          <span className="logo-icon">🎄</span>
          <span className="logo-text">圣诞链接</span>
        </Link>
        
        <nav className="nav-menu">
          <Link to="/home" className={`nav-item ${currentPath === '/home' ? 'active' : ''}`}>
            🏠 首页
          </Link>
          
          {/* 管理员专属菜单 */}
          {isAdmin && (
            <>
              <Link to="/match" className={`nav-item ${currentPath === '/match' ? 'active' : ''}`}>
                🎯 开始匹配
              </Link>
              <Link to="/pools" className={`nav-item ${currentPath === '/pools' ? 'active' : ''}`}>
                🎱 匹配池管理
              </Link>
              <Link to="/remove" className={`nav-item ${currentPath === '/remove' ? 'active' : ''}`}>
                🗑️ 移除用户
              </Link>
              <Link to="/admin/history" className={`nav-item ${currentPath === '/admin/history' ? 'active' : ''}`}>
                📊 管理历史
              </Link>
            </>
          )}
          
          <Link to="/history" className={`nav-item ${currentPath === '/history' ? 'active' : ''}`}>
            📜 历史
          </Link>
        </nav>

        <div className="header-actions">
          {isAdmin && (
            <div className="admin-info">
              <span className="admin-badge">👑 {adminUsername || '管理员'}</span>
              <button 
                className="logout-button"
                onClick={handleLogout}
                aria-label="退出登录"
              >
                退出
              </button>
            </div>
          )}
          
          <button
            className="theme-toggle"
            onClick={toggleTheme}
            aria-label="切换主题"
          >
            <span className="theme-icon">
              {theme === 'light' ? '🌙' : '☀️'}
            </span>
            <span className="theme-text">
              {theme === 'light' ? '深色' : '浅色'}
            </span>
          </button>
        </div>
      </div>
    </header>
  );
};export default Header;

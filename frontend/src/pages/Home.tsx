import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useAdmin } from '../contexts/AdminContext';
import '../styles/Home.css';

interface HomeProps {
  onNavigate?: (page: string) => void;
}

const Home: React.FC<HomeProps> = ({ onNavigate }) => {
  const navigate = useNavigate();
  const { isAdmin } = useAdmin();

  const handleNavigation = (path: string) => {
    if (onNavigate) {
      onNavigate(path);
    } else {
      navigate(path);
    }
  };

  return (
    <div className="home-container">
      <div className="hero-section">
        <h1 className="hero-title">🎄 圣诞链接</h1>
        <p className="hero-subtitle">你将在此链接他人并与他人链接</p>
        {isAdmin && (
          <div className="admin-welcome">
            <span className="admin-badge-hero">👑 管理员模式</span>
          </div>
        )}
      </div>

      <div className="action-cards">
        {/* 管理员专属功能 */}
        {isAdmin && (
          <>
            <div className="action-card admin-card" onClick={() => handleNavigation('/match')}>
              <div className="card-icon">🎯</div>
              <div className="admin-badge-card">管理员</div>
              <h3>开始匹配</h3>
              <p>选择匹配池并开始智能匹配</p>
            </div>

            <div className="action-card admin-card" onClick={() => handleNavigation('/admin/history')}>
              <div className="card-icon">📊</div>
              <div className="admin-badge-card">管理员</div>
              <h3>管理历史记录</h3>
              <p>查看所有匹配池的完整历史数据</p>
            </div>

            <div className="action-card admin-card" onClick={() => handleNavigation('/remove')}>
              <div className="card-icon">�️</div>
              <div className="admin-badge-card">管理员</div>
              <h3>移除用户</h3>
              <p>从匹配池中移除用户资料</p>
            </div>
          </>
        )}

        {/* 通用功能 */}
        <div className="action-card" onClick={() => handleNavigation('/register')}>
          <div className="card-icon">📝</div>
          <h3>加入/创建匹配池</h3>
          <p>加入现有匹配池或创建新的匹配池</p>
        </div>

        <div className="action-card" onClick={() => handleNavigation('/history')}>
          <div className="card-icon">📜</div>
          <h3>我的匹配记录</h3>
          <p>查看你的匹配历史记录</p>
        </div>

        {!isAdmin && (
          <div className="action-card" onClick={() => navigate('/admin/login')}>
            <div className="card-icon">👑</div>
            <h3>管理员登录</h3>
            <p>使用管理员账号登录以获取更多权限</p>
          </div>
        )}
      </div>
    </div>
  );
};

export default Home;

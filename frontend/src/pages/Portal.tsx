import React from 'react';
import { useNavigate } from 'react-router-dom';
import '../styles/Portal.css';

const Portal: React.FC = () => {
  const navigate = useNavigate();

  const handleAdminEntry = () => {
    navigate('/admin/login');
  };

  const handleUserEntry = () => {
    navigate('/home');
  };

  return (
    <div className="portal-container">
      <div className="portal-content">
        <div className="portal-header">
          <h1 className="portal-title">🎄 圣诞链接</h1>
          <p className="portal-subtitle">Christmas Link</p>
          <p className="portal-description">选择你的身份进入系统</p>
        </div>

        <div className="portal-cards">
          <div className="portal-card user-card" onClick={handleUserEntry}>
            <div className="card-icon">👤</div>
            <h2>普通用户</h2>
            <p>参与匹配、查看历史记录</p>
            <div className="card-features">
              <span>✓ 加入匹配池</span>
              <span>✓ 查看我的匹配</span>
              <span>✓ 历史记录查询</span>
            </div>
            <button className="portal-button user-button">
              进入 →
            </button>
          </div>

          <div className="portal-card admin-card" onClick={handleAdminEntry}>
            <div className="card-icon">👑</div>
            <h2>管理员</h2>
            <p>管理匹配池、开始匹配、查看所有数据</p>
            <div className="card-features">
              <span>✓ 创建匹配池</span>
              <span>✓ 开始匹配</span>
              <span>✓ 完整数据访问</span>
            </div>
            <button className="portal-button admin-button">
              管理员登录 →
            </button>
          </div>
        </div>

        <div className="portal-footer">
          <p>🎁 Christmas Link - 让礼物传递温暖</p>
        </div>
      </div>
    </div>
  );
};

export default Portal;

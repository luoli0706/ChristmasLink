import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useAdmin } from '../contexts/AdminContext';
import '../styles/Remove.css';

const RemoveUser: React.FC = () => {
    const navigate = useNavigate();
    const { isAdmin } = useAdmin();

    const handleGoToPoolsManagement = () => {
        navigate('/pools');
    };

    const handleGoToAdminLogin = () => {
        navigate('/admin/login');
    };

    return (
        <div className="remove-container">
            <div className="remove-notice">
                <div className="notice-icon">ℹ️</div>
                <h2>功能已升级</h2>
                <p className="notice-description">
                    移除用户功能已整合到<strong>匹配池管理</strong>页面中。
                </p>
                <div className="notice-features">
                    <div className="feature-item">
                        <span className="feature-icon">✅</span>
                        <span>查看所有匹配池</span>
                    </div>
                    <div className="feature-item">
                        <span className="feature-icon">✅</span>
                        <span>查看匹配池中的所有成员</span>
                    </div>
                    <div className="feature-item">
                        <span className="feature-icon">✅</span>
                        <span>从匹配池中移除指定成员</span>
                    </div>
                    <div className="feature-item">
                        <span className="feature-icon">✅</span>
                        <span>删除整个匹配池</span>
                    </div>
                </div>
                
                {isAdmin ? (
                    <div className="notice-actions">
                        <button 
                            className="primary-button"
                            onClick={handleGoToPoolsManagement}
                        >
                            前往匹配池管理
                        </button>
                    </div>
                ) : (
                    <div className="notice-actions">
                        <p className="auth-notice">⚠️ 此功能需要管理员权限</p>
                        <button 
                            className="primary-button"
                            onClick={handleGoToAdminLogin}
                        >
                            管理员登录
                        </button>
                    </div>
                )}
            </div>
        </div>
    );
};

export default RemoveUser;

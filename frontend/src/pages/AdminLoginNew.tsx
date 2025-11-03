import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAdmin } from '../contexts/AdminContext';
import '../styles/AdminLogin.css';

const AdminLogin: React.FC = () => {
    const [username, setUsername] = useState('');
    const [password, setPassword] = useState('');
    const [error, setError] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const navigate = useNavigate();
    const location = useLocation();
    const { login, isAdmin } = useAdmin();

    // 如果已经登录，重定向到之前的页面或首页
    useEffect(() => {
        if (isAdmin) {
            const from = (location.state as any)?.from?.pathname || '/home';
            navigate(from, { replace: true });
        }
    }, [isAdmin, navigate, location]);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError('');
        setIsLoading(true);

        try {
            const success = await login(username, password);
            
            if (success) {
                // 登录成功，重定向到之前的页面或首页
                const from = (location.state as any)?.from?.pathname || '/home';
                navigate(from, { replace: true });
            } else {
                setError('用户名或密码错误');
            }
        } catch (err) {
            console.error('登录错误:', err);
            setError('登录失败，请稍后重试');
        } finally {
            setIsLoading(false);
        }
    };

    const handleBackToPortal = () => {
        navigate('/');
    };

    return (
        <div className="admin-login-container">
            <div className="admin-login-content">
                <div className="login-header">
                    <div className="admin-icon">👑</div>
                    <h1>管理员登录</h1>
                    <p>请输入管理员凭证以继续</p>
                </div>

                <form onSubmit={handleSubmit} className="login-form">
                    <div className="form-group">
                        <label htmlFor="username">
                            <span className="label-icon">👤</span>
                            用户名
                        </label>
                        <input
                            id="username"
                            type="text"
                            value={username}
                            onChange={(e) => setUsername(e.target.value)}
                            placeholder="请输入管理员用户名"
                            required
                            disabled={isLoading}
                            autoComplete="username"
                        />
                    </div>

                    <div className="form-group">
                        <label htmlFor="password">
                            <span className="label-icon">🔒</span>
                            密码
                        </label>
                        <input
                            id="password"
                            type="password"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            placeholder="请输入管理员密码"
                            required
                            disabled={isLoading}
                            autoComplete="current-password"
                        />
                    </div>

                    {error && (
                        <div className="error-message">
                            <span className="error-icon">⚠️</span>
                            {error}
                        </div>
                    )}

                    <button 
                        type="submit" 
                        className="login-button"
                        disabled={isLoading}
                    >
                        {isLoading ? (
                            <>
                                <span className="spinner"></span>
                                登录中...
                            </>
                        ) : (
                            '登录'
                        )}
                    </button>
                </form>

                <div className="login-footer">
                    <button 
                        className="back-button"
                        onClick={handleBackToPortal}
                        disabled={isLoading}
                    >
                        ← 返回入口选择
                    </button>
                </div>
            </div>

            <div className="login-decoration">
                <div className="decoration-item">🎄</div>
                <div className="decoration-item">🎁</div>
                <div className="decoration-item">⭐</div>
                <div className="decoration-item">🔔</div>
                <div className="decoration-item">❄️</div>
            </div>
        </div>
    );
};

export default AdminLogin;

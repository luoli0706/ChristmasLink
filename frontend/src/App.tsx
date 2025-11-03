import { ThemeProvider } from './contexts/ThemeContext';
import { AdminProvider } from './contexts/AdminContext';
import { Routes, Route, Navigate } from 'react-router-dom';
import Header from './components/Header';
import ProtectedRoute from './components/ProtectedRoute';
import './styles/globals.css';
import Portal from './pages/Portal';
import Home from './pages/Home';
import Match from './pages/Match';
import History from './pages/History';
import Register from './pages/Register';
import AdminLoginNew from './pages/AdminLoginNew';
import AdminHistory from './pages/AdminHistory';
import AdminPools from './pages/AdminPools';
import Remove from './pages/Remove';

function App() {
  return (
    <ThemeProvider>
      <AdminProvider>
        <div className="app">
          <Header />
          <main>
            <Routes>
              {/* 入口选择页 - 根路径 */}
              <Route path="/" element={<Portal />} />
              
              {/* 普通用户路由 */}
              <Route path="/home" element={<Home />} />
              <Route path="/history" element={<History />} />
              <Route path="/register" element={<Register />} />
              
              {/* 管理员登录页 */}
              <Route path="/admin/login" element={<AdminLoginNew />} />
              
              {/* 需要管理员权限的路由 */}
              <Route 
                path="/match" 
                element={
                  <ProtectedRoute>
                    <Match />
                  </ProtectedRoute>
                } 
              />
              <Route 
                path="/pools" 
                element={
                  <ProtectedRoute>
                    <AdminPools />
                  </ProtectedRoute>
                } 
              />
              <Route 
                path="/admin/history" 
                element={
                  <ProtectedRoute>
                    <AdminHistory />
                  </ProtectedRoute>
                } 
              />
              <Route 
                path="/remove" 
                element={
                  <ProtectedRoute>
                    <Remove />
                  </ProtectedRoute>
                } 
              />
              
              {/* 兼容旧路由 - 重定向 */}
              <Route path="/admin" element={<Navigate to="/admin/login" replace />} />
              
              {/* 404 - 重定向到入口页 */}
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </main>
        </div>
      </AdminProvider>
    </ThemeProvider>
  );
}

export default App;

import React, { createContext, useContext } from 'react';
import { BrowserRouter, Routes, Route, useNavigate as useReactRouterNavigate, useLocation } from 'react-router-dom';
import AdminLoginNew from '../pages/AdminLoginNew';
import AdminHistory from '../pages/AdminHistory';
import AdminPools from '../pages/AdminPools';
import Home from '../pages/Home';
import History from '../pages/History';
import Match from '../pages/Match';
import RemoveUser from '../pages/Remove';

// 路由配置类型
export interface RouteConfig {
  path: string;
  component: React.ComponentType<any>;
  title?: string;
  props?: any;
}

// 路由上下文类型
interface RouterContextType {
  navigate: (path: string, state?: any) => void;
  goBack: () => void;
  state: any;
}

// 创建路由上下文
const RouterContext = createContext<RouterContextType>({
  navigate: () => {},
  goBack: () => {},
  state: null,
});

const AppRouter: React.FC = () => {
  const navigate = useReactRouterNavigate();
  const location = useLocation();

  const handleNavigate = (path: string, state?: any) => {
    navigate(path, { state });
  };

  const handleGoBack = () => {
    navigate(-1);
  };

  return (
    <RouterContext.Provider value={{ navigate: handleNavigate, goBack: handleGoBack, state: location.state }}>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/history" element={<History />} />
        <Route path="/match" element={<Match />} />
        <Route path="/pools" element={<AdminPools />} />
        <Route path="/remove" element={<RemoveUser />} />
        <Route path="/admin" element={<AdminLoginNew />} />
        <Route path="/admin/history" element={<AdminHistory />} />
      </Routes>
    </RouterContext.Provider>
  );
};

export const Router: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  return (
    <BrowserRouter>
      {children}
      <AppRouter />
    </BrowserRouter>
  );
};

export const useRouter = () => {
  return useContext(RouterContext);
};

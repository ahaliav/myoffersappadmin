import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { ThemeProvider } from 'styled-components';
import { theme } from './styles/theme';
import { GlobalStyles } from './styles/GlobalStyles';
import { AuthProvider } from './contexts/AuthContext';
import ProtectedRoute from './components/ProtectedRoute';
import Layout from './components/Layout';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import Logs from './pages/Logs';
import Users from './pages/Users';
import Prompts from './pages/Prompts';
import Subscriptions from './pages/Subscriptions';
import Plans from './pages/Plans';
import AiUsage from './pages/AiUsage';
import OffersEngagement from './pages/OffersEngagement';
import AiConsole from './pages/AiConsole';
import AiChat from './pages/AiChat';
import DataVariables from './pages/DataVariables';
import AdvisorAdmin from './pages/AdvisorAdmin';
import ChatTradeQuestions from './pages/ChatTradeQuestions';
import AiToolsRegistry from './pages/AiToolsRegistry';
import AiSettings from './pages/AiSettings';
import AiWritingPrompts from './pages/AiWritingPrompts';
import AgentSettings from './pages/AgentSettings';
import DataSettings from './pages/DataSettings';
import AiTraces from './pages/AiTraces';
import AiGuards from './pages/AiGuards';
import WhatsAppChannel from './pages/WhatsAppChannel';
import GoogleMaps from './pages/GoogleMaps';
import ExpertPrices from './pages/ExpertPrices';
import RolePermissions from './pages/RolePermissions';

function App() {
  return (
    <ThemeProvider theme={theme}>
      <GlobalStyles />
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/login" element={<Login />} />
            <Route
              path="/"
              element={
                <ProtectedRoute>
                  <Layout />
                </ProtectedRoute>
              }
            >
              <Route index element={<Dashboard />} />
              <Route path="logs" element={<Logs />} />
              <Route path="users" element={<Users />} />
              <Route path="prompts" element={<Prompts />} />
              <Route path="subscriptions" element={<Subscriptions />} />
              <Route path="plans" element={<Plans />} />
              <Route path="ai-usage" element={<AiUsage />} />
              <Route path="offers" element={<OffersEngagement />} />
              <Route path="ai-console" element={<AiConsole />} />
              <Route path="ai-console/chat" element={<AiChat />} />
              <Route path="data-variables" element={<DataVariables />} />
              <Route path="chat-trade-questions" element={<ChatTradeQuestions />} />
              <Route path="advisor" element={<AdvisorAdmin />} />
              <Route path="ai-tools-registry" element={<AiToolsRegistry />} />
              <Route path="ai-settings" element={<AiSettings />} />
              <Route path="ai-writing" element={<AiWritingPrompts />} />
              <Route path="agent-settings" element={<AgentSettings />} />
              <Route path="data-settings" element={<DataSettings />} />
              <Route path="ai-traces" element={<AiTraces />} />
              <Route path="ai-guards" element={<AiGuards />} />
              <Route path="whatsapp" element={<WhatsAppChannel />} />
              <Route path="google-maps" element={<GoogleMaps />} />
              <Route path="expert-prices" element={<ExpertPrices />} />
              <Route path="role-permissions" element={<RolePermissions />} />
            </Route>
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </ThemeProvider>
  );
}

export default App;

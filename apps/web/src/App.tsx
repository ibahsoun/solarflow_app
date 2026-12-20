import { Navigate, Route, Routes } from "react-router-dom";
import { RequireAuth } from "./components/RequireAuth";
import { AppLayout } from "./components/AppLayout";
import Login from "./pages/Login";
import Register from "./pages/Register";
import AcceptInvite from "./pages/AcceptInvite";
import Dashboard from "./pages/Dashboard";
import ClientsList from "./pages/clients/ClientsList";
import ClientIntake from "./pages/clients/ClientIntake";
import AiPlanComparison from "./pages/clients/AiPlanComparison";
import QuotationScreen from "./pages/clients/QuotationScreen";
import QuotationsList from "./pages/quotations/QuotationsList";
import AiPlansList from "./pages/ai-plans/AiPlansList";
import SiteSurveysList from "./pages/site-surveys/SiteSurveysList";
import ProjectBoard from "./pages/projects/ProjectBoard";
import InstallationView from "./pages/projects/InstallationView";
import MaintenancePage from "./pages/maintenance/MaintenancePage";
import InventoryPage from "./pages/inventory/InventoryPage";
import SettingsPage from "./pages/settings/SettingsPage";
import ComponentsShowcase from "./pages/dev/ComponentsShowcase";

/**
 * Public /login + protected app routes behind RequireAuth → AppLayout.
 * Feature screens (clients, quotations, …) render a placeholder for now; their
 * routes are already wired so the role-aware nav is fully navigable.
 */
export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route path="/invite/:token" element={<AcceptInvite />} />

      <Route element={<RequireAuth />}>
        <Route element={<AppLayout />}>
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/clients" element={<ClientsList />} />
          <Route path="/clients/new" element={<ClientIntake />} />
          <Route path="/clients/:id/edit" element={<ClientIntake />} />
          <Route path="/clients/:id/plans" element={<AiPlanComparison />} />
          <Route path="/quotations/:id" element={<QuotationScreen />} />
          <Route path="/site-surveys" element={<SiteSurveysList />} />
          <Route path="/ai-plans" element={<AiPlansList />} />
          <Route path="/quotations" element={<QuotationsList />} />
          <Route path="/projects" element={<ProjectBoard />} />
          <Route path="/projects/:projectId/install" element={<InstallationView />} />
          <Route path="/maintenance" element={<MaintenancePage />} />
          <Route path="/inventory" element={<InventoryPage />} />
          <Route path="/settings" element={<SettingsPage />} />
        </Route>
      </Route>

      {/* Design-system showcase stays reachable (protected). */}
      <Route element={<RequireAuth />}>
        <Route path="/dev/components" element={<ComponentsShowcase />} />
      </Route>

      <Route path="*" element={<Navigate to="/dashboard" replace />} />
    </Routes>
  );
}

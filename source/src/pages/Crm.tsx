import { Navigate, Route, Routes } from 'react-router-dom';
import { CRM_PATHS } from '../engine/crm/ui';
import { CrmProvider } from '../components/crm/Provider';
import { DealDrawer } from '../components/crm/DealDrawer';
import { MoveFlowDialog } from '../components/crm/MoveFlowDialog';
import { QuickAddDialog } from '../components/crm/QuickAddDialog';
import { Shell } from '../components/crm/Shell';
import Accounts from './crm/Accounts';
import Dashboard from './crm/Dashboard';
import Inbox from './crm/Inbox';
import Pipeline from './crm/Pipeline';
import Settings from './crm/Settings';
import Tasks from './crm/Tasks';

/** The CRM console. Data lives in this browser (see engine/react/crmStore); the routes below are all inside `/crm`. */
export default function Crm() {
  return (
    <CrmProvider>
      <Shell>
        <Routes>
          <Route index element={<Dashboard />} />
          <Route path="pipeline" element={<Pipeline />} />
          <Route path="inbox" element={<Inbox />} />
          <Route path="tasks" element={<Tasks />} />
          <Route path="accounts" element={<Accounts />} />
          <Route path="settings" element={<Settings />} />
          <Route path="*" element={<Navigate to={CRM_PATHS.dashboard} replace />} />
        </Routes>
      </Shell>
      <DealDrawer />
      <MoveFlowDialog />
      <QuickAddDialog />
    </CrmProvider>
  );
}

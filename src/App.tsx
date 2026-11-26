import { HashRouter, Navigate, Route, Routes } from 'react-router-dom'
import { Toaster } from 'sonner'
import { TooltipProvider } from '@radix-ui/react-tooltip'
import { AppLayout } from '@/components/layout/AppLayout'
import { ChartPage } from '@/pages/ChartPage'
import { DashboardPage } from '@/pages/DashboardPage'
import { GuidePage } from '@/pages/GuidePage'
import { JournalPage } from '@/pages/JournalPage'
import { LandingPage } from '@/pages/LandingPage'
import { LedgerPage } from '@/pages/LedgerPage'
import { SettingsPage } from '@/pages/SettingsPage'
import { SubLedgerPage } from '@/pages/SubLedgerPage'
import { TrialBalancePage } from '@/pages/TrialBalancePage'
import { useBooks } from '@/store/useBooks'

export function App() {
  const theme = useBooks((s) => s.theme)
  return (
    <TooltipProvider delayDuration={200}>
      <HashRouter>
        <Routes>
          <Route index element={<LandingPage />} />
          <Route element={<AppLayout />}>
            <Route path="dashboard" element={<DashboardPage />} />
            <Route path="chart" element={<ChartPage />} />
            <Route path="journal/:book" element={<JournalPage />} />
            <Route path="ledger" element={<LedgerPage />} />
            <Route path="ledger/:code" element={<LedgerPage />} />
            <Route path="sub/:kind" element={<SubLedgerPage />} />
            <Route path="trial" element={<TrialBalancePage />} />
            <Route path="guide" element={<GuidePage />} />
            <Route path="settings" element={<SettingsPage />} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </HashRouter>
      <Toaster
        position="bottom-right"
        theme={theme}
        richColors
        closeButton
        toastOptions={{ style: { fontFamily: 'var(--font-sans)' } }}
      />
    </TooltipProvider>
  )
}

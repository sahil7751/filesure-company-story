import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppShell } from '@/components/AppShell';
import { EmptyState, ErrorState, LoadingState } from '@/components/StateViews';
import { useCompanyDataset } from '@/hooks/useCompanyDataset';
import { DataQualityPage } from '@/pages/DataQualityPage';
import { FilingsPage } from '@/pages/FilingsPage';
import { FinancialsPage } from '@/pages/FinancialsPage';
import { OverviewPage } from '@/pages/OverviewPage';
import { TimelinePage } from '@/pages/TimelinePage';

export function App() {
  const { data, loading, error, reload } = useCompanyDataset();

  return (
    <BrowserRouter>
      <AppShell summary={data}>
        {loading ? (
          <LoadingState />
        ) : error ? (
          <ErrorState message={error} onRetry={reload} />
        ) : !data || data.inventory.totalRawRecords === 0 ? (
          <div className="mx-auto max-w-2xl px-4 py-16">
            <EmptyState
              title="No filing records found"
              description="The dataset loaded successfully, but it contains zero filing records."
            />
          </div>
        ) : (
          <Routes>
            <Route path="/" element={<OverviewPage summary={data} />} />
            <Route path="/financials" element={<FinancialsPage summary={data} />} />
            <Route path="/timeline" element={<TimelinePage summary={data} />} />
            <Route path="/data-quality" element={<DataQualityPage summary={data} />} />
            <Route path="/filings" element={<FilingsPage summary={data} />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        )}
      </AppShell>
    </BrowserRouter>
  );
}

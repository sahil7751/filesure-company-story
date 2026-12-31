import { useCallback, useEffect, useState } from 'react';
import { loadCompanyDataset } from '@/data/loadFilings';
import type { CompanyDatasetSummary } from '@/types/filings';

interface UseCompanyDatasetResult {
  data: CompanyDatasetSummary | null;
  loading: boolean;
  error: string | null;
  reload: () => void;
}

export function useCompanyDataset(): UseCompanyDatasetResult {
  const [data, setData] = useState<CompanyDatasetSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  const reload = useCallback(() => {
    setAttempt((n) => n + 1);
  }, []);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);

    loadCompanyDataset()
      .then((summary) => {
        if (!active) return;
        setData(summary);
        setLoading(false);
      })
      .catch((err: unknown) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Unable to load filings dataset.');
        setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [attempt]);

  return { data, loading, error, reload };
}

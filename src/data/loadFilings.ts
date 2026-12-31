import { normalizeDataset } from '@/lib/normalizeFilings';
import type { CompanyDatasetSummary, RawDataset } from '@/types/filings';

export async function fetchRawFilings(url = '/data/filings.json'): Promise<RawDataset> {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Failed to load filings dataset (${response.status} ${response.statusText}).`);
  }
  const data = (await response.json()) as RawDataset;
  if (!data || !Array.isArray(data.filings)) {
    throw new Error('Malformed dataset: expected top-level "filings" array.');
  }
  return data;
}

export async function loadCompanyDataset(url = '/data/filings.json'): Promise<CompanyDatasetSummary> {
  const raw = await fetchRawFilings(url);
  return normalizeDataset(raw);
}

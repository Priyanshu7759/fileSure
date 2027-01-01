import { useCallback, useState } from 'react';
import sampleFilings from '../data/filings.json';
import { buildCompanyModel } from '../processing/companyModel.js';
import { parseSourceText } from '../processing/parseSource.js';

const SAMPLE_ID = 'sample';
const UPLOAD_ID = 'upload';

function createDataset(id, label, data, isSample) {
  return { id, label, isSample, model: buildCompanyModel(data) };
}

/**
 * Holds the loaded datasets (bundled sample plus an optional uploaded file) and the active one.
 * Processing is synchronous and pure; file reading is async and reports loading and error states.
 */
export function useCompanyData() {
  const [datasets, setDatasets] = useState(() => [
    createDataset(SAMPLE_ID, 'Sample data (filings.json)', sampleFilings, true),
  ]);
  const [activeId, setActiveId] = useState(SAMPLE_ID);
  const [loadState, setLoadState] = useState({ status: 'idle', message: null });

  const active = datasets.find((dataset) => dataset.id === activeId) ?? datasets[0];

  const loadFile = useCallback(async (file) => {
    if (!file) return;
    setLoadState({ status: 'loading', message: `Reading ${file.name}...` });

    let text;
    try {
      text = await file.text();
    } catch {
      setLoadState({ status: 'error', message: `Could not read ${file.name}. Try again or choose another file.` });
      return;
    }

    const parsed = parseSourceText(text);
    if (!parsed.ok) {
      setLoadState({ status: 'error', message: `${file.name}: ${parsed.error}` });
      return;
    }

    const candidate = createDataset(UPLOAD_ID, `Uploaded: ${file.name}`, parsed.data, false);
    if (candidate.model.status === 'error') {
      setLoadState({ status: 'error', message: `${file.name}: ${candidate.model.error}` });
      return;
    }

    setDatasets((current) => [
      ...current.filter((dataset) => dataset.id !== UPLOAD_ID),
      candidate,
    ]);
    setActiveId(UPLOAD_ID);
    setLoadState({ status: 'loaded', message: `Loaded ${file.name}. Figures are not verified against MCA records.` });
  }, []);

  const selectDataset = useCallback((id) => {
    setActiveId(id);
  }, []);

  const removeUpload = useCallback(() => {
    setDatasets((current) => current.filter((dataset) => dataset.id !== UPLOAD_ID));
    setActiveId(SAMPLE_ID);
    setLoadState({ status: 'idle', message: null });
  }, []);

  const clearLoadState = useCallback(() => setLoadState({ status: 'idle', message: null }), []);

  return {
    datasets,
    active,
    selectDataset,
    loadFile,
    removeUpload,
    loadState,
    clearLoadState,
  };
}

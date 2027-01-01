import { useState } from 'react';
import AppShell from './components/layout/AppShell.jsx';
import CompanyHeader from './components/layout/CompanyHeader.jsx';
import { ROUTES } from './components/layout/navigation.js';
import ErrorPanel from './components/common/ErrorPanel.jsx';
import { useCompanyData } from './hooks/useCompanyData.js';
import { useHashRoute } from './hooks/useHashRoute.js';
import OverviewPage from './pages/OverviewPage.jsx';
import FinancialsPage from './pages/FinancialsPage.jsx';
import FilingsPage from './pages/FilingsPage.jsx';
import DataQualityPage from './pages/DataQualityPage.jsx';
import ProfilePage from './pages/ProfilePage.jsx';

const ROUTE_IDS = ROUTES.map((route) => route.id);

export default function App() {
  const {
    datasets,
    active,
    selectDataset,
    loadFile,
    removeUpload,
    loadState,
    clearLoadState,
  } = useCompanyData();
  const [route, navigate] = useHashRoute(ROUTE_IDS, 'overview');
  const [requestedFY, setRequestedFY] = useState(null);
  const [drawerOpen, setDrawerOpen] = useState(false);

  const model = active.model;
  const isReady = model.status === 'ready';

  // Falls back to the latest reported year when the requested year is not in the active dataset.
  const selectedFY = isReady && model.fyOptions.some((option) => option.label === requestedFY)
    ? requestedFY
    : model.latestFY;
  const selectedEntry = isReady && selectedFY
    ? model.series.find((entry) => entry.label === selectedFY) ?? null
    : null;

  function handleNavigate(id) {
    navigate(id);
    setDrawerOpen(false);
  }

  function renderPage() {
    if (!isReady) {
      return (
        <ErrorPanel
          title="This file could not be processed"
          message={model.error}
          action={{ label: 'Load sample data', onClick: () => selectDataset(datasets[0].id) }}
        />
      );
    }

    const pageProps = {
      model,
      dataset: active,
      selectedFY,
      selectedEntry,
      onSelectFY: setRequestedFY,
      onNavigate: handleNavigate,
    };

    switch (route) {
      case 'financials':
        return <FinancialsPage {...pageProps} />;
      case 'filings':
        return <FilingsPage {...pageProps} />;
      case 'data-quality':
        return (
          <DataQualityPage
            {...pageProps}
            loadState={loadState}
            clearLoadState={clearLoadState}
            onLoadFile={loadFile}
            onRemoveUpload={removeUpload}
          />
        );
      case 'profile':
        return <ProfilePage {...pageProps} />;
      default:
        return <OverviewPage {...pageProps} />;
    }
  }

  return (
    <AppShell
      routes={ROUTES}
      activeRoute={route}
      onNavigate={handleNavigate}
      datasets={datasets}
      activeDatasetId={active.id}
      onSelectDataset={selectDataset}
      drawerOpen={drawerOpen}
      onDrawerChange={setDrawerOpen}
      header={isReady ? (
        <CompanyHeader
          company={model.company}
          isSample={active.isSample}
          lastFilingIso={model.lastFilingIso}
          fyOptions={model.fyOptions}
          selectedFY={selectedFY}
          onSelectFY={setRequestedFY}
        />
      ) : null}
    >
      {renderPage()}
    </AppShell>
  );
}

import React from 'react';
import {
  Layers,
  ScanLine,
  FileSpreadsheet,
  Sparkles,
  Download,
} from 'lucide-react';
import { useSculptureStore } from './store/useSculptureStore';
import { ActiveTab } from './types/sculpture';
import { ModelControls } from './components/Sidebar/ModelControls';
import { SliceControls } from './components/Sidebar/SliceControls';
import { BeamControls } from './components/Sidebar/BeamControls';
import { LightingControls } from './components/Sidebar/LightingControls';
import { ExportPanel } from './components/Sidebar/ExportPanel';
import { SlicerPreviewCanvas } from './components/Viewport3D/SlicerPreviewCanvas';
import { SliceInspector2D } from './components/SliceExplorer2D/SliceInspector2D';
import { InspectionStudioCanvas } from './components/Viewport3D/InspectionStudioCanvas';
import { ExportSheetStudio2D } from './components/ExportStudio/ExportSheetStudio2D';

export const App: React.FC = () => {
  const activeTab = useSculptureStore((s) => s.activeTab);
  const setActiveTab = useSculptureStore((s) => s.setActiveTab);
  const layers = useSculptureStore((s) => s.layers);
  const layerThicknessMm = useSculptureStore((s) => s.layerThicknessMm);

  const tabs: Array<{
    id: ActiveTab;
    label: string;
    subtitle: string;
    icon: React.ReactNode;
  }> = [
    {
      id: 'setup',
      label: '1. Slicer & Mesh Setup',
      subtitle: 'STL & Contour Planes',
      icon: <ScanLine className="w-4 h-4" />,
    },
    {
      id: 'slices2d',
      label: '2. 2D Slice Blueprints',
      subtitle: 'Inspect Cut Paths',
      icon: <FileSpreadsheet className="w-4 h-4" />,
    },
    {
      id: 'inspection',
      label: '3. 3D Sculpture Inspection Studio',
      subtitle: 'Material & Lighting',
      icon: <Sparkles className="w-4 h-4" />,
    },
    {
      id: 'export',
      label: '4. Export',
      subtitle: 'Multi-Sheet Nesting & Laser Colors',
      icon: <Download className="w-4 h-4" />,
    },
  ];

  return (
    <div className="flex flex-col h-screen w-screen bg-zinc-950 text-zinc-100 overflow-hidden">
      {/* Top Studio Header & Navigation Tabs */}
      <header className="sd-h">
        <div className="sd-brand">
          <div className="sd-logo"><Layers /></div>
          <div>
            <div className="sd-title-row">
              <span className="sd-wordmark-text">SculptureDesigner</span>
              <span className="sd-badge">Cardboard & Plywood Studio</span>
            </div>
            <p className="sd-tagline">STL Layer Slicing, 2D Cut Blueprints & 3D Physical Lighting Studio</p>
          </div>
        </div>
        <nav className="sd-nav">
          {tabs.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`sd-tab${isActive ? ' is-active' : ''}`}
              >
                {tab.icon}
                <span>{tab.label}</span>
              </button>
            );
          })}
        </nav>
        <div className="sd-stats">
          <div className="sd-stat">
            <span className="sd-stat-label">Slices</span>
            <span className="sd-stat-value sd-stat-accent">{layers.length}</span>
          </div>
          <div className="sd-stat-div" />
          <div className="sd-stat">
            <span className="sd-stat-label">Sheet</span>
            <span className="sd-stat-value">{layerThicknessMm.toFixed(1)}<span className="sd-unit">mm</span></span>
          </div>
        </div>
      </header>

      {/* Main Workspace Area: Mode-Sensitive Left Sidebar + Active Viewport */}
      <div className="flex-1 flex min-h-0">
        {/* Left Control Sidebar (Shows Only Settings Relevant to Active Mode) */}
        <aside className="w-80 shrink-0 bg-zinc-950 border-r border-zinc-800 flex flex-col">
          <div className="flex-1 overflow-y-auto p-4 space-y-6">
            {activeTab === 'setup' && (
              <>
                <ModelControls />
                <div className="h-px bg-zinc-800/80" />
                <SliceControls showSurfaceFinish={false} />
                <div className="h-px bg-zinc-800/80" />
                <BeamControls />
              </>
            )}

            {activeTab === 'slices2d' && (
              <>
                <SliceControls showSurfaceFinish={false} />
                <div className="h-px bg-zinc-800/80" />
                <BeamControls />
              </>
            )}

            {activeTab === 'inspection' && (
              <>
                <LightingControls />
                <div className="h-px bg-zinc-800/80" />
                <SliceControls showSurfaceFinish={true} />
                <div className="h-px bg-zinc-800/80" />
                <BeamControls />
              </>
            )}

            {activeTab === 'export' && <ExportPanel />}
          </div>
        </aside>

        {/* Main Viewport Container */}
        <main className="flex-1 relative min-w-0 min-h-0">
          {activeTab === 'setup' && <SlicerPreviewCanvas />}
          {activeTab === 'slices2d' && <SliceInspector2D />}
          {activeTab === 'inspection' && <InspectionStudioCanvas />}
          {activeTab === 'export' && <ExportSheetStudio2D />}
        </main>
      </div>
    </div>
  );
};

export default App;

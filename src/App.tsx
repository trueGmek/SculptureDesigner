import React from 'react';
import {
  Layers,
  ScanLine,
  FileSpreadsheet,
  Sparkles,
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
  ];

  return (
    <div className="flex flex-col h-screen w-screen bg-zinc-950 text-zinc-100 overflow-hidden">
      {/* Top Studio Header & Navigation Tabs */}
      <header className="h-14 shrink-0 px-5 bg-zinc-900/95 border-b border-zinc-800 flex items-center justify-between gap-4">
        {/* Brand Title */}
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-gradient-to-br from-amber-500 to-orange-600 flex items-center justify-center shadow-md shadow-amber-500/20">
            <Layers className="w-5 h-5 text-zinc-950 stroke-[2.4]" />
          </div>
          <div>
            <h1 className="text-sm font-bold tracking-tight text-white flex items-center gap-2">
              SculptureDesigner
              <span className="text-[10px] font-mono uppercase px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-500/30">
                Cardboard & Plywood Studio
              </span>
            </h1>
            <p className="text-[11px] text-zinc-400">
              STL Layer Slicing, 2D Cut Blueprints & 3D Physical Lighting Studio
            </p>
          </div>
        </div>

        {/* Center Main View Tabs */}
        <nav className="flex items-center bg-zinc-950 p-1 rounded-xl border border-zinc-800">
          {tabs.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center gap-2.5 px-4 py-1.5 rounded-lg text-xs font-medium transition cursor-pointer ${
                  isActive
                    ? 'bg-amber-500 text-zinc-950 font-semibold shadow-sm'
                    : 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-900'
                }`}
              >
                {tab.icon}
                <span>{tab.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Right Quick Summary Pill */}
        <div className="hidden xl:flex items-center gap-3 text-xs bg-zinc-950 border border-zinc-800 px-3.5 py-1.5 rounded-lg">
          <div>
            <span className="text-zinc-500">Slices:</span>{' '}
            <span className="font-mono font-bold text-amber-400">
              {layers.length}
            </span>
          </div>
          <div className="w-px h-3.5 bg-zinc-800" />
          <div>
            <span className="text-zinc-500">Sheet:</span>{' '}
            <span className="font-mono text-zinc-200">
              {layerThicknessMm.toFixed(1)}mm
            </span>
          </div>
        </div>
      </header>

      {/* Main Workspace Area: Left Sidebar + Active Viewport */}
      <div className="flex-1 flex min-h-0">
        {/* Left Control Sidebar */}
        <aside className="w-80 shrink-0 bg-zinc-950 border-r border-zinc-800 flex flex-col">
          <div className="flex-1 overflow-y-auto p-4 space-y-6">
            <ModelControls />
            <div className="h-px bg-zinc-800/80" />
            <SliceControls />
            <div className="h-px bg-zinc-800/80" />
            <BeamControls />
            <div className="h-px bg-zinc-800/80" />
            <LightingControls />
            <div className="h-px bg-zinc-800/80" />
            <ExportPanel />
          </div>
        </aside>

        {/* Main Viewport Container */}
        <main className="flex-1 relative min-w-0 min-h-0">
          {activeTab === 'setup' && <SlicerPreviewCanvas />}
          {activeTab === 'slices2d' && <SliceInspector2D />}
          {activeTab === 'inspection' && <InspectionStudioCanvas />}
        </main>
      </div>
    </div>
  );
};

export default App;

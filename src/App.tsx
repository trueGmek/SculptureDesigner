import React, { useRef } from 'react';
import {
  Layers,
  ScanLine,
  FileSpreadsheet,
  Sparkles,
  Download,
  Save,
  FolderOpen,
  FileText,
  AlertTriangle,
  Upload,
  X,
} from 'lucide-react';
import { STLLoader } from 'three/examples/jsm/loaders/STLLoader.js';
import { useSculptureStore } from './store/useSculptureStore';
import { ActiveTab } from './types/sculpture';
import {
  serializeProject,
  deserializeProject,
} from './engine/projectSerializer';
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
  const projectFileInputRef = useRef<HTMLInputElement>(null);
  const missingStlInputRef = useRef<HTMLInputElement>(null);

  const activeTab = useSculptureStore((s) => s.activeTab);
  const setActiveTab = useSculptureStore((s) => s.setActiveTab);
  const layers = useSculptureStore((s) => s.layers);
  const layerThicknessMm = useSculptureStore((s) => s.layerThicknessMm);
  const projectName = useSculptureStore((s) => s.projectName);
  const setProjectName = useSculptureStore((s) => s.setProjectName);
  const humanReadableSave = useSculptureStore((s) => s.humanReadableSave);
  const setHumanReadableSave = useSculptureStore((s) => s.setHumanReadableSave);
  const pendingCustomStlFileName = useSculptureStore(
    (s) => s.pendingCustomStlFileName
  );
  const dismissPendingCustomStl = useSculptureStore(
    (s) => s.dismissPendingCustomStl
  );
  const loadProjectData = useSculptureStore((s) => s.loadProjectData);
  const loadCustomStlGeometry = useSculptureStore(
    (s) => s.loadCustomStlGeometry
  );

  const handleSaveProject = () => {
    const state = useSculptureStore.getState();
    const serialized = serializeProject(state, {
      humanReadable: state.humanReadableSave,
      projectName: state.projectName,
    });

    const safeFileName =
      (state.projectName || 'sculpture-project')
        .trim()
        .replace(/[^a-zA-Z0-9._-]+/g, '_') || 'sculpture-project';

    const blob = new Blob([serialized], {
      type: 'application/json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${safeFileName}.sculp.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleLoadProjectFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const text = event.target?.result;
      if (typeof text === 'string') {
        try {
          const parsed = deserializeProject(text);
          loadProjectData(parsed);
        } catch (err) {
          console.error('Failed to load project file:', err);
          alert(
            `Could not load project file:\n${(err as Error).message}`
          );
        }
      }
      if (projectFileInputRef.current) {
        projectFileInputRef.current.value = '';
      }
    };
    reader.readAsText(file);
  };

  const handleAttachMissingStl = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const buffer = event.target?.result;
      if (buffer instanceof ArrayBuffer) {
        try {
          const loader = new STLLoader();
          const geometry = loader.parse(buffer);
          loadCustomStlGeometry(geometry, file.name, true);
        } catch (err) {
          console.error('Failed to parse STL file:', err);
          alert(
            'Could not parse STL file. Please check that it is a valid binary or ASCII STL.'
          );
        }
      }
      if (missingStlInputRef.current) {
        missingStlInputRef.current.value = '';
      }
    };
    reader.readAsArrayBuffer(file);
  };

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
          {/* Project Save & Load Controls */}
          <div className="flex items-center gap-1.5 pr-3 border-r border-zinc-800">
            <input
              type="text"
              value={projectName}
              onChange={(e) => setProjectName(e.target.value)}
              placeholder="Project name"
              title="Project Name (used for saved .sculp.json file)"
              className="w-28 bg-zinc-900 border border-zinc-800 focus:border-amber-500/70 rounded px-2 py-1 text-xs font-mono text-zinc-200 focus:outline-none"
            />

            <label
              title="When enabled, saves pretty-printed 2-space indented JSON with an _llmContext spatial summary for clean git diffs and LLM editing"
              className="flex items-center gap-1 px-2 py-1 rounded bg-zinc-900 border border-zinc-800 hover:border-zinc-700 text-[11px] text-zinc-300 cursor-pointer select-none"
            >
              <input
                type="checkbox"
                checked={humanReadableSave}
                onChange={(e) => setHumanReadableSave(e.target.checked)}
                className="accent-amber-500 rounded cursor-pointer"
              />
              <FileText className="w-3 h-3 text-amber-400" />
              <span>Human-Readable</span>
            </label>

            <button
              onClick={handleSaveProject}
              title="Save project to text file (.sculp.json)"
              className="flex items-center gap-1 px-2.5 py-1 rounded bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/60 text-amber-200 text-xs font-medium transition cursor-pointer"
            >
              <Save className="w-3.5 h-3.5 text-amber-400" />
              <span>Save</span>
            </button>

            <input
              ref={projectFileInputRef}
              type="file"
              accept=".json,.sculp.json"
              onChange={handleLoadProjectFile}
              className="hidden"
            />
            <button
              onClick={() => projectFileInputRef.current?.click()}
              title="Load a saved project file (.sculp.json or .json)"
              className="flex items-center gap-1 px-2.5 py-1 rounded bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-zinc-200 text-xs font-medium transition cursor-pointer"
            >
              <FolderOpen className="w-3.5 h-3.5 text-sky-400" />
              <span>Load</span>
            </button>
          </div>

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

      {/* Banner when a loaded project references an external custom .STL file not yet loaded in memory */}
      {pendingCustomStlFileName && (
        <div className="bg-amber-950/90 border-b border-amber-500/50 px-5 py-2 flex items-center justify-between text-xs text-amber-200">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
            <span>
              Loaded project references custom 3D mesh{' '}
              <strong className="font-mono text-amber-300">
                {pendingCustomStlFileName}
              </strong>
              . Please select the <code className="font-mono">.STL</code> file from your computer to apply all saved settings, beams, and sheet overrides to that mesh.
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <input
              ref={missingStlInputRef}
              type="file"
              accept=".stl"
              onChange={handleAttachMissingStl}
              className="hidden"
            />
            <button
              onClick={() => missingStlInputRef.current?.click()}
              className="flex items-center gap-1.5 px-3 py-1 rounded bg-amber-500 hover:bg-amber-400 text-zinc-950 font-semibold transition cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              Attach {pendingCustomStlFileName}
            </button>
            <button
              onClick={dismissPendingCustomStl}
              title="Dismiss banner"
              className="p-1 rounded hover:bg-amber-900/60 text-amber-300 transition cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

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

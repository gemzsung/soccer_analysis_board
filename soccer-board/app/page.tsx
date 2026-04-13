"use client";

import React, { useState, useRef, useEffect } from 'react';
import { Stage, Layer, Rect, Line, Transformer, Text, Group, Ellipse, Shape } from 'react-konva';
import { 
  MousePointer2, 
  Circle as CircleIcon, 
  Square, 
  Link as LinkIcon, 
  Play, 
  Pause, 
  Upload, 
  Save, 
  FolderOpen, 
  Trash2, 
  X, 
  Undo2, 
  Image as ImageIcon, 
  Spline // 🌟 직선 대신 곡선 느낌의 아이콘으로 변경
} from 'lucide-react';

export default function SoccerAnalysisBoard() {
  const stageRef = useRef(null);
  const trRef = useRef(null);
  const videoRef = useRef<HTMLVideoElement>(null); 
  const fileInputRef = useRef<HTMLInputElement>(null);
  
  const [media, setMedia] = useState({ type: 'video', url: '/match.mp4' });
  const [isPlaying, setIsPlaying] = useState(false); 
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [isMounted, setIsMounted] = useState(false);
  const [stageSize, setStageSize] = useState({ width: 1000, height: 800 });
  
  const [tool, setTool] = useState('pointer'); 
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const [lastTeamColor, setLastTeamColor] = useState<string>('#ef4444');
  const [players, setPlayers] = useState<any[]>([]);
  const [zones, setZones] = useState<any[]>([]);
  const [links, setLinks] = useState<any[]>([]);
  const [arrows, setArrows] = useState<any[]>([]);

  const [linkSourceId, setLinkSourceId] = useState<string | null>(null);
  const [mousePos, setMousePos] = useState({ x: 0, y: 0 });

  const [history, setHistory] = useState<{type: string, id: string}[]>([]);
  const [presets, setPresets] = useState<any[]>([]);
  const [showPresetModal, setShowPresetModal] = useState(false);
  const [showSaveModal, setShowSaveModal] = useState(false);
  const [tempPresetName, setTempPresetName] = useState("");

  const colorOptions = [
    { name: '블랙', value: '#000000' },
    { name: '블루', value: '#3b82f6' },
    { name: '형광', value: '#a3e635' },
    { name: '레드', value: '#ef4444' }
  ];

  const linkColorOptions = ['#facc15', '#ffffff', '#ef4444', '#3b82f6'];

  const [animTime, setAnimTime] = useState(0);
  const [creatingHighlight, setCreatingHighlight] = useState<{ x: number, y: number } | null>(null);
  const [creatingArrow, setCreatingArrow] = useState<{ startX: number, startY: number } | null>(null);

  useEffect(() => {
    setIsMounted(true);
    const handleResize = () => setStageSize({ width: window.innerWidth, height: window.innerHeight - 120 });
    window.addEventListener('resize', handleResize);
    handleResize();

    let animFrame: number;
    const animate = () => {
      setAnimTime(prev => (prev + 1));
      animFrame = requestAnimationFrame(animate);
    };
    animate();

    const savedPresets = localStorage.getItem('soccer_tactics_presets');
    if (savedPresets) setPresets(JSON.parse(savedPresets));
    return () => {
      window.removeEventListener('resize', handleResize);
      cancelAnimationFrame(animFrame);
    };
  }, []);

  useEffect(() => {
    if (isMounted) localStorage.setItem('soccer_current_workspace', JSON.stringify({ players, zones, links, arrows }));
  }, [players, zones, links, arrows, isMounted]);

  const handleTimeUpdate = () => {
    if (videoRef.current) setCurrentTime(videoRef.current.currentTime);
  };

  const handleLoadedMetadata = () => {
    if (videoRef.current) setDuration(videoRef.current.duration);
  };

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const time = Number(e.target.value);
    if (videoRef.current) videoRef.current.currentTime = time;
    setCurrentTime(time);
  };

  const formatTime = (time: number) => {
    if (isNaN(time)) return "00:00";
    const m = Math.floor(time / 60).toString().padStart(2, '0');
    const s = Math.floor(time % 60).toString().padStart(2, '0');
    return `${m}:${s}`;
  };

  const handleMouseMove = (e: any) => {
    const pointerPos = e.target.getStage().getPointerPosition();
    setMousePos(pointerPos);
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setMedia({ type: file.type.startsWith('video') ? 'video' : 'image', url: URL.createObjectURL(file) });
    setIsPlaying(false);
  };

  const confirmSaveTactics = () => {
    if (!tempPresetName.trim()) return;
    const newPreset = { id: `preset-${Date.now()}`, name: tempPresetName, date: new Date().toLocaleString(), data: { players, zones, links, arrows } };
    const updatedPresets = [...presets, newPreset];
    setPresets(updatedPresets);
    localStorage.setItem('soccer_tactics_presets', JSON.stringify(updatedPresets));
    setShowSaveModal(false); setTempPresetName("");
  };

  const loadTactics = (preset: any) => {
    setPlayers(preset.data.players || []);
    setZones(preset.data.zones || []);
    setLinks(preset.data.links || []);
    setArrows(preset.data.arrows || []);
    setHistory([]); setShowPresetModal(false); setSelectedId(null);
  };

  const deletePreset = (id: string) => {
    const updated = presets.filter(p => p.id !== id);
    setPresets(updated);
    localStorage.setItem('soccer_tactics_presets', JSON.stringify(updated));
  };

  const handleUndo = () => {
    if (history.length === 0) return;
    const last = history[history.length - 1];
    if (last.type === 'player') setPlayers(players.filter(p => p.id !== last.id));
    else if (last.type === 'zone') setZones(zones.filter(z => z.id !== last.id));
    else if (last.type === 'link') setLinks(links.filter(l => l.id !== last.id));
    else if (last.type === 'arrow') setArrows(arrows.filter(a => a.id !== last.id));
    setHistory(history.slice(0, -1));
    if (selectedId === last.id) setSelectedId(null);
  };

  const handleClearAll = () => {
    setPlayers([]); setZones([]); setLinks([]); setArrows([]); setHistory([]); setSelectedId(null); setLinkSourceId(null);
  };

  useEffect(() => {
    if (trRef.current && stageRef.current && isMounted) {
      if (!selectedId) {
        (trRef.current as any).nodes([]);
        return;
      }
      const selectedNode = (stageRef.current as any).findOne('#' + selectedId);
      if (selectedNode && (players.some(p => p.id === selectedId) || zones.some(z => z.id === selectedId))) {
        (trRef.current as any).nodes([selectedNode]);
      } else {
        (trRef.current as any).nodes([]);
      }
      (trRef.current as any).getLayer().batchDraw();
    }
  }, [selectedId, players, zones, isMounted]);

  const selectedPlayer = players.find(p => p.id === selectedId);
  const selectedLink = links.find(l => l.id === selectedId);
  const selectedArrow = arrows.find(a => a.id === selectedId);

  const getLinkCenterPos = (link: any) => {
    const p1 = players.find(p => p.id === link.from), p2 = players.find(p => p.id === link.to);
    if (!p1 || !p2) return { x: 0, y: 0 };
    return { x: (p1.x + p2.x) / 2, y: (p1.y + p2.y) / 2 };
  };

  const getHighlightPreviewRadius = () => {
    if (!creatingHighlight) return { rx: 0, ry: 0 };
    const dx = Math.abs(mousePos.x - creatingHighlight.x);
    const rx = Math.max(20, dx); 
    const ry = Math.max(8, rx * 0.25); 
    return { rx, ry };
  };

  const renderCurveArrow = (arrow: any, isSelected: boolean) => {
    const { startX, startY, endX, endY, controlX, controlY, color } = arrow;
    const angle = Math.atan2(endY - controlY, endX - controlX);
    const headlen = 15;
    const p1X = endX - headlen * Math.cos(angle - Math.PI / 6), p1Y = endY - headlen * Math.sin(angle - Math.PI / 6);
    const p2X = endX - headlen * Math.cos(angle + Math.PI / 6), p2Y = endY - headlen * Math.sin(angle + Math.PI / 6);

    return (
      <Group key={arrow.id} onClick={(e) => { e.cancelBubble = true; setSelectedId(arrow.id); setTool('pointer'); }}>
        <Shape
          id={arrow.id}
          sceneFunc={(context, shape) => {
            context.beginPath();
            context.moveTo(startX, startY);
            context.quadraticCurveTo(controlX, controlY, endX, endY);
            context.fillStrokeShape(shape);
          }}
          stroke={isSelected ? "white" : color}
          strokeWidth={isSelected ? 6 : 4}
          shadowBlur={isSelected ? 10 : 0}
          shadowColor={isSelected ? "white" : "transparent"}
          hitStrokeWidth={20}
        />
        <Line points={[endX, endY, p1X, p1Y, p2X, p2Y]} fill={isSelected ? "white" : color} closed />
        
        {isSelected && tool === 'pointer' && (
          <Group>
            <Line points={[startX, startY, controlX, controlY, endX, endY]} stroke="white" strokeWidth={1} dash={[5, 5]} opacity={0.3} />
            <Ellipse x={startX} y={startY} radiusX={7} radiusY={7} fill="white" draggable onDragMove={(e) => setArrows(arrows.map(a => a.id === arrow.id ? {...a, startX: e.target.x(), startY: e.target.y()} : a))} />
            <Ellipse x={endX} y={endY} radiusX={7} radiusY={7} fill="white" draggable onDragMove={(e) => setArrows(arrows.map(a => a.id === arrow.id ? {...a, endX: e.target.x(), endY: e.target.y()} : a))} />
            <Ellipse x={controlX} y={controlY} radiusX={10} radiusY={10} fill="#facc15" stroke="white" strokeWidth={2} draggable onDragMove={(e) => setArrows(arrows.map(a => a.id === arrow.id ? {...a, controlX: e.target.x(), controlY: e.target.y()} : a))} />
          </Group>
        )}
      </Group>
    );
  };

  return (
    <div className="relative w-full h-screen bg-[#020617] overflow-hidden select-none flex flex-col items-center">
      <input type="file" ref={fileInputRef} className="hidden" accept="video/*,image/*" onChange={handleFileUpload} />

      <div className="absolute top-0 left-0 w-full h-[calc(100vh-120px)] flex justify-center items-center bg-black z-0 pointer-events-none">
        {media.type === 'video' ? (
          <video ref={videoRef} src={media.url} className="w-full h-full object-contain" loop muted playsInline onTimeUpdate={handleTimeUpdate} onLoadedMetadata={handleLoadedMetadata} />
        ) : (
          <img src={media.url} className="w-full h-full object-contain" alt="BG" />
        )}
      </div>

      <div className="absolute top-0 left-0 w-full h-full z-10">
        <Stage width={stageSize.width} height={stageSize.height} ref={stageRef} onMouseMove={handleMouseMove}
          onMouseDown={(e) => {
            const clickedOnEmpty = e.target === e.target.getStage();
            const pos = e.target.getStage().getPointerPosition();
            if (clickedOnEmpty) { 
              setSelectedId(null); 
              if (tool === 'link') { setLinkSourceId(null); setTool('pointer'); return; }
              if (tool === 'circle') {
                const newId = `P-${Date.now()}`;
                setPlayers([...players, { id: newId, x: pos.x, y: pos.y, radiusX: 38, radiusY: 24, team: lastTeamColor, label: 'P', type: 'basic' }]);
                setHistory([...history, { type: 'player', id: newId }]); 
              } 
              else if (tool === 'image') { setCreatingHighlight({ x: pos.x, y: pos.y }); }
              else if (tool === 'zone') {
                const newId = `Z-${Date.now()}`;
                setZones([...zones, { id: newId, x: pos.x, y: pos.y, width: 200, height: 150, color: '#facc15', opacity: 0.3 }]);
                setHistory([...history, { type: 'zone', id: newId }]); 
              }
              else if (tool === 'arrow') { setCreatingArrow({ startX: pos.x, startY: pos.y }); }
            }
          }}
          onMouseUp={() => {
            if (tool === 'image' && creatingHighlight) {
              const { rx, ry } = getHighlightPreviewRadius();
              const newId = `P-${Date.now()}`;
              setPlayers([...players, { id: newId, x: creatingHighlight.x, y: creatingHighlight.y, radiusX: rx < 30 ? 60 : rx, radiusY: ry < 10 ? 15 : ry, team: '#5eead4', label: '', type: 'image_glowing' }]);
              setHistory([...history, { type: 'player', id: newId }]);
              setCreatingHighlight(null); 
            }
            else if (tool === 'arrow' && creatingArrow) {
              const newId = `A-${Date.now()}`;
              const dist = Math.hypot(mousePos.x - creatingArrow.startX, mousePos.y - creatingArrow.startY);
              if (dist > 20) {
                setArrows([...arrows, { id: newId, startX: creatingArrow.startX, startY: creatingArrow.startY, endX: mousePos.x, endY: mousePos.y, controlX: (creatingArrow.startX + mousePos.x) / 2, controlY: (creatingArrow.startY + mousePos.y) / 2 - 60, color: lastTeamColor }]);
                setHistory([...history, { type: 'arrow', id: newId }]);
                setSelectedId(newId);
              }
              setCreatingArrow(null); setTool('pointer');
            }
          }}
        >
          <Layer>
            {zones.map(z => <Rect key={z.id} id={z.id} {...z} fill={z.color} opacity={z.opacity} stroke={selectedId === z.id ? "white" : z.color} strokeWidth={selectedId === z.id ? 2 : 1} draggable={tool === 'pointer'} onDragMove={(e) => setZones(zones.map(item => item.id === z.id ? {...item, x: e.target.x(), y: e.target.y()} : item))} onClick={(e) => { e.cancelBubble = true; setSelectedId(z.id); }} />)}
            {linkSourceId && tool === 'link' && <Line points={[players.find(p => p.id === linkSourceId)?.x || 0, players.find(p => p.id === linkSourceId)?.y || 0, mousePos.x, mousePos.y]} stroke={players.find(p => p.id === linkSourceId)?.team || "#ffffff"} strokeWidth={3} dash={[10, 5]} opacity={0.6} />}
            {links.map(link => {
              const p1 = players.find(p => p.id === link.from), p2 = players.find(p => p.id === link.to);
              if (!p1 || !p2) return null;
              const isSelected = selectedId === link.id;
              return <Line key={link.id} id={link.id} points={[p1.x, p1.y, p2.x, p2.y]} stroke={isSelected ? "white" : link.color} strokeWidth={isSelected ? 8 : 5} dash={[10, 6]} shadowBlur={isSelected ? 15 : 10} shadowColor={isSelected ? "white" : link.color} hitStrokeWidth={30} onClick={(e) => { e.cancelBubble = true; setSelectedId(link.id); setTool('pointer'); }} />;
            })}
            {arrows.map(arrow => renderCurveArrow(arrow, selectedId === arrow.id))}
            {creatingArrow && tool === 'arrow' && <Line points={[creatingArrow.startX, creatingArrow.startY, mousePos.x, mousePos.y]} stroke={lastTeamColor} strokeWidth={4} dash={[5, 5]} opacity={0.6} />}
            {creatingHighlight && tool === 'image' && <Ellipse x={creatingHighlight.x} y={creatingHighlight.y} radiusX={getHighlightPreviewRadius().rx} radiusY={getHighlightPreviewRadius().ry} fill="transparent" stroke="#5eead4" strokeWidth={4} dash={[15, 10]} opacity={0.7} />}
            {players.map(p => {
              const isSelected = selectedId === p.id;
              const pulse = Math.sin(animTime * 0.05) * 0.15 + 0.85;
              return (
                <Group key={p.id} id={p.id} x={p.x} y={p.y} draggable={tool === 'pointer'} onDragMove={(e) => setPlayers(players.map(item => item.id === p.id ? {...item, x: e.target.x(), y: e.target.y()} : item))} onClick={(e) => {
                  e.cancelBubble = true; 
                  if (tool === 'link') {
                    if (!linkSourceId) setLinkSourceId(p.id);
                    else if (linkSourceId !== p.id) {
                      const newId = `L-${Date.now()}`, sourcePlayer = players.find(player => player.id === linkSourceId);
                      setLinks([...links, { id: newId, from: linkSourceId, to: p.id, color: sourcePlayer ? sourcePlayer.team : '#ffffff' }]);
                      setHistory([...history, { type: 'link', id: newId }]); setLinkSourceId(p.id); setSelectedId(newId);
                    }
                  } else setSelectedId(p.id);
                }}>
                  {p.type === 'image_glowing' ? (
                    <Group>
                      <Ellipse radiusX={p.radiusX - 5} radiusY={p.radiusY - 2} fill={p.team} opacity={0.2 * pulse} shadowColor={p.team} shadowBlur={15} />
                      <Ellipse radiusX={p.radiusX} radiusY={p.radiusY} fill="transparent" stroke={p.team} strokeWidth={5} dash={[25, 15]} dashOffset={-animTime * 1.5} shadowColor={p.team} shadowBlur={isSelected ? 15 : 8} opacity={isSelected ? 1 : 0.8} />
                    </Group>
                  ) : (
                    <>
                      <Ellipse radiusX={p.radiusX + 10} radiusY={p.radiusY + 10} fillRadialGradientEndRadius={p.radiusX + 12} fillRadialGradientColorStops={[0, p.team, 1, 'transparent']} opacity={isSelected ? 0.6 : 0.3 * pulse} />
                      <Ellipse radiusX={p.radiusX} radiusY={p.radiusY} fill={p.team} opacity={0.5} stroke={p.team} strokeWidth={1.5} shadowBlur={isSelected ? 10 : 0} shadowColor="white" />
                      <Text x={-20} y={-9} text={p.label} fill="white" fontSize={18} fontStyle="bold" align="center" width={40} shadowBlur={4} shadowColor="black" />
                    </>
                  )}
                </Group>
              );
            })}
            <Transformer ref={trRef} rotateEnabled={false} borderStroke="white" anchorFill="white" />
          </Layer>
        </Stage>
      </div>

      {/* 🌟 속성 패널: 위치 로직 개선 (도형 위로 충분히 띄움) */}
      {selectedPlayer && (
        <div className="absolute z-50 bg-[#1e293b]/98 border border-white/20 rounded-2xl p-4 shadow-2xl backdrop-blur-xl flex flex-col gap-3 animate-in zoom-in-95 shadow-blue-500/20" 
          style={{ 
            left: Math.min(selectedPlayer.x - 70, window.innerWidth - 220), 
            top: Math.max(20, selectedPlayer.y - (selectedPlayer.type === 'basic' ? 220 : 160)) // 🌟 도형 위쪽으로 위치 조정
          }}>
          <div className="flex items-center justify-between border-b border-white/10 pb-2"><span className="text-[10px] font-black text-blue-400 tracking-widest uppercase">Editor</span><button onClick={() => setSelectedId(null)}><X size={16} className="text-slate-400"/></button></div>
          {selectedPlayer.type === 'basic' && <input type="text" value={selectedPlayer.label} onChange={(e) => setPlayers(players.map(p => p.id === selectedId ? {...p, label: e.target.value.toUpperCase()} : p))} className="w-full bg-black/40 border border-white/10 rounded-lg px-3 py-2 text-white text-center font-black text-xl outline-none focus:border-blue-500" maxLength={6} />}
          <div className="grid grid-cols-4 gap-2">{colorOptions.map((opt) => <button key={opt.value} onClick={() => { setPlayers(players.map(p => p.id === selectedId ? {...p, team: opt.value} : p)); setLastTeamColor(opt.value); }} className={`w-9 h-9 rounded-full border-2 transition-all ${selectedPlayer.team === opt.value ? 'border-white scale-110 shadow-lg' : 'opacity-40 hover:opacity-100'}`} style={{ backgroundColor: opt.value }} />)}</div>
          <button onClick={() => { setPlayers(players.filter(p => p.id !== selectedId)); setSelectedId(null); }} className="mt-2 py-2 bg-red-500/20 text-red-500 rounded-xl text-[10px] font-bold hover:bg-red-500 transition-all flex items-center justify-center gap-1"><Trash2 size={12}/> 객체 삭제</button>
        </div>
      )}

      {/* 🌟 화살표/연결선 속성 패널: 위치 개선 (최고점 위로 배치) */}
      {(selectedLink || selectedArrow) && (
        <div className="absolute z-50 bg-[#1e293b]/98 border border-white/20 rounded-2xl p-4 shadow-2xl backdrop-blur-xl flex flex-col gap-3 animate-in zoom-in-95 shadow-amber-500/20" 
          style={{ 
            left: Math.min((selectedLink ? getLinkCenterPos(selectedLink).x : selectedArrow?.controlX) - 70, window.innerWidth - 220), 
            top: Math.max(20, (selectedArrow ? Math.min(selectedArrow.startY, selectedArrow.endY, selectedArrow.controlY) : getLinkCenterPos(selectedLink).y) - 150) // 🌟 최고점보다 더 위로 배치
          }}>
          <div className="flex items-center justify-between border-b border-white/10 pb-2"><span className="text-[10px] font-black text-amber-400 tracking-widest uppercase">{selectedLink ? 'Path Edit' : 'Arrow Edit'}</span><button onClick={() => setSelectedId(null)}><X size={16} className="text-slate-400"/></button></div>
          <div className="flex flex-col gap-2"><label className="text-[10px] text-slate-400 font-bold ml-1 uppercase">Line Color</label>
            <div className="flex gap-2.5 bg-black/20 p-2 rounded-xl">
              {linkColorOptions.map((col) => <button key={col} onClick={() => { if(selectedLink) setLinks(links.map(l => l.id === selectedId ? {...l, color: col} : l)); if(selectedArrow) setArrows(arrows.map(a => a.id === selectedId ? {...a, color: col} : a)); }} style={{ backgroundColor: col }} className={`w-8 h-8 rounded-full border-2 transition-all ${(selectedLink?.color === col || selectedArrow?.color === col) ? 'border-white scale-110 shadow-lg' : 'border-transparent opacity-40 hover:opacity-100'}`} />)}
              <div className="w-[1px] h-8 bg-white/10 mx-1" /><button onClick={() => { if(selectedLink) setLinks(links.filter(l => l.id !== selectedId)); if(selectedArrow) setArrows(arrows.filter(a => a.id !== selectedId)); setSelectedId(null); }} className="w-8 h-8 flex items-center justify-center bg-red-500/20 text-red-500 rounded-full hover:bg-red-500 hover:text-white transition-all"><Trash2 size={16}/></button>
            </div>
          </div>
        </div>
      )}

      {/* 미디어 컨트롤 및 툴바 */}
      {media.type === 'video' && (
        <div className="absolute bottom-[110px] w-[95%] max-w-[950px] flex items-center gap-4 bg-[#0f172a]/90 border border-white/10 rounded-2xl px-6 py-3 z-40 backdrop-blur-xl shadow-lg">
          <span className="text-white text-xs font-mono w-10 text-center">{formatTime(currentTime)}</span>
          <input type="range" min={0} max={duration || 100} value={currentTime} onChange={handleSeek} className="flex-1 h-1.5 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-blue-500" />
          <span className="text-slate-400 text-xs font-mono w-10 text-center">{formatTime(duration)}</span>
        </div>
      )}

      <div className="absolute bottom-4 w-[95%] max-w-[1000px] h-[85px] bg-[#0f172a]/95 border border-white/10 rounded-[2rem] flex items-center justify-between px-8 z-40 backdrop-blur-xl shadow-2xl">
        <div className="flex items-center gap-4 border-r border-white/5 pr-6">
          <button onClick={() => { if(videoRef.current) { isPlaying ? videoRef.current.pause() : videoRef.current.play(); setIsPlaying(!isPlaying); } }} className="w-12 h-12 bg-white text-black rounded-full flex items-center justify-center hover:bg-blue-500 hover:text-white transition-all shadow-xl">{isPlaying ? <Pause size={24} fill="currentColor"/> : <Play size={24} className="ml-1" fill="currentColor"/>}</button>
          <button onClick={() => fileInputRef.current?.click()} className="flex flex-col items-center justify-center text-slate-400 hover:text-emerald-400 transition-colors"><Upload size={20}/><span className="text-[8px] mt-1 font-bold">MEDIA</span></button>
        </div>
        <div className="flex gap-2 bg-white/5 p-1.5 rounded-[1.5rem] border border-white/5 overflow-x-auto no-scrollbar">
          <ToolBtn id="pointer" icon={<MousePointer2 size={20}/>} label="SELECT" active={tool === 'pointer'} onClick={setTool} />
          <ToolBtn id="circle" icon={<CircleIcon size={20}/>} label="PLAYER" active={tool === 'circle'} onClick={setTool} />
          <ToolBtn id="image" icon={<ImageIcon size={20}/>} label="HIGHLIGHT" active={tool === 'image'} onClick={setTool} />
          <ToolBtn id="zone" icon={<Square size={20}/>} label="ZONE" active={tool === 'zone'} onClick={setTool} />
          <div className="w-[1px] h-8 bg-white/10 mx-1 self-center" />
          <ToolBtn id="link" icon={<LinkIcon size={20}/>} label="CONNECT" active={tool === 'link'} onClick={(id: string) => { setTool(id); setLinkSourceId(null); }} />
          {/* 🌟 아이콘을 Spline(곡선)으로 변경 */}
          <ToolBtn id="arrow" icon={<Spline size={22}/>} label="CURVE" active={tool === 'arrow'} onClick={setTool} />
        </div>
        <div className="flex items-center gap-4 border-l border-white/5 pl-6">
          <button onClick={() => setShowSaveModal(true)} className="flex flex-col items-center justify-center text-slate-400 hover:text-amber-400 transition-colors"><Save size={20}/><span className="text-[8px] mt-1 font-bold">SAVE</span></button>
          <button onClick={() => setShowPresetModal(true)} className="flex flex-col items-center justify-center text-slate-400 hover:text-blue-400 transition-colors"><FolderOpen size={20}/><span className="text-[8px] mt-1 font-bold">LIST</span></button>
        </div>
        <div className="flex gap-2"><button onClick={handleUndo} className="p-2 text-slate-500 hover:text-white transition-all"><Undo2 size={22}/></button><button onClick={handleClearAll} className="p-2 text-slate-500 hover:text-red-500 transition-all"><Trash2 size={22}/></button></div>
      </div>

      {/* 모달 창 (기존과 동일) */}
      {showSaveModal && (
        <div className="absolute inset-0 z-[100] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
          <div className="bg-[#1e293b] w-80 rounded-[2rem] p-8 border border-white/10 shadow-2xl text-center text-white">
            <h3 className="font-bold text-xl mb-6 text-white">전술 저장</h3>
            <input autoFocus type="text" value={tempPresetName} onChange={(e) => setTempPresetName(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && confirmSaveTactics()} placeholder="이름 입력" className="w-full bg-black/40 border border-white/10 rounded-2xl px-4 py-3 text-center outline-none mb-8 focus:border-blue-500 text-white" />
            <div className="flex gap-3"><button onClick={() => setShowSaveModal(false)} className="flex-1 text-slate-400 font-bold">취소</button><button onClick={confirmSaveTactics} className="flex-1 bg-blue-600 text-white py-3 rounded-2xl font-bold">확인</button></div>
          </div>
        </div>
      )}

      {showPresetModal && (
        <div className="absolute inset-0 z-[100] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 text-white">
          <div className="bg-[#1e293b] w-full max-w-sm rounded-[2rem] border border-white/10 shadow-2xl overflow-hidden max-h-[70vh] flex flex-col">
            <div className="p-6 border-b border-white/10 flex justify-between items-center bg-black/20 font-black tracking-tight text-white">라이브러리<button onClick={() => setShowPresetModal(false)}><X size={18}/></button></div>
            <div className="p-4 overflow-y-auto flex flex-col gap-3">
              {presets.length === 0 ? <div className="text-slate-500 text-center py-20 italic">저장된 데이터 없음</div> : presets.map(p => (
                <div key={p.id} className="flex items-center justify-between bg-white/5 p-5 rounded-2xl group cursor-pointer hover:bg-blue-500/20 transition-all shadow-sm" onClick={() => loadTactics(p)}>
                  <div><div className="font-bold text-lg text-white">{p.name}</div><div className="text-[10px] text-slate-500 mt-1 uppercase font-mono">{p.date}</div></div>
                  <button onClick={(e) => { e.stopPropagation(); deletePreset(p.id); }} className="text-slate-600 hover:text-red-500 opacity-0 group-hover:opacity-100 p-2"><Trash2 size={20}/></button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function ToolBtn({ id, icon, label, active, onClick }: any) {
  return (
    <button onClick={() => onClick(id)} className={`w-[70px] h-[70px] rounded-2xl flex flex-col items-center justify-center transition-all ${active ? 'bg-blue-600 text-white shadow-xl scale-110 z-10' : 'text-slate-500 hover:text-slate-200 hover:bg-white/5'}`}>
      {icon}<span className="text-[8px] mt-2 font-black tracking-tighter">{label}</span>
    </button>
  );
}
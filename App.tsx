
import React, { useState, useEffect, useRef } from 'react';
import { Player, GamePhase, TileType, ZoneType, Node, HexTile, Edge, ZONE_COSTS, Question, MysteryEvent } from './types';
import { generateHexBoard, PLAYER_COLORS, SUBJECTS, AVATARS, pixelToHex } from './constants';
import { Button, Modal, Card } from './components/UI';
import { MotorChallenge, MemoryChallenge, LogicChallenge, CreativityChallenge } from './components/Challenges';
import { fetchQuestion, fetchMysteryEvent, fetchAICommentary, fetchExplanation } from './services/geminiService';

interface SavedGame {
  id: string;
  saveName: string;
  date: string;
  players: Player[];
  currentPlayerIndex: number;
  boardData: { nodes: Node[], edges: Edge[], tiles: HexTile[] };
  tempCenters: any[];
  corePosition: any;
}

const DiceDots: React.FC<{ value: number }> = ({ value }) => {
  const dotMap: Record<number, number[]> = {
    1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8],
  };
  const dots = dotMap[value] || [4];
  return (
    <div className="grid grid-cols-3 grid-rows-3 gap-0.5 w-full h-full p-3 pointer-events-none">
      {[...Array(9)].map((_, i) => (
        <div key={i} className="flex items-center justify-center">
          {dots.includes(i) && <div className="w-2 h-2 bg-slate-900 rounded-full shadow-inner" />}
        </div>
      ))}
    </div>
  );
};

const getZoneIcon = (zone: ZoneType | 'CORE') => {
  if (zone === ZoneType.CRITICAL_THINKING) return '🧠';
  if (zone === ZoneType.MEMORY) return '👁️';
  if (zone === ZoneType.CREATIVITY) return '🎨';
  if (zone === ZoneType.MOTOR) return '⚡';
  if (zone === 'CORE') return '🎲';
  return '';
};

const getZoneColor = (zone: ZoneType | 'CORE') => {
  if (zone === ZoneType.CRITICAL_THINKING) return '#6366f1'; 
  if (zone === ZoneType.MEMORY) return '#3b82f6';
  if (zone === ZoneType.CREATIVITY) return '#f59e0b';
  if (zone === ZoneType.MOTOR) return '#ef4444';
  if (zone === 'CORE') return '#1e293b';
  return '#1e293b';
};

const App: React.FC = () => {
  const [phase, setPhase] = useState<GamePhase>('START');
  const [boardData, setBoardData] = useState(() => generateHexBoard());
  const [players, setPlayers] = useState<Player[]>([]);
  const [numPlayers, setNumPlayers] = useState(2);
  const [setupNames, setSetupNames] = useState<string[]>(['Alfa', 'Beta', 'Gama', 'Delta']);
  const [setupAvatars, setSetupAvatars] = useState<string[]>(['🚀', '🤖', '👾', '🧬']);
  
  const [currentPlayerIndex, setCurrentPlayerIndex] = useState(0);
  const [diceResult, setDiceResult] = useState(0);
  const [stepsRemaining, setStepsRemaining] = useState(0);
  const [activeQuestion, setActiveQuestion] = useState<Question | null>(null);
  const [activeMystery, setActiveMystery] = useState<MysteryEvent | null>(null);
  const [answerInput, setAnswerInput] = useState('');
  const [challengeType, setChallengeType] = useState<ZoneType | null>(null);
  const [showChallengeGame, setShowChallengeGame] = useState(false);
  const [loading, setLoading] = useState(false);
  const [isRolling, setIsRolling] = useState(false);
  const [aiCommentary, setAiCommentary] = useState<string>('');
  const [particles, setParticles] = useState<{ id: number; text: string; color: string }[]>([]);
  const [questionFeedback, setQuestionFeedback] = useState<{ isCorrect: boolean; explanation: string; correctAnswer: string } | null>(null);
  const [availableChoices, setAvailableChoices] = useState<string[]>([]);
  const [isPaused, setIsPaused] = useState(false);
  const [savedGames, setSavedGames] = useState<SavedGame[]>([]);
  const [showLoadMenu, setShowLoadMenu] = useState(false);
  const [showSaveAlert, setShowSaveAlert] = useState(false);

  const [tempCenters, setTempCenters] = useState<{x: number, y: number, zone: any, q: number, r: number}[]>([]);
  const [selectedZoneType, setSelectedZoneType] = useState<ZoneType>(ZoneType.CRITICAL_THINKING);
  const [hoverPos, setHoverPos] = useState({ x: 0, y: 0, q: 0, r: 0 });
  const [corePlaced, setCorePlaced] = useState(false);
  const [corePosition, setCorePosition] = useState({ x: 0, y: 0, q: 0, r: 0 });

  const [viewState, setViewState] = useState({ x: 0, y: 0, scale: 0.6 });
  const [isDragging, setIsDragging] = useState(false);
  const [isCinematic, setIsCinematic] = useState(false);
  const dragStart = useRef({ x: 0, y: 0 });
  const viewStart = useRef({ x: 0, y: 0 });

  const currentPlayer = players[currentPlayerIndex];

  useEffect(() => {
    const rawSaves = localStorage.getItem('ZD_DOMINATION_DATA');
    if (rawSaves) setSavedGames(JSON.parse(rawSaves));
  }, []);

  const spawnJuice = (text: string, color: string) => {
    const id = Date.now() + Math.random();
    setParticles(prev => [...prev, { id, text, color }]);
    setTimeout(() => setParticles(prev => prev.filter(p => p.id !== id)), 2000);
  };

  const cinematicSweep = async (board: { tiles: HexTile[] }, targetPlayerNodeId: string) => {
    setIsCinematic(true);
    setViewState({ x: 0, y: 0, scale: 0.25 });
    await new Promise(r => setTimeout(r, 600));

    for (const tile of board.tiles) {
      if (tile.zone === 'CORE') continue;
      setViewState(prev => ({
        ...prev,
        x: -tile.center.x * 0.45,
        y: -tile.center.y * 0.45,
        scale: 0.45
      }));
      await new Promise(r => setTimeout(r, 400));
    }

    const node = boardData.nodes.find(n => n.id === targetPlayerNodeId);
    if (node) {
      setViewState({ x: -node.x * 0.75, y: -node.y * 0.75, scale: 0.75 });
    }
    await new Promise(r => setTimeout(r, 800));
    setIsCinematic(false);
  };

  const handleSaveGame = () => {
    if (players.length === 0) return;
    const name = prompt("🛸 NOMBRE DE LA MISIÓN:", `Misión ${new Date().toLocaleDateString()}`);
    if (!name || name.trim() === "") return;

    const gameState: SavedGame = {
      id: `ZD-${Date.now()}`,
      saveName: name,
      date: new Date().toLocaleString(),
      players: JSON.parse(JSON.stringify(players)),
      currentPlayerIndex,
      boardData,
      tempCenters,
      corePosition
    };

    try {
      const existingSaves = JSON.parse(localStorage.getItem('ZD_DOMINATION_DATA') || '[]');
      const updated = [gameState, ...existingSaves].slice(0, 10);
      setSavedGames(updated);
      localStorage.setItem('ZD_DOMINATION_DATA', JSON.stringify(updated));
      setShowSaveAlert(true);
      setTimeout(() => setShowSaveAlert(false), 2500);
      setIsPaused(false);
    } catch (err) {
      alert("❌ Error: No se pudo guardar la misión.");
    }
  };

  const loadGame = (save: SavedGame) => {
    setBoardData(save.boardData);
    setPlayers(save.players);
    setCurrentPlayerIndex(save.currentPlayerIndex);
    setTempCenters(save.tempCenters);
    setCorePosition(save.corePosition);
    setCorePlaced(true);
    setShowLoadMenu(false);
    setPhase('BOARD');
    setTimeout(() => cinematicSweep(save.boardData, save.players[save.currentPlayerIndex].currentNodeId), 100);
  };

  const startEditorPhase = () => {
    const initialPlayers: Player[] = Array.from({ length: numPlayers }, (_, i) => ({
      id: i,
      name: setupNames[i] || `Piloto ${i + 1}`,
      avatar: setupAvatars[i],
      color: PLAYER_COLORS[i],
      currentNodeId: '', 
      previousNodeId: null,
      zonePoints: 0,
      conqueredZones: [],
      inventory: [],
    }));
    setPlayers(initialPlayers);
    setTempCenters([]);
    setCorePlaced(false);
    setPhase('MAP_EDITOR');
  };

  const handleGridClick = () => {
    if (phase !== 'MAP_EDITOR') return;
    const zone = !corePlaced ? 'CORE' : selectedZoneType;
    if (tempCenters.some(h => h.q === hoverPos.q && h.r === hoverPos.r)) return;
    
    if (zone === 'CORE') {
      setTempCenters([{ ...hoverPos, zone: 'CORE' }]);
      setCorePlaced(true);
      setCorePosition(hoverPos);
    } else {
      setTempCenters(prev => [...prev, { ...hoverPos, zone }]);
    }
    spawnJuice(zone === 'CORE' ? "CORE ESTABLECIDO" : "+ZONA", getZoneColor(zone));
  };

  const finalizeMap = () => {
    if (!corePlaced) return alert("Coloca el Dado Central primero.");
    if (tempCenters.length < 5) return alert("Añade al menos una zona de cada tipo.");
    
    setLoading(true);
    const newBoard = generateHexBoard(tempCenters);
    const startNode = newBoard.nodes.find(n => n.type === TileType.START)!;
    setBoardData(newBoard);
    setPlayers(prev => prev.map(p => ({ ...p, currentNodeId: startNode.id })));
    setTimeout(() => {
      setLoading(false);
      setPhase('BOARD');
      cinematicSweep(newBoard, startNode.id);
    }, 1200);
  };

  const handlePointerDown = (e: React.PointerEvent) => {
    if (isCinematic) return;
    setIsDragging(true);
    dragStart.current = { x: e.clientX, y: e.clientY };
    viewStart.current = { x: viewState.x, y: viewState.y };
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!isDragging || isCinematic) return;
    const dx = e.clientX - dragStart.current.x;
    const dy = e.clientY - dragStart.current.y;
    setViewState(v => ({ ...v, x: viewStart.current.x + dx, y: viewStart.current.y + dy }));
  };

  const rollDice = async () => {
    if (stepsRemaining > 0 || isRolling || activeQuestion || activeMystery || challengeType || isPaused || isCinematic) return;
    setIsRolling(true);
    const result = Math.floor(Math.random() * 6) + 1;
    setTimeout(() => {
      setDiceResult(result);
      setIsRolling(false);
      setStepsRemaining(result);
      processMovement(currentPlayer.currentNodeId, result);
      fetchAICommentary(currentPlayer.name, result).then(setAiCommentary);
    }, 800);
  };

  const processMovement = (currentId: string, remaining: number) => {
    if (remaining <= 0) {
      resolveLanding();
      return;
    }
    const node = boardData.nodes.find(n => n.id === currentId)!;
    const neighbors = boardData.edges
      .filter(e => e.from === currentId || e.to === currentId)
      .map(e => e.from === currentId ? e.to : e.from);

    if (node.isCorner || node.type === TileType.CONQUEST_CENTER || node.type === TileType.START) {
      const choices = neighbors.filter(id => id !== (currentPlayer?.previousNodeId || ''));
      if (choices.length > 1) {
        setAvailableChoices(neighbors); 
        return;
      }
    }
    const nextId = neighbors.find(id => id !== (currentPlayer?.previousNodeId || '')) || neighbors[0];
    if (nextId) executeStep(nextId, remaining);
  };

  const executeStep = (targetId: string, currentRemaining: number) => {
    setAvailableChoices([]);
    const nextSteps = currentRemaining - 1;
    setPlayers(prev => prev.map((p, idx) => idx === currentPlayerIndex ? { ...p, previousNodeId: p.currentNodeId, currentNodeId: targetId } : p));
    setStepsRemaining(nextSteps);
    const node = boardData.nodes.find(n => n.id === targetId);
    if (node) setViewState(v => ({ ...v, x: -node.x * v.scale, y: -node.y * v.scale }));
    setTimeout(() => processMovement(targetId, nextSteps), 500);
  };

  const resolveLanding = async () => {
    const node = boardData.nodes.find(n => n.id === (currentPlayer?.currentNodeId || ''))!;
    if (!node) return;
    if (node.type === TileType.CONQUEST_CENTER) {
      const zone = node.zone as ZoneType;
      const cost = ZONE_COSTS[zone] || 0;
      if (node.zone === 'CORE') { setTimeout(nextTurn, 1000); return; }
      if (currentPlayer.conqueredZones.includes(zone)) { spawnJuice("ZONA DOMINADA", '#6366f1'); setTimeout(nextTurn, 1000); return; }
      if (currentPlayer.zonePoints >= cost) { 
        setChallengeType(zone); 
      } 
      else { spawnJuice(`FALTAN ${cost - currentPlayer.zonePoints} PTS`, '#ef4444'); setTimeout(nextTurn, 1200); }
    } else if (node.type === TileType.SUBJECT) {
      setLoading(true);
      const question = await fetchQuestion(SUBJECTS[Math.floor(Math.random() * SUBJECTS.length)]);
      setActiveQuestion(question);
      setLoading(false);
    } else if (node.type === TileType.MYSTERY) {
      setLoading(true);
      const event = await fetchMysteryEvent();
      setActiveMystery(event);
      setLoading(false);
    } else if (node.type === TileType.BONUS) {
      spawnJuice("+1 PTO", '#f59e0b');
      setPlayers(prev => prev.map((p, i) => i === currentPlayerIndex ? { ...p, zonePoints: p.zonePoints + 1 } : p));
      setTimeout(nextTurn, 1000);
    } else {
      setTimeout(nextTurn, 800);
    }
  };

  const nextTurn = () => {
    setCurrentPlayerIndex(prev => (prev + 1) % players.length);
    setAiCommentary(''); setQuestionFeedback(null); setDiceResult(0); setStepsRemaining(0);
    setAvailableChoices([]); setActiveQuestion(null); setActiveMystery(null); 
    setChallengeType(null); setShowChallengeGame(false); setPhase('BOARD');
  };

  const submitAnswer = async () => {
    if (!activeQuestion) return;
    const isCorrect = answerInput.toLowerCase().trim() === activeQuestion.answer.toLowerCase().trim();
    if (isCorrect) {
      spawnJuice("+2 PUNTOS", '#4f46e5');
      setPlayers(prev => prev.map((p, i) => i === currentPlayerIndex ? { ...p, zonePoints: p.zonePoints + 2 } : p));
      setQuestionFeedback({ isCorrect: true, explanation: "¡Éxito!", correctAnswer: activeQuestion.answer });
    } else {
      setLoading(true);
      const explanation = await fetchExplanation(activeQuestion.question, activeQuestion.answer);
      setQuestionFeedback({ isCorrect: false, explanation, correctAnswer: activeQuestion.answer });
      setLoading(false);
    }
    setAnswerInput('');
  };

  const completeChallenge = () => {
    const updatedZones = [...currentPlayer.conqueredZones, challengeType!];
    const cost = ZONE_COSTS[challengeType!] || 0;
    setPlayers(prev => prev.map((p, i) => i === currentPlayerIndex ? { ...p, conqueredZones: updatedZones, zonePoints: Math.max(0, p.zonePoints - cost) } : p));
    spawnJuice("ZONA CONQUISTADA", '#4ade80');
    setChallengeType(null);
    setShowChallengeGame(false);
    if (updatedZones.length >= 4) setPhase('WIN_SCREEN'); else nextTurn();
  };

  // --- RENDERS DE FASES ---

  if (phase === 'START') {
    return (
      <div className="fixed inset-0 z-[3000] flex items-center justify-center bg-[#020617] p-6">
        <div className="w-full max-w-[280px] bg-slate-900 border border-white/10 p-8 rounded-[2rem] shadow-2xl flex flex-col items-center animate-in zoom-in duration-300">
          <h1 className="text-xl font-black text-white mb-8 tracking-widest uppercase italic text-center leading-none">
            ZONE <span className="text-indigo-500 block">DOMINATION</span>
          </h1>
          <div className="flex flex-col gap-3 w-full">
            <button onClick={() => setPhase('SETUP')} className="h-14 w-full bg-indigo-600 text-white rounded-2xl font-black text-xs uppercase tracking-widest shadow-lg shadow-indigo-900/40 active:scale-95 transition-all border-b-4 border-indigo-800">
              NUEVA PARTIDA
            </button>
            <button onClick={() => setShowLoadMenu(true)} className="h-14 w-full bg-slate-800 text-slate-200 rounded-2xl font-black text-xs uppercase tracking-widest border border-white/5 active:bg-slate-700 active:scale-95 transition-all">
              REANUDAR
            </button>
          </div>
        </div>

        {showLoadMenu && (
          <div className="fixed inset-0 z-[4000] bg-black/95 backdrop-blur-xl flex items-center justify-center p-6">
            <div className="bg-slate-900 border border-indigo-500/30 p-8 rounded-[2.5rem] w-full max-w-sm max-h-[70vh] flex flex-col shadow-2xl animate-in zoom-in duration-300">
              <div className="flex justify-between items-center mb-6">
                <h2 className="text-xl font-black text-white uppercase italic tracking-tighter">REANUDAR</h2>
                <button onClick={() => setShowLoadMenu(false)} className="text-slate-500 text-2xl">×</button>
              </div>
              <div className="flex-1 overflow-y-auto custom-scrollbar pr-2 space-y-3">
                {savedGames.length > 0 ? savedGames.map(save => (
                  <div key={save.id} onClick={() => loadGame(save)} className="p-4 bg-slate-950/50 rounded-2xl border border-white/5 hover:border-indigo-500 cursor-pointer group transition-all">
                    <div className="font-black text-indigo-300 text-xs uppercase truncate">{save.saveName}</div>
                    <div className="text-[10px] text-slate-500 mt-1">{save.date}</div>
                  </div>
                )) : <div className="text-center text-slate-600 italic py-10">Sin misiones registradas.</div>}
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  if (phase === 'SETUP') {
    return (
      <div className="fixed inset-0 z-[3000] flex items-center justify-center bg-[#020617] p-4">
        <div className="w-full max-w-[300px] bg-slate-900 border border-white/10 p-5 rounded-[2rem] shadow-2xl flex flex-col">
          <h2 className="text-sm font-black text-center text-indigo-400 mb-6 uppercase tracking-widest italic">Configurar Pilotos</h2>
          
          <div className="flex items-center justify-between bg-slate-800/50 p-3 rounded-2xl mb-4 border border-white/5">
            <span className="text-[10px] font-bold text-slate-400 uppercase">Cantidad</span>
            <div className="flex items-center gap-4">
              <button onClick={() => setNumPlayers(Math.max(2, numPlayers - 1))} className="w-8 h-8 bg-slate-700 rounded-lg text-white font-bold">-</button>
              <span className="text-lg font-black text-white">{numPlayers}</span>
              <button onClick={() => setNumPlayers(Math.min(4, numPlayers + 1))} className="w-8 h-8 bg-indigo-600 rounded-lg text-white font-bold">+</button>
            </div>
          </div>

          <div className="space-y-2 mb-6 max-h-[220px] overflow-y-auto pr-1 custom-scrollbar">
            {Array.from({ length: numPlayers }).map((_, i) => (
              <div key={i} className="flex items-center gap-3 bg-white/5 p-2 rounded-xl border border-white/5">
                <select value={setupAvatars[i]} onChange={(e) => { const n = [...setupAvatars]; n[i] = e.target.value; setSetupAvatars(n); }} className="w-10 h-10 bg-indigo-500/10 rounded-full text-xl flex items-center justify-center outline-none cursor-pointer appearance-none text-center">
                  {AVATARS.map(a => <option key={a} value={a}>{a}</option>)}
                </select>
                <input 
                  className="bg-transparent text-sm text-white font-bold outline-none w-full border-b border-slate-700 focus:border-indigo-500 py-1"
                  placeholder={`Piloto ${i + 1}`}
                  value={setupNames[i]}
                  onChange={(e) => { const n = [...setupNames]; n[i] = e.target.value; setSetupNames(n); }}
                />
              </div>
            ))}
          </div>

          <button onClick={startEditorPhase} className="w-full py-4 bg-indigo-600 text-white rounded-2xl font-black text-[10px] uppercase tracking-[0.2em] shadow-lg shadow-indigo-900/40 active:scale-95 border-b-4 border-indigo-800">
            CONTINUAR AL EDITOR ➜
          </button>
        </div>
      </div>
    );
  }

  if (phase === 'MAP_EDITOR') {
    return (
      <div className="fixed inset-0 bg-[#020617] z-[4000] flex flex-col overflow-hidden">
        {/* HUD SUPERIOR DEL EDITOR */}
        <div className="bg-indigo-600 p-4 border-b border-indigo-500 shadow-xl text-center">
          <p className="text-[10px] font-black text-white uppercase tracking-[0.2em] mb-1">
            {!corePlaced ? "🎯 PASO 1: COLOCA EL DADO CENTRAL" : "🚀 PASO 2: DISEÑA TUS ZONAS"}
          </p>
          <p className="text-[9px] text-indigo-200 font-bold italic opacity-80">
            Toca en cualquier parte del espacio para posicionar
          </p>
        </div>

        {/* ÁREA DE GRID (TOUCH AREA) */}
        <div className="flex-1 relative overflow-hidden bg-slate-950" 
             onPointerMove={(e) => {
               const rect = e.currentTarget.getBoundingClientRect();
               setHoverPos(pixelToHex(e.clientX - rect.left - rect.width / 2, e.clientY - rect.top - rect.height / 2));
             }}
             onClick={handleGridClick}>
          
          <div className="absolute inset-0 opacity-10 pointer-events-none" 
            style={{ backgroundImage: `radial-gradient(circle, #4f46e5 1px, transparent 1px)`, backgroundSize: '40px 40px' }} 
          />
          
          {/* SOMBRA GUÍA */}
          <div className="absolute w-[120px] h-[120px] bg-white/10 border-2 border-dashed border-white/30 transition-all duration-150 ease-out pointer-events-none hex-shape shadow-[0_0_30px_rgba(255,255,255,0.1)]"
            style={{ 
              left: `calc(50% + ${hoverPos.x}px)`, top: `calc(50% + ${hoverPos.y}px)`, 
              transform: 'translate(-50%, -50%)',
              backgroundColor: !corePlaced ? 'rgba(255,255,255,0.1)' : `${getZoneColor(selectedZoneType)}33`
            }}>
            <span className="text-3xl opacity-40">{!corePlaced ? '🎲' : getZoneIcon(selectedZoneType)}</span>
          </div>

          {/* RENDER DE ZONAS COLOCADAS */}
          {tempCenters.map((tile, i) => (
            <div key={i} className={`absolute w-[120px] h-[120px] flex flex-col items-center justify-center shadow-2xl animate-in zoom-in-50 duration-300 hex-shape border-2 border-white/20 ${tile.zone === 'CORE' ? 'z-50 bg-slate-800' : ''}`}
              style={{ left: `calc(50% + ${tile.x}px)`, top: `calc(50% + ${tile.y}px)`, transform: 'translate(-50%, -50%)', backgroundColor: tile.zone === 'CORE' ? '#1e293b' : getZoneColor(tile.zone) }}>
              {tile.zone === 'CORE' ? <div className="w-14 h-14 bg-white rounded-xl flex items-center justify-center shadow-inner"><span className="text-3xl">🎲</span></div> : <><span className="text-3xl drop-shadow-md">{getZoneIcon(tile.zone)}</span><span className="text-[8px] font-black text-white uppercase mt-1">{tile.zone}</span></>}
            </div>
          ))}
        </div>

        {/* BARRA INFERIOR DEL EDITOR */}
        <div className="bg-slate-900 p-5 border-t border-white/10 flex flex-col gap-4 shadow-2xl">
          <div className="flex justify-between items-center px-2">
            <span className="text-[10px] font-black text-slate-500 uppercase tracking-widest">MAPA: {tempCenters.length} SECTORES</span>
            {corePlaced && tempCenters.length >= 5 && (
              <button onClick={finalizeMap} className="bg-green-600 px-8 py-3 rounded-full text-[10px] font-black text-white uppercase tracking-[0.2em] shadow-lg shadow-green-900/40 animate-bounce border-b-4 border-green-800">
                ¡COMENZAR MISIÓN! 🚀
              </button>
            )}
          </div>

          <div className={`flex justify-around items-center transition-opacity ${!corePlaced ? 'opacity-20 pointer-events-none' : 'opacity-100'}`}>
            {Object.values(ZoneType).map(z => (
              <button key={z} onClick={() => setSelectedZoneType(z)} className={`p-3 rounded-2xl transition-all border-2 ${selectedZoneType === z ? 'bg-indigo-600 border-indigo-300 scale-110 shadow-lg' : 'bg-slate-800 border-transparent opacity-60'}`}>
                <span className="text-2xl">{getZoneIcon(z)}</span>
              </button>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // --- FASE DE TABLERO PRINCIPAL ---

  return (
    <div className="min-h-screen bg-slate-950 flex flex-col relative overflow-hidden perspective-2000">
      <div className="starfield" />
      
      {/* HUD DE CONTROL */}
      <div className="fixed top-0 left-0 w-full p-4 flex justify-between items-center z-[1000] pointer-events-none">
        <div className="flex gap-2 pointer-events-auto">
          <button onClick={() => setIsPaused(true)} className="bg-slate-900/90 p-3 rounded-2xl border border-white/10 text-xl shadow-xl">⏸️</button>
          <button onClick={handleSaveGame} className="bg-indigo-600 px-5 py-3 rounded-2xl border border-white/20 font-black text-[9px] uppercase tracking-widest text-white shadow-2xl shadow-indigo-600/20 active:scale-95">💾 GUARDAR</button>
        </div>
        <div className="pointer-events-auto">
          <button onClick={() => setPhase('START')} className="bg-rose-600/80 px-5 py-3 rounded-2xl border border-white/10 font-black text-[9px] uppercase tracking-widest text-white active:scale-95">🚪 SALIR</button>
        </div>
      </div>

      <header className="p-4 pt-20 glass-card border-b border-white/10 flex justify-between items-center z-[110] relative">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-xl flex items-center justify-center text-3xl shadow-2xl border-2 border-white/20" style={{ backgroundColor: currentPlayer?.color || '#000' }}>{currentPlayer?.avatar || '🛸'}</div>
          <div><h2 className="text-sm font-black text-white uppercase italic">{currentPlayer?.name || '---'}</h2><p className="text-indigo-400 text-[9px] font-black tracking-widest uppercase">ENERGÍA: {currentPlayer?.zonePoints || 0}</p></div>
        </div>
        <div className="flex gap-1.5">
          {Object.values(ZoneType).map(zone => {
            const owner = players.find(p => p.conqueredZones.includes(zone));
            return (
              <div key={zone} className={`w-9 h-9 rounded-lg flex items-center justify-center border-2 transition-all ${owner ? 'border-indigo-400 shadow-xl' : 'border-slate-700 opacity-20'}`} style={{ backgroundColor: owner ? owner.color : 'transparent' }}>
                <span className="text-xl">{getZoneIcon(zone)}</span>
              </div>
            );
          })}
        </div>
      </header>

      <main className="flex-1 relative flex items-center justify-center overflow-hidden touch-none"
        onPointerDown={handlePointerDown} onPointerMove={handlePointerMove} onPointerUp={() => setIsDragging(false)} onPointerLeave={() => setIsDragging(false)}>
        
        <div className="board-container relative w-full h-full flex items-center justify-center transition-smooth"
          style={{ transform: `translate3d(${viewState.x}px, ${viewState.y}px, 0) scale(${viewState.scale})` }}>
          
          <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-0 h-0">
            {/* EL DADO CENTRAL */}
            <div className="absolute z-[300] dice-levitation" style={{ left: corePosition.x, top: corePosition.y }}>
              <div className="flex flex-col items-center gap-3">
                <div onClick={rollDice} className={`dice-body ${isRolling ? 'dice-rolling' : ''}`}><DiceDots value={isRolling ? Math.floor(Math.random() * 6) + 1 : (diceResult || 1)} /></div>
                {!isRolling && stepsRemaining === 0 && !activeQuestion && !activeMystery && !challengeType && !isPaused && !isCinematic && (
                  <div className="bg-indigo-600 text-white text-[8px] font-black px-4 py-1.5 rounded-full animate-bounce uppercase tracking-[0.2em] border border-white/20 shadow-2xl whitespace-nowrap">LANZAR</div>
                )}
              </div>
            </div>

            <svg viewBox="-2000 -2000 4000 4000" className="w-[4000px] h-[4000px] overflow-visible pointer-events-none absolute left-0 top-0 -translate-x-1/2 -translate-y-1/2 z-[100]">
              {boardData.tiles.map((tile, i) => (
                <g key={tile.id} transform={`translate(${tile.center.x}, ${tile.center.y})`} className="tile-construction" style={{ animationDelay: `${i * 0.15}s` }}>
                  <polygon points="150,0 75,129.9 -75,129.9 -150,0 -75,-129.9 75,-129.9" className="stroke-white/10" strokeWidth="3" style={{ fill: players.find(p => p.conqueredZones.includes(tile.zone as ZoneType)) ? `${players.find(p => p.conqueredZones.includes(tile.zone as ZoneType))?.color}33` : 'rgba(15, 23, 42, 0.95)' }} />
                </g>
              ))}
              {boardData.edges.map((edge, i) => {
                const n1 = boardData.nodes.find(n => n.id === edge.from)!;
                const n2 = boardData.nodes.find(n => n.id === edge.to)!;
                return <line key={i} x1={n1.x} y1={n1.y} x2={n2.x} y2={n2.y} className="stroke-white/5" strokeWidth="4" strokeDasharray="10 5" />;
              })}
              {boardData.nodes.map(node => (
                <g key={node.id}>
                  {currentPlayer?.currentNodeId === node.id && <circle cx={node.x} cy={node.y} r="60" className="fill-indigo-500/20 animate-pulse blur-2xl" />}
                  <circle cx={node.x} cy={node.y} r={node.type === TileType.CONQUEST_CENTER ? 40 : 10} className={`${currentPlayer?.currentNodeId === node.id ? 'fill-white stroke-indigo-500 stroke-[5px]' : 'fill-slate-800/80 stroke-white/5'} transition-all`} />
                  <text x={node.x} y={node.y + 5} textAnchor="middle" className="text-[14px] fill-white font-black pointer-events-none drop-shadow-md">{node.type === TileType.SUBJECT ? '?' : node.type === TileType.MYSTERY ? '🌀' : node.type === TileType.BONUS ? '⭐' : ''}</text>
                </g>
              ))}
            </svg>

            {/* HUD DINÁMICO DE ZONAS */}
            {boardData.tiles.map(tile => {
              if (tile.zone === 'CORE') return null;
              const zone = tile.zone as ZoneType;
              const cost = ZONE_COSTS[zone] || 0;
              const points = currentPlayer?.zonePoints || 0;
              const canConquer = points >= cost;
              const owner = players.find(p => p.conqueredZones.includes(zone));

              return (
                <div key={`hud-${tile.id}`} className="absolute z-[150] pointer-events-none flex flex-col items-center" style={{ left: tile.center.x, top: tile.center.y, transform: 'translate(-50%, -50%)' }}>
                   {canConquer && !owner && <div className="beam-effect" />}
                   <div className="w-16 h-16 rounded-full border-4 flex flex-col items-center justify-center transition-all shadow-2xl" 
                        style={{ borderColor: owner ? '#4ade80' : (canConquer ? '#4ade80' : '#1e293b'), backgroundColor: owner ? `${owner.color}33` : 'rgba(15, 23, 42, 0.8)' }}>
                     <span className="text-2xl drop-shadow-lg">{getZoneIcon(zone)}</span>
                   </div>
                   <div className="mt-3 bg-black/80 backdrop-blur-md px-2 py-1 rounded-full border border-white/10 flex flex-col items-center shadow-xl min-w-[80px]">
                      <span className="text-[7px] font-black text-indigo-400 uppercase tracking-widest whitespace-nowrap leading-none mb-1">{zone.toUpperCase()}</span>
                      <div className="flex items-center gap-1.5">
                        <span className={`text-[9px] font-bold ${canConquer ? 'text-green-400' : 'text-slate-400'}`}>{points} / {cost}</span>
                        <div className={`w-1.5 h-1.5 rounded-full ${owner ? 'bg-indigo-500' : (canConquer ? 'bg-green-400 animate-pulse' : 'bg-rose-500 opacity-40')}`} />
                      </div>
                   </div>
                </div>
              );
            })}

            {/* AVATARES - Prioridad Z-Index Moderada */}
            {players.map((p, idx) => {
              const node = boardData.nodes.find(n => n.id === p.currentNodeId);
              if (!node) return null;
              const isTurn = idx === currentPlayerIndex;
              const isChoosing = availableChoices.length > 0 && isTurn;
              return (
                <div key={`p-${p.id}`} className={`absolute transition-all duration-700 pointer-events-none ${isChoosing ? 'z-[400] opacity-70' : 'z-[500] opacity-100'}`}
                  style={{ left: `${node.x}px`, top: `${node.y}px`, width: isTurn ? '100px' : '48px', height: isTurn ? '100px' : '48px', transform: 'translate(-50%, -50%)' }}>
                  <div className="relative w-full h-full flex flex-col items-center justify-center">
                    {isTurn && <div className="absolute inset-0 bg-white/30 rounded-full animate-ping blur-md" />}
                    <div className={`w-full h-full text-center flex items-center justify-center transition-all ${isTurn ? 'text-8xl' : 'text-4xl opacity-50'}`}>{p.avatar}</div>
                    {isTurn && <div className="absolute -bottom-10 bg-slate-900/95 px-4 py-1.5 rounded-xl border border-white/20 shadow-2xl"><span className="text-[10px] font-black text-white whitespace-nowrap italic">{p.name}</span></div>}
                  </div>
                </div>
              );
            })}

            {/* FLECHAS DE NAVEGACIÓN - Máxima Prioridad Z-Index & Rotación Dinámica */}
            {availableChoices.map((nodeId) => {
              const targetNode = boardData.nodes.find(n => n.id === nodeId);
              const currentNode = boardData.nodes.find(n => n.id === currentPlayer.currentNodeId);
              if (!targetNode || !currentNode) return null;

              // Ángulo hacia el destino
              const angle = Math.atan2(targetNode.y - currentNode.y, targetNode.x - currentNode.x) * (180 / Math.PI);

              return (
                <button
                  key={`choice-${nodeId}`}
                  onClick={(e) => { 
                    e.stopPropagation(); 
                    executeStep(nodeId, stepsRemaining); 
                  }}
                  className="absolute z-[2000] nav-arrow-active active:scale-75 transition-all pointer-events-auto flex items-center justify-center"
                  style={{ 
                    // Posición al 60% de camino hacia el destino para no tapar el nodo ni al jugador
                    left: currentNode.x + (targetNode.x - currentNode.x) * 0.6, 
                    top: currentNode.y + (targetNode.y - currentNode.y) * 0.6, 
                    transform: 'translate(-50%, -50%)',
                    width: '32px',
                    height: '32px'
                  }}
                >
                  <div className="absolute inset-0 rounded-full blur-md opacity-40 animate-pulse pointer-events-none" style={{ backgroundColor: currentPlayer.color }} />
                  <div 
                    className="relative w-full h-full border-2 border-white text-white rounded-full shadow-lg flex items-center justify-center transition-colors"
                    style={{ backgroundColor: currentPlayer.color, transform: `rotate(${angle}deg)` }}
                  >
                    <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round">
                      <line x1="5" y1="12" x2="19" y2="12"></line>
                      <polyline points="12 5 19 12 12 19"></polyline>
                    </svg>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </main>

      <footer className="p-6 glass-card border-t border-white/10 z-[110] relative flex items-center justify-between">
        <div className="flex-1">{aiCommentary && <div className="bg-black/60 p-3 rounded-xl border border-white/10 text-[10px] italic text-slate-100 max-w-[180px] animate-in slide-in-from-left">🛰️ "{aiCommentary}"</div>}</div>
        <div className="flex-1 flex flex-col items-center">
          {stepsRemaining > 0 && <div className="flex items-center gap-3 bg-indigo-600/40 px-6 py-2 rounded-full border-2 border-indigo-400 shadow-2xl animate-bounce"><span className="text-3xl font-black text-white">{stepsRemaining}</span><span className="text-[8px] font-black text-indigo-300 uppercase italic">PASOS</span></div>}
        </div>
        <div className="flex-1 flex justify-end gap-2">
           <button onClick={() => setViewState(v => ({...v, scale: Math.min(v.scale + 0.15, 1.3)}))} className="w-10 h-10 bg-slate-800 rounded-lg text-white font-bold">+</button>
           <button onClick={() => setViewState(v => ({...v, scale: Math.max(v.scale - 0.15, 0.3)}))} className="w-10 h-10 bg-slate-800 rounded-lg text-white font-bold">-</button>
        </div>
      </footer>

      {/* MODALES Y ALERTAS */}
      <Modal isOpen={!!challengeType && !showChallengeGame}>
         <Card className="text-center space-y-6 p-10 border-4 border-green-500 shadow-2xl">
            <h2 className="text-2xl font-black text-white uppercase italic tracking-tighter">CONQUISTA DE SECTOR</h2>
            <div className="w-20 h-20 rounded-full bg-slate-800 flex items-center justify-center mx-auto border-4 border-green-500 animate-pulse">
               <span className="text-4xl">{getZoneIcon(challengeType!)}</span>
            </div>
            <p className="text-slate-400 text-sm">Para dominar este sector de {challengeType}, debes superar un desafío de habilidad galáctico.</p>
            <div className="space-y-3">
              <Button onClick={() => setShowChallengeGame(true)} className="w-full py-5 bg-green-600 border-green-800">INICIAR DESAFÍO ({ZONE_COSTS[challengeType!] || 0} PTS)</Button>
              <Button onClick={() => setChallengeType(null)} variant="secondary" className="w-full py-3">POSTPONER MISIÓN</Button>
            </div>
         </Card>
      </Modal>

      <Modal isOpen={showChallengeGame}>
         <div className="max-w-md mx-auto">
            {challengeType === ZoneType.MOTOR && <MotorChallenge onComplete={(success) => success && completeChallenge()} />}
            {challengeType === ZoneType.MEMORY && <MemoryChallenge onComplete={(success) => success && completeChallenge()} />}
            {challengeType === ZoneType.CRITICAL_THINKING && <LogicChallenge onComplete={(success) => success && completeChallenge()} />}
            {challengeType === ZoneType.CREATIVITY && <CreativityChallenge onComplete={(success) => success && completeChallenge()} />}
         </div>
      </Modal>

      <Modal isOpen={!!activeQuestion && !questionFeedback}>
        <Card className="text-center space-y-6 p-10 border-4 border-indigo-500 shadow-2xl">
          <div className="bg-indigo-600 text-white px-6 py-1.5 rounded-full font-black text-[10px] tracking-widest uppercase italic mx-auto w-fit">{activeQuestion?.subject}</div>
          <h2 className="text-2xl font-black text-white italic">"{activeQuestion?.question}"</h2>
          <input autoFocus value={answerInput} onChange={(e) => setAnswerInput(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && submitAnswer()} className="w-full bg-slate-950 border-2 border-slate-800 rounded-2xl p-5 text-center text-2xl text-indigo-400 font-black outline-none focus:border-indigo-500 transition-all shadow-inner" placeholder="..." />
          <Button onClick={submitAnswer} className="w-full py-5 text-xl uppercase">VALIDAR</Button>
        </Card>
      </Modal>

      <Modal isOpen={!!questionFeedback}>
        <Card className={`text-center space-y-6 p-10 border-4 ${questionFeedback?.isCorrect ? 'border-emerald-500' : 'border-rose-500'}`}>
           <span className="text-5xl">{questionFeedback?.isCorrect ? '✅' : '❌'}</span>
           <h2 className={`text-2xl font-black italic ${questionFeedback?.isCorrect ? 'text-emerald-400' : 'text-rose-400'}`}>
              {questionFeedback?.isCorrect ? '¡CORRECTO!' : '¡MISIÓN FALLIDA!'}
           </h2>
           <p className="text-slate-300 italic">"{questionFeedback?.explanation}"</p>
           {!questionFeedback?.isCorrect && <p className="text-slate-500 text-xs uppercase">Respuesta correcta: {questionFeedback?.correctAnswer}</p>}
           <Button onClick={nextTurn} className="w-full">CONTINUAR</Button>
        </Card>
      </Modal>

      <Modal isOpen={!!activeMystery}>
        <Card className="text-center space-y-6 p-10 border-4 border-amber-500 shadow-2xl">
          <div className="text-6xl animate-pulse">🌀</div>
          <h2 className="text-2xl font-black text-amber-400 uppercase italic">{activeMystery?.title}</h2>
          <p className="text-slate-300 italic">"{activeMystery?.description}"</p>
          <Button onClick={() => {
            if (activeMystery?.effectType === 'POINTS') {
               setPlayers(prev => prev.map((p, i) => i === currentPlayerIndex ? { ...p, zonePoints: Math.max(0, p.zonePoints + activeMystery.value) } : p));
               spawnJuice(`${activeMystery.value > 0 ? '+' : ''}${activeMystery.value} PTS`, activeMystery.value > 0 ? '#4ade80' : '#ef4444');
            } else if (activeMystery?.effectType === 'MOVE') {
               spawnJuice(`IMPULSO ${activeMystery.value}`, '#3b82f6');
               // Basic forward move logic could be added here
            }
            setActiveMystery(null);
            setTimeout(nextTurn, 500);
          }} className="w-full">RECIBIR DESTINO</Button>
        </Card>
      </Modal>

      <Modal isOpen={isPaused}>
        <Card className="text-center space-y-8 p-16 border-8 border-indigo-500/30 bg-slate-950/95 backdrop-blur-3xl">
          <h2 className="text-4xl font-black italic text-white drop-shadow-glow uppercase">ÓRBITA PAUSADA</h2>
          <div className="space-y-3 max-w-xs mx-auto">
            <Button onClick={() => setIsPaused(false)} className="w-full py-6 text-xl uppercase tracking-widest">REANUDAR</Button>
            <Button onClick={handleSaveGame} variant="secondary" className="w-full py-4 text-xs uppercase">GUARDAR</Button>
            <Button onClick={() => setPhase('START')} variant="danger" className="w-full py-4 text-xs uppercase opacity-60">SALIR AL MENÚ</Button>
          </div>
        </Card>
      </Modal>

      {loading && (
        <div className="fixed inset-0 z-[5000] bg-slate-950/90 flex flex-col items-center justify-center backdrop-blur-md">
           <div className="w-24 h-24 border-8 border-indigo-500 border-t-transparent rounded-full animate-spin mb-8 shadow-[0_0_80px_rgba(79,70,229,0.5)]" />
           <p className="text-xl font-black uppercase text-indigo-300 tracking-[0.4em] italic animate-bounce">Sincronizando Galaxia...</p>
        </div>
      )}

      {particles.map(p => (
        <div key={p.id} className="fixed left-1/2 top-1/2 z-[300] -translate-x-1/2 -translate-y-1/2 pointer-events-none animate-float-juice text-4xl font-black italic" style={{ color: p.color, textShadow: '0 0 20px rgba(0,0,0,0.8)' }}>{p.text}</div>
      ))}
    </div>
  );
};

export default App;

/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect, useRef, useCallback } from 'react';
import { Play, Pause, SkipForward, SkipBack, Volume2, VolumeX, Trophy, RefreshCcw } from 'lucide-react';

const TRACKS = [
  { id: 1, title: "Neon Horizon", artist: "AI Genesis", url: "https://www.soundhelix.com/examples/mp3/SoundHelix-Song-1.mp3" },
  { id: 2, title: "Cyber Grid", artist: "System.ai", url: "https://www.soundhelix.com/examples/mp3/SoundHelix-Song-2.mp3" },
  { id: 3, title: "Digital Drift", artist: "Neural.Net", url: "https://www.soundhelix.com/examples/mp3/SoundHelix-Song-3.mp3" }
];

const GRID_SIZE = 32;
const TILE_SIZE = 16;
const CANVAS_SIZE = GRID_SIZE * TILE_SIZE;
const INITIAL_SPEED = 70;

type Point = { x: number, y: number };
enum Direction { UP, DOWN, LEFT, RIGHT }

function SnakeGame({ onScoreUpdate, isPlayingMode }: { onScoreUpdate: (score: number) => void, isPlayingMode: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [gameState, setGameState] = useState<'idle' | 'playing' | 'gameover'>('idle');
  const [score, setScore] = useState(0);
  
  const snakeRef = useRef<Point[]>([{ x: 10, y: 10 }]);
  const directionRef = useRef<Direction>(Direction.RIGHT);
  const nextDirectionRef = useRef<Direction>(Direction.RIGHT);
  const foodRef = useRef<Point>({ x: 15, y: 10 });
  const lastUpdateRef = useRef<number>(0);
  const reqRef = useRef<number>(0);

  const spawnFood = (snake: Point[]) => {
    let newFood: Point;
    let valid = false;
    while (!valid) {
      newFood = {
        x: Math.floor(Math.random() * GRID_SIZE),
        y: Math.floor(Math.random() * GRID_SIZE)
      };
      valid = !snake.some(segment => segment.x === newFood.x && segment.y === newFood.y);
      if (valid) return newFood;
    }
    return { x: 0, y: 0 };
  };

  const resetGame = useCallback(() => {
    snakeRef.current = [{ x: 5, y: 10 }, { x: 4, y: 10 }, { x: 3, y: 10 }];
    directionRef.current = Direction.RIGHT;
    nextDirectionRef.current = Direction.RIGHT;
    foodRef.current = spawnFood(snakeRef.current);
    setScore(0);
    onScoreUpdate(0);
    setGameState('playing');
    lastUpdateRef.current = performance.now();
  }, [onScoreUpdate]);

  const draw = useCallback((ctx: CanvasRenderingContext2D) => {
    // Clear canvas
    ctx.clearRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);

    // Draw Food
    ctx.fillStyle = '#ec4899'; // pink-500
    ctx.shadowColor = '#ec4899';
    ctx.shadowBlur = 15;
    ctx.beginPath();
    ctx.rect(foodRef.current.x * TILE_SIZE + 2, foodRef.current.y * TILE_SIZE + 2, TILE_SIZE - 4, TILE_SIZE - 4);
    ctx.fill();
    ctx.shadowBlur = 0; // reset

    // Draw Snake
    const totalSegments = snakeRef.current.length;
    snakeRef.current.forEach((segment, index) => {
      const isHead = index === 0;
      const opacity = Math.max(0.15, 1 - (index / totalSegments));

      ctx.fillStyle = isHead ? '#ffffff' : `rgba(34, 211, 238, ${opacity})`;
      ctx.strokeStyle = `rgba(34, 211, 238, ${opacity})`;

      if (isHead) {
        ctx.shadowColor = 'rgba(255, 255, 255, 0.8)';
        ctx.shadowBlur = 20;
      } else {
        ctx.shadowColor = `rgba(34, 211, 238, ${Math.max(0.4, opacity)})`;
        ctx.shadowBlur = 15;
      }

      ctx.beginPath();
      // Decrease size for the tail to make it look like a trail
      const sizeOffset = isHead ? 0 : Math.min(8, index * 0.5);
      const currentSize = Math.max(4, TILE_SIZE - 2 - sizeOffset);
      const currentOffset = 1 + (TILE_SIZE - 2 - currentSize) / 2;

      ctx.rect(segment.x * TILE_SIZE + currentOffset, segment.y * TILE_SIZE + currentOffset, currentSize, currentSize);
      ctx.fill();

      if (isHead) {
         ctx.lineWidth = 2;
         ctx.stroke();
      }
      ctx.shadowBlur = 0;
    });
  }, []);

  const update = useCallback((time: number) => {
    if (gameState !== 'playing') return;

    const currentSpeed = Math.max(30, INITIAL_SPEED - Math.floor(score * 0.8));
    if (time - lastUpdateRef.current > currentSpeed) {
      directionRef.current = nextDirectionRef.current;
      const head = snakeRef.current[0];
      const newHead = { ...head };

      if (directionRef.current === Direction.UP) newHead.y -= 1;
      if (directionRef.current === Direction.DOWN) newHead.y += 1;
      if (directionRef.current === Direction.LEFT) newHead.x -= 1;
      if (directionRef.current === Direction.RIGHT) newHead.x += 1;

      // Collision with walls
      if (
        newHead.x < 0 || newHead.x >= GRID_SIZE ||
        newHead.y < 0 || newHead.y >= GRID_SIZE ||
        snakeRef.current.some(segment => segment.x === newHead.x && segment.y === newHead.y)
      ) {
        setGameState('gameover');
        return;
      }

      snakeRef.current.unshift(newHead);

      // Check food
      if (newHead.x === foodRef.current.x && newHead.y === foodRef.current.y) {
        setScore(s => {
          const newScore = s + 10;
          onScoreUpdate(newScore);
          return newScore;
        });
        foodRef.current = spawnFood(snakeRef.current);
      } else {
        snakeRef.current.pop();
      }

      lastUpdateRef.current = time;
    }

    const canvas = canvasRef.current;
    if (canvas) {
      const ctx = canvas.getContext('2d');
      if (ctx) draw(ctx);
    }
    
    reqRef.current = requestAnimationFrame(update);
  }, [gameState, score, draw, onScoreUpdate]);

  useEffect(() => {
    if (gameState === 'playing') {
      reqRef.current = requestAnimationFrame(update);
    }
    return () => cancelAnimationFrame(reqRef.current);
  }, [gameState, update]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Prevent scrolling
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) {
        e.preventDefault();
      }

      if (gameState === 'idle' || gameState === 'gameover') {
         if (e.key === ' ' || e.key === 'Enter') resetGame();
         return;
      }

      switch (e.key) {
        case 'ArrowUp':
        case 'w':
        case 'W':
          if (directionRef.current !== Direction.DOWN) nextDirectionRef.current = Direction.UP;
          break;
        case 'ArrowDown':
        case 's':
        case 'S':
          if (directionRef.current !== Direction.UP) nextDirectionRef.current = Direction.DOWN;
          break;
        case 'ArrowLeft':
        case 'a':
        case 'A':
          if (directionRef.current !== Direction.RIGHT) nextDirectionRef.current = Direction.LEFT;
          break;
        case 'ArrowRight':
        case 'd':
        case 'D':
          if (directionRef.current !== Direction.LEFT) nextDirectionRef.current = Direction.RIGHT;
          break;
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [gameState, resetGame]);

  // Initial draw
  useEffect(() => {
    if (gameState === 'idle' && canvasRef.current) {
        const ctx = canvasRef.current.getContext('2d');
        if (ctx) draw(ctx);
    }
  }, [gameState, draw]);

  return (
    <div className="flex-1 w-full relative flex items-center justify-center">
      <canvas
        ref={canvasRef}
        width={CANVAS_SIZE}
        height={CANVAS_SIZE}
        className="block"
      />
      {gameState === 'idle' && (
        <div className="absolute inset-0 bg-black/80 flex flex-col items-center justify-center backdrop-blur-sm z-10 screen-tear">
          <h2 className="text-5xl mb-4 font-bold tracking-tighter uppercase glitch-text" data-text="SYS_SNAKE">
            <span className="text-cyan-400">SYS_</span><span className="text-pink-500 underline decoration-4 underline-offset-4">SNAKE</span>
          </h2>
          <p className="text-white/40 mb-6 font-mono text-sm tracking-widest uppercase animate-pulse">AWAITING_INPUT [SPACE]</p>
          <button 
            onClick={resetGame}
            className="px-6 py-3 bg-red-900/30 hover:bg-cyan-900/50 border-2 border-red-500 hover:border-cyan-400 rounded-none text-sm font-bold text-red-400 hover:text-cyan-400 uppercase tracking-widest transition-all drop-shadow-[0_0_10px_rgba(239,68,68,0.5)]"
          >
            INITIALIZE_SEQUENCE
          </button>
        </div>
      )}
      {gameState === 'gameover' && (
        <div className="absolute inset-0 bg-black/90 flex flex-col items-center justify-center backdrop-blur-md z-10 screen-tear">
          <h2 className="text-pink-500 text-6xl mb-2 font-bold tracking-tighter uppercase glitch-text" data-text="CRITICAL_FAILURE">CRITICAL_FAILURE</h2>
          <p className="text-white/80 font-mono text-xl mb-8 mt-4">MEM_DUMP: <span className="text-cyan-400 font-bold glitch-text">0x{score.toString(16).toUpperCase()}</span></p>
          <button 
             onClick={resetGame}
             className="px-8 py-4 bg-transparent hover:bg-pink-500/20 border-2 border-pink-500 rounded-none text-sm font-bold text-pink-400 uppercase tracking-widest transition-all shadow-[0_0_15px_rgba(236,72,153,0.5)] flex items-center gap-3"
          >
             <RefreshCcw size={18} className="animate-spin" />
             <span>REBOOT_SYSTEM</span>
          </button>
        </div>
      )}
      
      {/* Controls Legend */}
      <div className="absolute bottom-6 right-6 flex gap-2 pointer-events-none z-10">
        <div className="px-3 py-1 bg-black border border-cyan-500/50 rounded-none text-[10px] font-mono font-bold text-cyan-400 shadow-[0_0_5px_rgba(0,255,255,0.2)]">WASD = MOVE</div>
        <div className="px-3 py-1 bg-black border border-pink-500/50 rounded-none text-[10px] font-mono font-bold text-pink-500 shadow-[0_0_5px_rgba(255,0,255,0.2)]">SPACE = PAUSE/PLAY</div>
      </div>
    </div>
  );
}

export default function App() {
  const [currentTrackIdx, setCurrentTrackIdx] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [muted, setMuted] = useState(false);
  const [progress, setProgress] = useState(0);
  const [highScore, setHighScore] = useState(0);
  const [currentScore, setCurrentScore] = useState(0);
  
  const audioRef = useRef<HTMLAudioElement>(null);
  const currentTrack = TRACKS[currentTrackIdx];

  const handleScoreUpdate = useCallback((score: number) => {
    setCurrentScore(score);
    if (score > highScore) {
      setHighScore(score);
    }
  }, [highScore]);

  useEffect(() => {
    if (audioRef.current) {
      if (isPlaying) {
        audioRef.current.play().catch(() => {
           // Autoplay policy might block this initially
           setIsPlaying(false);
        });
      } else {
        audioRef.current.pause();
      }
    }
  }, [isPlaying, currentTrackIdx]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    const handleTimeUpdate = () => {
      setProgress((audio.currentTime / audio.duration) * 100 || 0);
    };

    const handleEnded = () => {
      setCurrentTrackIdx((prev) => (prev + 1) % TRACKS.length);
    };

    audio.addEventListener('timeupdate', handleTimeUpdate);
    audio.addEventListener('ended', handleEnded);
    return () => {
      audio.removeEventListener('timeupdate', handleTimeUpdate);
      audio.removeEventListener('ended', handleEnded);
    };
  }, []);

  const togglePlay = () => setIsPlaying(!isPlaying);
  
  const skipNext = () => setCurrentTrackIdx((prev) => (prev + 1) % TRACKS.length);
  const skipPrev = () => setCurrentTrackIdx((prev) => (prev - 1 + TRACKS.length) % TRACKS.length);

  const toggleMute = () => {
    if (audioRef.current) {
        audioRef.current.muted = !muted;
        setMuted(!muted);
    }
  };

  return (
    <div className="h-screen w-full bg-[#050505] text-white overflow-hidden flex flex-col relative screen-tear">
      <div className="static-noise-overlay"></div>
      
      {/* Header */}
      <header className="h-16 border-b border-white/10 flex items-center justify-between px-8 bg-black/50 backdrop-blur-md z-10 relative">
        <div className="flex items-center gap-4">
          <div className="w-10 h-10 bg-cyan-500 rounded-sm rotate-45 flex items-center justify-center shadow-[0_0_20px_rgba(6,182,212,0.8)]">
            <div className="w-4 h-4 bg-black rounded-full" />
          </div>
          <h1 className="text-3xl sm:text-4xl font-bold tracking-tighter uppercase glitch-text">
            <span className="text-cyan-400 drop-shadow-[0_0_8px_#22d3ee]">SYS_</span><span className="text-pink-500 drop-shadow-[0_0_8px_#ec4899] underline decoration-4 underline-offset-4">SNAKE</span>
          </h1>
        </div>
        <div className="flex items-center gap-12">
          <div className="text-center">
            <p className="text-[14px] text-white/40 uppercase tracking-widest font-mono">SYS.MEM(ALLOC)</p>
            <p className="text-4xl font-mono text-cyan-400 leading-none drop-shadow-[0_0_8px_#22d3ee] font-bold mt-1">0x{currentScore.toString(16).toUpperCase()}</p>
          </div>
          <div className="text-center">
            <p className="text-[14px] text-white/40 uppercase tracking-widest font-mono">PEAK_OVERRIDE</p>
            <p className="text-4xl font-mono text-pink-500 leading-none drop-shadow-[0_0_8px_#ec4899] font-bold mt-1">0x{highScore.toString(16).toUpperCase()}</p>
          </div>
        </div>
      </header>
    
      {/* Main Content */}
      <main className="flex-1 flex p-6 gap-6 min-h-0 relative z-10">
        {/* Left Sidebar: Audio Stream */}
        <aside className="w-64 flex flex-col gap-4">
          <div className="bg-black border-2 border-cyan-900/50 rounded-none p-4 flex-1 flex flex-col shadow-[inset_0_0_20px_rgba(0,255,255,0.05)] relative overflow-hidden">
            <div className="absolute top-0 right-0 w-1 h-full bg-gradient-to-b from-cyan-500 to-transparent opacity-50"></div>
            <h2 className="text-xs font-mono font-bold text-cyan-500 uppercase tracking-widest mb-4 border-b border-cyan-900/50 pb-2">Audio.Net_Stream</h2>
            <div className="space-y-3 overflow-y-auto pr-2 flex-1 scrollbar-hide">
              {TRACKS.map((track, idx) => {
                 const active = idx === currentTrackIdx;
                 return (
                   <div key={track.id} 
                        className={`p-3 rounded-none border-l-2 transition-all cursor-pointer group ${active ? 'bg-cyan-900/20 border-cyan-400' : 'hover:bg-white/5 border-transparent hover:border-pink-500/50'}`}
                        onClick={() => { setCurrentTrackIdx(idx); setIsPlaying(true); }}
                   >
                     <p className={`text-sm font-mono font-bold ${active ? 'text-cyan-400 glitch-text' : 'text-white/70 group-hover:text-pink-400'}`} data-text={track.title}>{track.title}</p>
                     <p className="text-xs font-mono text-white/40">{track.artist}</p>
                     {active && isPlaying && (
                        <div className="mt-2 h-1 w-full bg-black border border-cyan-900/50 relative overflow-hidden">
                           <div className="absolute top-0 left-0 h-full bg-cyan-400 shadow-[0_0_5px_#00ffff]" style={{ width: `${progress}%` }} />
                        </div>
                     )}
                   </div>
                 )
              })}
            </div>
          </div>
          {/* Visualizer Mock */}
          <div className="h-24 bg-black border-2 border-pink-900/50 rounded-none shadow-[inset_0_0_20px_rgba(255,0,255,0.05)] flex items-end justify-center gap-1 p-3">
            {isPlaying ? (
               <>
                  <div className="w-2 bg-cyan-500 h-[50%] animate-[bounce_1s_infinite_alternate]" />
                  <div className="w-2 bg-cyan-500 h-[80%] animate-[bounce_0.5s_infinite_alternate]" />
                  <div className="w-2 bg-cyan-500 h-[40%] animate-[bounce_0.8s_infinite_alternate]" />
                  <div className="w-2 bg-pink-500 h-[100%] animate-[bounce_0.4s_infinite_alternate] drop-shadow-[0_0_5px_#ff00ff]" />
                  <div className="w-2 bg-cyan-500 h-[70%] animate-[bounce_0.6s_infinite_alternate]" />
                  <div className="w-2 bg-cyan-500 h-[40%] animate-[bounce_0.9s_infinite_alternate]" />
                  <div className="w-2 bg-cyan-500 h-[60%] animate-[bounce_0.7s_infinite_alternate]" />
               </>
            ) : (
               <>
                  <div className="w-2 bg-cyan-900/50 h-[20%]" />
                  <div className="w-2 bg-cyan-900/50 h-[50%]" />
                  <div className="w-2 bg-cyan-900/50 h-[80%]" />
                  <div className="w-2 bg-pink-900/50 h-[100%]" />
                  <div className="w-2 bg-cyan-900/50 h-[70%]" />
                  <div className="w-2 bg-cyan-900/50 h-[40%]" />
                  <div className="w-2 bg-cyan-900/50 h-[60%]" />
               </>
            )}
          </div>
        </aside>
    
        {/* Center Game Window */}
        <div className="flex-1 flex flex-col items-center justify-center relative">
           <div className="p-2 border-2 border-cyan-400/20 bg-black/40 rounded-none w-full h-full max-w-2xl max-h-[100%] aspect-square flex items-center justify-center shadow-[0_0_30px_rgba(0,255,255,0.1),inset_0_0_20px_rgba(255,0,255,0.1)] relative">
             <div className="absolute -top-1 -left-1 w-4 h-4 border-t-2 border-l-2 border-cyan-400"></div>
             <div className="absolute -bottom-1 -right-1 w-4 h-4 border-b-2 border-r-2 border-pink-500"></div>
             <div className="w-full h-full bg-black border border-cyan-900/50 rounded-none relative overflow-hidden shadow-[inset_0_0_50px_rgba(0,0,0,0.8)] flex items-center justify-center">
               {/* Grid Pattern Overlay */}
               <div className="absolute inset-0 opacity-20 pointer-events-none z-0" style={{ backgroundSize: '32px 32px', backgroundImage: 'linear-gradient(to right, #00ffff 1px, transparent 1px), linear-gradient(to bottom, #ff00ff 1px, transparent 1px)' }}></div>
               
               {/* The Snake Game Canvas */}
               <div className="relative z-10 flex items-center justify-center scale-90 sm:scale-100 mix-blend-screen">
                  <SnakeGame onScoreUpdate={handleScoreUpdate} isPlayingMode={isPlaying} />
               </div>
             </div>
           </div>
        </div>
    
        {/* Right Sidebar */}
        <aside className="w-64 flex flex-col gap-4">
          <div className="bg-black border-2 border-red-900/50 rounded-none p-5 flex-1 flex flex-col shadow-[inset_0_0_20px_rgba(255,0,0,0.1)] relative overflow-hidden">
             <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-red-500 to-transparent"></div>
             <h2 className="text-xs font-mono font-bold text-red-500 uppercase tracking-widest mb-6 border-b border-red-900/50 pb-2">Top Cyber Hunters</h2>
             <div className="space-y-6 flex-1">
               <div className="flex items-center justify-between group">
                 <div className="flex items-center gap-3">
                   <span className="text-lg font-mono text-cyan-400 italic font-bold">01</span>
                   <span className="text-sm font-mono text-white/80 group-hover:text-white transition-colors">Player_One</span>
                 </div>
                 <span className="text-sm font-mono text-cyan-400 glitch-text" data-text={Math.max(highScore, 5890).toLocaleString()}>{Math.max(highScore, 5890).toLocaleString()}</span>
               </div>
               <div className="flex items-center justify-between group">
                 <div className="flex items-center gap-3">
                   <span className="text-lg font-mono text-pink-500/70 italic font-bold">02</span>
                   <span className="text-sm font-mono text-white/60 group-hover:text-white transition-colors">ZeroDay</span>
                 </div>
                 <span className="text-xs font-mono text-pink-500/80">{(Math.max(highScore, 5890) - 200).toLocaleString()}</span>
               </div>
               <div className="flex items-center justify-between group">
                 <div className="flex items-center gap-3">
                   <span className="text-lg font-mono text-white/30 italic font-bold">03</span>
                   <span className="text-sm font-mono text-white/40 group-hover:text-white transition-colors">Glitch</span>
                 </div>
                 <span className="text-xs font-mono text-white/50">{(Math.max(highScore, 5890) - 1300).toLocaleString()}</span>
               </div>
             </div>
    
             <div className="mt-auto pt-4 border-t border-red-900/50">
               <p className="text-[10px] text-red-500/70 uppercase tracking-widest mb-2 font-mono">Game Modifier</p>
               <p className="text-sm text-cyan-400 font-bold uppercase glitch-text">Standard Rate</p>
               <p className="text-[10px] text-white/40 mt-1 font-mono">Score multiplier: <span className="text-pink-500">1.0x</span></p>
             </div>
          </div>
        </aside>
      </main>
    
      {/* Footer Controls */}
      <footer className="h-20 bg-black border-t-2 border-pink-900/50 px-8 flex items-center justify-between z-20 relative">
        <div className="absolute top-0 left-0 w-full h-[1px] bg-cyan-500 shadow-[0_0_5px_#00ffff]"></div>
        {/* Current Track Info */}
        <div className="flex items-center gap-4 w-64">
          <div className="w-12 h-12 bg-black border-2 border-cyan-500 rounded-none overflow-hidden flex items-center justify-center relative shadow-[0_0_10px_rgba(0,255,255,0.4)]">
            <div className={`w-8 h-8 border-2 border-pink-500 rotate-12 transition-transform ${isPlaying ? 'animate-[spin_3s_linear_infinite]' : ''}`} />
          </div>
          <div className="truncate">
             <p className="text-sm font-bold font-mono text-cyan-400 truncate glitch-text" data-text={currentTrack.title}>{currentTrack.title}</p>
             <p className="text-xs font-mono text-pink-500/80 truncate">{currentTrack.artist}</p>
          </div>
        </div>
    
        {/* Center Controls & Progress */}
        <div className="flex flex-col items-center justify-center flex-1 max-w-lg mx-8 mt-1 gap-2">
          <div className="flex items-center gap-8">
            <button onClick={skipPrev} className="text-cyan-400 hover:text-pink-500 transition-all hover:scale-110 drop-shadow-[0_0_12px_rgba(34,211,238,0.8)]">
              <SkipBack fill="currentColor" size={24} />
            </button>
            <button onClick={togglePlay} className="w-12 h-12 rounded-none border-2 border-cyan-500 text-cyan-400 bg-black flex items-center justify-center hover:scale-110 hover:bg-cyan-500/20 hover:border-pink-500 hover:text-pink-500 transition-all shadow-[0_0_20px_rgba(0,255,255,0.4),inset_0_0_10px_rgba(0,255,255,0.2)] drop-shadow-[0_0_8px_rgba(0,255,255,0.8)]">
              {isPlaying ? <Pause fill="currentColor" size={24} /> : <Play fill="currentColor" size={24} className="ml-1" />}
            </button>
            <button onClick={skipNext} className="text-pink-500 hover:text-cyan-400 transition-all hover:scale-110 drop-shadow-[0_0_12px_rgba(236,72,153,0.8)]">
               <SkipForward fill="currentColor" size={24} />
            </button>
          </div>
          <div className="w-full h-1 bg-white/10 rounded-none overflow-hidden cursor-pointer group">
            <div className="h-full bg-pink-500 shadow-[0_0_10px_#ff00ff] transition-all duration-100 ease-linear group-hover:bg-cyan-400" style={{ width: `${progress}%` }}></div>
          </div>
        </div>
    
        {/* Right Controls (Volume) */}
        <div className="flex items-center justify-end gap-6 w-64">
           <div className="flex items-center gap-3 text-cyan-500/50 group">
              <Volume2 size={16} className="group-hover:text-cyan-400 transition-colors" />
              <div className="w-24 h-1 bg-black border border-cyan-900/50 rounded-none overflow-hidden relative">
                <div className="absolute top-0 left-0 h-full bg-cyan-500 w-2/3 shadow-[0_0_5px_#00ffff] transition-all group-hover:bg-pink-500"></div>
              </div>
           </div>
           <button onClick={toggleMute} className="p-2 bg-black rounded-none border-2 border-cyan-900/50 text-cyan-500 hover:text-pink-500 hover:border-pink-500 hover:shadow-[0_0_10px_rgba(255,0,255,0.4)] transition-all">
              {muted ? <VolumeX size={16} /> : <Volume2 size={16} />}
           </button>
        </div>
      </footer>
    
      <audio 
        ref={audioRef} 
        src={currentTrack.url} 
        preload="auto"
      />
    </div>
  );
}

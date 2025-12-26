
import React, { useState, useRef, useEffect, useCallback } from 'react';
import { RitualState, SpreadType } from './types';
import StarBackground from './components/StarBackground';
import { analyzeMovementAndRead, generateAnimeVision } from './services/geminiService';

// 扩展后的音乐资产库
const AUDIO_ASSETS: Record<string, string> = {
  CHIME: "https://assets.mixkit.co/active_storage/sfx/2568/2568-preview.mp3",
  HEALING: "https://www.soundhelix.com/examples/mp3/SoundHelix-Song-2.mp3", 
  MYSTIC: "https://www.soundhelix.com/examples/mp3/SoundHelix-Song-17.mp3", 
  WARNING: "https://www.soundhelix.com/examples/mp3/SoundHelix-Song-8.mp3",
  EMPOWERING: "https://www.soundhelix.com/examples/mp3/SoundHelix-Song-1.mp3",
  CALM: "https://www.soundhelix.com/examples/mp3/SoundHelix-Song-15.mp3",
  INTENSE: "https://www.soundhelix.com/examples/mp3/SoundHelix-Song-4.mp3",
  MELANCHOLY: "https://www.soundhelix.com/examples/mp3/SoundHelix-Song-10.mp3"
};

const App: React.FC = () => {
  const [state, setState] = useState<RitualState>(RitualState.IDLE);
  const [question, setQuestion] = useState('');
  const [reading, setReading] = useState<string | null>(null);
  const [animeImage, setAnimeImage] = useState<string | null>(null);
  const [loadingMessage, setLoadingMessage] = useState('');
  const [captureProgress, setCaptureProgress] = useState(0);
  const [isDownloading, setIsDownloading] = useState(false);
  
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const framesRef = useRef<string[]>([]);
  
  const musicRef = useRef<HTMLAudioElement | null>(null);
  const chimeRef = useRef<HTMLAudioElement | null>(null);
  const [activeStream, setActiveStream] = useState<MediaStream | null>(null);

  useEffect(() => {
    chimeRef.current = new Audio(AUDIO_ASSETS.CHIME);
    return () => {
      stopAllMedia();
    };
  }, []);

  const stopAllMedia = () => {
    if (activeStream) {
      activeStream.getTracks().forEach(t => t.stop());
      setActiveStream(null);
    }
    if (musicRef.current) {
      musicRef.current.pause();
      musicRef.current = null;
    }
  };

  useEffect(() => {
    if (videoRef.current && activeStream) {
      videoRef.current.srcObject = activeStream;
    }
  }, [activeStream]);

  // 动态音乐控制系统：匹配扩展的 VIBE
  const playDynamicMusic = (text: string) => {
    if (musicRef.current) {
      musicRef.current.pause();
    }

    let vibeUrl = AUDIO_ASSETS.MYSTIC;
    const vibes = Object.keys(AUDIO_ASSETS).filter(k => k !== 'CHIME');
    for (const v of vibes) {
      if (text.includes(`[VIBE: ${v}]`)) {
        vibeUrl = AUDIO_ASSETS[v];
        break;
      }
    }

    const newMusic = new Audio(vibeUrl);
    newMusic.loop = true;
    newMusic.volume = 0;
    musicRef.current = newMusic;
    
    newMusic.play().then(() => {
      let vol = 0;
      const fadeIn = setInterval(() => {
        if (vol < 0.25) {
          vol += 0.01;
          if (musicRef.current) musicRef.current.volume = vol;
        } else {
          clearInterval(fadeIn);
        }
      }, 100);
    }).catch(e => console.warn("Music play blocked", e));

    if (chimeRef.current) {
      chimeRef.current.currentTime = 0;
      chimeRef.current.volume = 0.5;
      chimeRef.current.play().catch(() => {});
    }
  };

  const startRitual = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
      setActiveStream(stream);
      setState(RitualState.PREPARING);
    } catch (err) {
      alert('请开启摄像头权限以连接命运之镜。');
    }
  };

  const captureFrame = useCallback(() => {
    if (videoRef.current && canvasRef.current && state === RitualState.CONCENTRATING) {
      const ctx = canvasRef.current.getContext('2d');
      if (ctx) {
        ctx.drawImage(videoRef.current, 0, 0, canvasRef.current.width, canvasRef.current.height);
        const frameData = canvasRef.current.toDataURL('image/jpeg', 0.5);
        framesRef.current.push(frameData);
        setCaptureProgress(prev => Math.min(prev + 2, 100));
        if (framesRef.current.length > 40) framesRef.current.shift();
      }
    }
  }, [state]);

  useEffect(() => {
    let interval: number;
    if (state === RitualState.CONCENTRATING) {
      interval = window.setInterval(captureFrame, 100);
    }
    return () => clearInterval(interval);
  }, [state, captureFrame]);

  const resetRitual = () => {
    stopAllMedia();
    setReading(null);
    setAnimeImage(null);
    setQuestion('');
    setCaptureProgress(0);
    setLoadingMessage('');
    framesRef.current = [];
    setState(RitualState.IDLE);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDraw = async () => {
    if (captureProgress < 20) {
       alert("请在镜头前多停留片刻，让命运留下痕迹。");
       return;
    }
    setState(RitualState.DRAWING);
    setLoadingMessage('正在解析命运轨迹与灵性共鸣...');
    
    try {
      const lastFrame = framesRef.current[framesRef.current.length - 1];
      const movementFrames = framesRef.current.filter((_, i) => i % 6 === 0);
      
      const [readingResult, animeResult] = await Promise.all([
        analyzeMovementAndRead(question, movementFrames, 'SINGLE'),
        generateAnimeVision(lastFrame)
      ]);
      
      setReading(readingResult);
      setAnimeImage(animeResult);
      setState(RitualState.READING);
      playDynamicMusic(readingResult);
      
      if (activeStream) {
        activeStream.getTracks().forEach(t => t.stop());
        setActiveStream(null);
      }
    } catch (error) {
      console.error("占卜仪式中断:", error);
      alert("灵性连接由于时空扰动中断，请尝试重置。");
      resetRitual();
    }
  };

  const extractSection = (text: string | null, pattern: RegExp, fallback: string = "等待真理显现...") => {
    if (!text) return fallback;
    const clean = text.replace(/[*#>`]/g, '').replace(/\[VIBE:.*?\]/g, '');
    const match = clean.match(pattern);
    return match ? match[1].trim() : fallback;
  };

  const handleDownload = async () => {
    if (!reading || !animeImage || isDownloading) return;
    setIsDownloading(true);

    try {
      // 准备内容
      const cardName = extractSection(reading, /牌名：(.+?)\s*(\n|$)/);
      const position = extractSection(reading, /位置：(.+?)\s*(\n|$)/);
      const mirrorText = extractSection(reading, /【🪞 这张牌在回应你什么】\s*([\s\S]+?)(?=\n【✨|$)/);
      const pathText = extractSection(reading, /【✨ 给你的指引】\s*([\s\S]+?)(?=\n【🌙|$)/);
      const blessing = extractSection(reading, /【🌙 一句话祝福】\s*([\s\S]+?)(?=\n\[VIBE|$)/);

      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const width = 1000;
      const padding = 80;
      const contentWidth = width - padding * 2;
      
      const measureWrapText = (text: string, fontSize: number, fontFace: string, maxWidth: number) => {
        ctx.font = `${fontSize}px ${fontFace}`;
        const chars = text.split('');
        let lines = [];
        let currentLine = '';
        for (let i = 0; i < chars.length; i++) {
          let testLine = currentLine + chars[i];
          if (ctx.measureText(testLine).width > maxWidth) {
            lines.push(currentLine);
            currentLine = chars[i];
          } else {
            currentLine = testLine;
          }
        }
        lines.push(currentLine);
        return lines;
      };

      const mirrorLines = measureWrapText(mirrorText, 32, 'Noto Serif SC', contentWidth - 40);
      const pathLines = measureWrapText(pathText, 32, 'Noto Serif SC', contentWidth - 40);
      const blessingLines = measureWrapText(blessing, 42, 'Ma Shan Zheng', contentWidth);

      let dynamicHeight = 150 + 750 + 150;
      dynamicHeight += 60 + mirrorLines.length * 45 + 60;
      dynamicHeight += 60 + pathLines.length * 45 + 60;
      dynamicHeight += blessingLines.length * 70 + 150;

      canvas.width = width;
      canvas.height = dynamicHeight;

      const grad = ctx.createLinearGradient(0, 0, 0, canvas.height);
      grad.addColorStop(0, '#020617');
      grad.addColorStop(0.5, '#0f172a');
      grad.addColorStop(1, '#020617');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      ctx.fillStyle = '#fff';
      for(let i=0; i<120; i++) {
        ctx.globalAlpha = Math.random() * 0.4;
        ctx.beginPath();
        ctx.arc(Math.random()*canvas.width, Math.random()*canvas.height, Math.random()*1.5, 0, Math.PI*2);
        ctx.fill();
      }
      ctx.globalAlpha = 1.0;

      ctx.textAlign = 'center';
      ctx.fillStyle = '#fbbf24';
      ctx.font = 'bold 45px Ma Shan Zheng';
      ctx.fillText('Tarot Vision · 命运之镜', canvas.width / 2, 90);

      const img = new Image();
      img.crossOrigin = "anonymous";
      img.src = animeImage;
      await new Promise((res) => (img.onload = res));
      const imgSize = 720;
      const imgX = (canvas.width - imgSize) / 2;
      const imgY = 160;
      ctx.shadowBlur = 40;
      ctx.shadowColor = 'rgba(251, 191, 36, 0.4)';
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 4;
      ctx.strokeRect(imgX - 5, imgY - 5, imgSize + 10, imgSize + 10);
      ctx.shadowBlur = 0;
      ctx.drawImage(img, imgX, imgY, imgSize, imgSize);

      let currentY = imgY + imgSize + 100;

      ctx.fillStyle = '#fff';
      ctx.font = 'bold 80px Ma Shan Zheng';
      ctx.fillText(cardName, canvas.width / 2, currentY);
      currentY += 60;
      ctx.fillStyle = '#fbbf24';
      ctx.font = '28px sans-serif';
      ctx.fillText(`— ${position} —`, canvas.width / 2, currentY);
      currentY += 100;

      const drawBlock = (title: string, lines: string[], color: string, titleIcon: string) => {
        ctx.fillStyle = 'rgba(255,255,255,0.03)';
        const blockHeight = 60 + lines.length * 45 + 40;
        ctx.roundRect(padding, currentY - 40, contentWidth, blockHeight, 30);
        ctx.fill();
        
        ctx.textAlign = 'left';
        ctx.fillStyle = color;
        ctx.font = 'bold 36px Ma Shan Zheng';
        ctx.fillText(`${titleIcon} ${title}`, padding + 40, currentY);
        currentY += 60;

        ctx.fillStyle = '#cbd5e1';
        ctx.font = '32px Noto Serif SC';
        lines.forEach(l => {
          ctx.fillText(l, padding + 40, currentY);
          currentY += 45;
        });
        currentY += 60;
      };

      drawBlock('当下之镜', mirrorLines, '#fde68a', '🪞');
      drawBlock('予你之径', pathLines, '#93c5fd', '✨');

      currentY += 20;
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(251, 191, 36, 0.9)';
      ctx.font = 'italic 42px Ma Shan Zheng';
      blessingLines.forEach(l => {
        ctx.fillText(l, canvas.width / 2, currentY);
        currentY += 70;
      });

      ctx.globalAlpha = 0.2;
      ctx.fillStyle = '#fff';
      ctx.font = '20px monospace';
      ctx.fillText('DESIGNED BY AI DESTINY ENGINE • FATE MIRROR', canvas.width/2, dynamicHeight - 60);

      const link = document.createElement('a');
      link.download = `Fate_Vision_${cardName}.png`;
      link.href = canvas.toDataURL('image/png');
      link.click();
    } catch (err) {
      console.error("生成图片失败", err);
      alert("生成命运图卷时受到干扰，请稍后再试。");
    } finally {
      setIsDownloading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-start p-4 md:p-8 relative selection:bg-amber-500/30 text-slate-200">
      <StarBackground />
      
      <header className="text-center mb-8 pt-4 animate-fade-in relative z-10 w-full">
        <h1 className="text-5xl md:text-6xl font-bold chinese-font tracking-[0.2em] text-amber-200 drop-shadow-[0_0_20px_rgba(251,191,36,0.5)]">
          Tarot Vision · 命运之镜
        </h1>
        <p className="mt-2 text-[10px] tracking-[0.8em] text-slate-500 uppercase font-mono opacity-50">Neural Mirroring Oracle</p>
      </header>

      <main className={`w-full max-w-6xl transition-all duration-700 relative z-10 ${state === RitualState.READING ? 'max-w-4xl' : ''}`}>
        <div className={`bg-[#020617]/90 backdrop-blur-3xl border border-white/5 rounded-[3.5rem] overflow-hidden shadow-[0_0_100px_rgba(0,0,0,0.8)] flex flex-col transition-all duration-1000 ${state === RitualState.READING ? 'items-center' : 'md:flex-row min-h-[780px]'}`}>
          
          {state !== RitualState.READING && (
            <div className="w-full md:w-1/2 p-8 md:p-12 flex flex-col gap-10 relative border-b md:border-b-0 md:border-r border-white/5 bg-white/[0.01] transition-all duration-700">
              {state === RitualState.IDLE ? (
                <div className="flex-1 flex flex-col items-center justify-center text-center space-y-12 animate-fade-in min-h-[600px]">
                  <div className="relative group cursor-pointer" onClick={startRitual}>
                    <div className="w-52 h-52 rounded-full border border-amber-500/10 flex items-center justify-center bg-amber-500/5 shadow-[inset_0_0_40px_rgba(251,191,36,0.05)] group-hover:bg-amber-500/10 group-hover:border-amber-500/30 transition-all duration-1000">
                      <span className="text-8xl group-hover:scale-110 transition-transform duration-1000 filter drop-shadow-[0_0_15px_rgba(251,191,36,0.3)]">🔮</span>
                    </div>
                    <div className="absolute -inset-4 border border-amber-500/5 rounded-full animate-[spin_40s_linear_infinite]"></div>
                  </div>
                  <button 
                    onClick={startRitual} 
                    className="px-16 py-5 bg-gradient-to-r from-amber-600 via-amber-400 to-amber-600 text-slate-950 font-black rounded-full hover:scale-105 active:scale-95 transition-all tracking-[0.3em] shadow-[0_0_30px_rgba(251,191,36,0.2)] uppercase text-sm"
                  >
                    开启镜像仪式
                  </button>
                </div>
              ) : (
                <div className="flex-1 flex flex-col gap-8 min-h-[600px]">
                  <div className="relative rounded-[3rem] overflow-hidden aspect-video md:aspect-[4/3] bg-black border border-white/10 shadow-2xl group mystic-mirror">
                    <video 
                      ref={videoRef} 
                      autoPlay 
                      muted 
                      playsInline 
                      className={`w-full h-full object-cover scale-x-[-1] transition-all duration-1000 ${state === RitualState.DRAWING ? 'blur-[80px] opacity-20' : ''}`} 
                    />
                    <canvas ref={canvasRef} className="hidden" width={640} height={480} />
                    
                    {state === RitualState.CONCENTRATING && (
                       <div className="absolute inset-0 pointer-events-none">
                         <div className="absolute inset-0 border-4 border-amber-500/20 rounded-[3rem] animate-pulse"></div>
                         <div className="absolute w-full h-[2px] bg-gradient-to-r from-transparent via-amber-400 to-transparent shadow-[0_0_20px_rgba(251,191,36,1)] animate-[scan_3.5s_ease-in-out_infinite]"></div>
                       </div>
                    )}
                    
                    {state === RitualState.DRAWING && (
                      <div className="absolute inset-0 flex flex-col items-center justify-center text-amber-200 animate-fade-in p-8 text-center">
                        <div className="w-16 h-16 border-2 border-amber-500 border-t-transparent rounded-full animate-spin mb-6"></div>
                        <p className="font-light tracking-[0.6em] text-2xl chinese-font animate-pulse">{loadingMessage}</p>
                      </div>
                    )}
                  </div>

                  {state === RitualState.PREPARING && (
                    <div className="space-y-6 animate-fade-in-up">
                      <div className="bg-white/5 p-6 rounded-[2.5rem] border border-white/10 shadow-inner backdrop-blur-sm">
                        <textarea 
                          value={question}
                          onChange={(e) => setQuestion(e.target.value)}
                          placeholder="闭上眼，在意识中映照出你的困惑..."
                          className="w-full bg-transparent focus:outline-none h-32 text-xl font-light leading-relaxed placeholder:text-slate-800 transition-all resize-none"
                        />
                      </div>
                      <button 
                        onClick={() => setState(RitualState.CONCENTRATING)} 
                        className="w-full py-6 bg-white text-black font-black rounded-[2rem] hover:bg-amber-50 active:scale-[0.98] transition-all tracking-[0.4em] shadow-2xl"
                      >
                        凝聚心智
                      </button>
                    </div>
                  )}

                  {state === RitualState.CONCENTRATING && (
                    <div className="space-y-10 py-4 animate-fade-in">
                      <div className="text-center space-y-3">
                        <p className="chinese-font text-3xl text-amber-100 tracking-widest animate-pulse">“在镜前描绘你的灵觉”</p>
                        <p className="text-[10px] uppercase tracking-[0.8em] text-slate-700">Mirror observes your every movement</p>
                      </div>
                      <div className="h-[3px] bg-white/5 rounded-full overflow-hidden mx-12 border border-white/5">
                        <div 
                          className="h-full bg-gradient-to-r from-amber-700 via-amber-300 to-amber-700 transition-all duration-300 shadow-[0_0_15px_rgba(251,191,36,0.6)]" 
                          style={{ width: `${captureProgress}%` }} 
                        />
                      </div>
                      <div className="flex justify-center">
                        <button 
                          onClick={handleDraw} 
                          disabled={captureProgress < 20} 
                          className={`px-24 py-5 rounded-full font-black tracking-[0.5em] transition-all transform active:scale-95 ${
                            captureProgress < 20 ? 'bg-slate-900 text-slate-700 cursor-not-allowed opacity-50' : 'bg-amber-500 text-black hover:scale-105 shadow-2xl shadow-amber-500/30'
                          }`}
                        >
                          完成捕捉
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          <div className={`p-10 md:p-16 flex flex-col relative transition-all duration-1000 ${state === RitualState.READING ? 'w-full bg-transparent' : 'w-full md:w-1/2 bg-black/70'}`}>
            <div className="absolute top-0 right-0 w-[500px] h-[500px] bg-amber-500/[0.02] blur-[150px] rounded-full -translate-y-1/2 translate-x-1/2 pointer-events-none"></div>
            
            {state === RitualState.READING ? (
              <div className="flex-1 space-y-20 animate-fade-in relative z-10 flex flex-col items-center">
                
                {animeImage && (
                  <div className="w-full flex flex-col items-center gap-6 animate-fade-in">
                    <div className="w-full aspect-square max-w-[400px] rounded-[4rem] overflow-hidden border border-white/5 shadow-[0_0_80px_rgba(0,0,0,0.9)] relative group">
                      <img src={animeImage} alt="Vision" className="w-full h-full object-cover transition-transform duration-[8s] group-hover:scale-110" />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent"></div>
                      <div className="absolute bottom-8 left-0 w-full text-center">
                        <span className="text-[10px] uppercase tracking-[0.5em] text-amber-200 font-bold px-6 py-3 bg-black/60 backdrop-blur-xl rounded-full border border-white/10 shadow-2xl">灵识成像 · Vision Result</span>
                      </div>
                    </div>
                  </div>
                )}

                <div className="w-full flex flex-col items-center gap-8 py-10 animate-fade-in" style={{ animationDelay: '0.4s' }}>
                   <div className="card-container w-64 aspect-[2/3] max-h-[400px] relative z-50 drop-shadow-[0_0_80px_rgba(251,191,36,0.15)]">
                     <div className="card-inner w-full h-full relative is-flipped origin-center">
                        <div className="card-front rounded-[2.5rem] bg-[#020617] border border-amber-500/10 flex items-center justify-center">
                           <span className="text-6xl opacity-5 chinese-font">命</span>
                        </div>
                        <div className="card-back rounded-[2.5rem] bg-gradient-to-br from-[#111827] via-[#020617] to-[#111827] border-2 border-amber-400/50 flex flex-col items-center justify-center p-8 shadow-2xl overflow-hidden shimmer">
                           <div className="text-[9px] tracking-[0.6em] text-amber-500/40 mb-5 uppercase font-black font-mono">Neural Oracle</div>
                           <div className="text-4xl font-bold text-amber-100 mb-3 chinese-font text-center leading-snug drop-shadow-lg">
                            {extractSection(reading, /牌名：(.+?)\s*(\n|$)/)}
                           </div>
                           <div className="text-[11px] px-6 py-2 bg-amber-500/10 rounded-full text-amber-400 border border-amber-500/20 mb-10 font-black uppercase tracking-[0.2em] text-center shadow-inner">
                            {extractSection(reading, /位置：(.+?)\s*(\n|$)/)}
                           </div>
                           <div className="w-full border-t border-white/5 pt-6 flex justify-between items-center opacity-30">
                              <span className="text-[8px] font-mono tracking-widest">VER. 0.3.5</span>
                              <span className="text-[10px]">✦</span>
                              <span className="text-[8px] font-mono tracking-widest">FATE LENS</span>
                           </div>
                        </div>
                     </div>
                   </div>
                </div>

                <div className="w-full max-w-2xl space-y-16">
                  <section className="space-y-6 bg-amber-500/[0.03] p-10 rounded-[3rem] border border-amber-500/10 backdrop-blur-xl shadow-2xl">
                    <div className="flex items-center gap-5">
                      <div className="w-12 h-12 rounded-2xl bg-amber-500/10 flex items-center justify-center border border-amber-500/20 shadow-inner">
                        <span className="text-2xl filter drop-shadow-[0_0_10px_rgba(251,191,36,0.3)]">🖐️</span>
                      </div>
                      <h3 className="text-amber-200 font-bold chinese-font text-2xl tracking-[0.2em]">命运轨迹记录</h3>
                    </div>
                    <div className="space-y-6 pl-5 border-l-2 border-amber-500/20">
                       <div className="animate-fade-in" style={{ animationDelay: '0.6s' }}>
                         <p className="text-[10px] text-amber-500/40 uppercase tracking-[0.3em] font-black mb-2 font-mono">动作捕捉 Observation</p>
                         <p className="text-slate-100 text-lg leading-relaxed font-light">{extractSection(reading, /动作捕捉：(.+?)\s*\n/)}</p>
                       </div>
                       <div className="animate-fade-in" style={{ animationDelay: '0.8s' }}>
                         <p className="text-[10px] text-amber-500/40 uppercase tracking-[0.3em] font-black mb-2 font-mono">灵性分析 Resonance</p>
                         <p className="italic text-amber-200/80 text-base font-light leading-relaxed">“{extractSection(reading, /灵性分析：(.+?)\s*\n/)}”</p>
                       </div>
                    </div>
                  </section>

                  <section className="space-y-6 animate-fade-in" style={{ animationDelay: '1s' }}>
                    <div className="flex items-center gap-5">
                       <span className="text-3xl opacity-30">🪞</span>
                       <h3 className="text-amber-100 font-bold chinese-font text-3xl tracking-[0.15em]">当下之镜</h3>
                    </div>
                    <p className="text-slate-300 leading-relaxed text-lg font-light border-l border-white/5 pl-6">
                      {extractSection(reading, /【🪞 这张牌在回应你什么】\s*([\s\S]+?)(?=\n【✨|$)/)}
                    </p>
                  </section>

                  <section className="space-y-6 animate-fade-in" style={{ animationDelay: '1.2s' }}>
                    <div className="flex items-center gap-5">
                       <span className="text-3xl text-blue-400 opacity-40">✨</span>
                       <h3 className="text-blue-100 font-bold chinese-font text-3xl tracking-[0.15em]">予你之径</h3>
                    </div>
                    <p className="text-slate-300 leading-relaxed text-lg font-light border-l border-blue-500/10 pl-6">
                      {extractSection(reading, /【✨ 给你的指引】\s*([\s\S]+?)(?=\n【🌙|$)/)}
                    </p>
                  </section>

                  <div className="py-20 border-t border-white/5 text-center space-y-10 pb-10 animate-fade-in" style={{ animationDelay: '1.4s' }}>
                    <p className="text-amber-200 italic chinese-font text-4xl leading-relaxed tracking-[0.2em] px-8 drop-shadow-[0_0_10px_rgba(251,191,36,0.2)]">
                      {extractSection(reading, /【🌙 一句话祝福】\s*([\s\S]+?)(?=\n\[VIBE|$)/)}
                    </p>
                    
                    <div className="flex flex-col sm:flex-row items-center justify-center gap-6 pt-4">
                      <button 
                        onClick={handleDownload}
                        disabled={isDownloading}
                        className="px-12 py-5 bg-white/5 hover:bg-white/10 border border-white/10 rounded-[2rem] text-slate-400 hover:text-amber-200 transition-all text-[11px] tracking-[0.5em] font-black uppercase active:scale-95 shadow-2xl backdrop-blur-md"
                      >
                        {isDownloading ? '生成中 Visionizing...' : '保存命运图卷 Save Destiny Vision'}
                      </button>

                      <button 
                        onClick={resetRitual} 
                        className="group relative px-10 py-5 text-slate-600 hover:text-amber-200 text-[11px] tracking-[0.6em] uppercase font-mono transition-all duration-500"
                      >
                        <span className="relative z-10">重置连接 Reset Ritual</span>
                        <div className="absolute bottom-4 left-10 right-10 h-[1px] bg-amber-500/30 w-0 group-hover:w-[calc(100%-5rem)] transition-all duration-500"></div>
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div className="flex-1 flex flex-col items-center justify-center text-slate-900 opacity-30 animate-pulse text-center min-h-[600px]">
                 <span className="text-[12rem] mb-8 font-thin select-none">✦</span>
                 <p className="tracking-[1.5em] uppercase text-xs font-mono ml-4">Establish Aether Link</p>
              </div>
            )}
          </div>
        </div>
      </main>

      <footer className="mt-12 text-center text-slate-900 text-[10px] tracking-[1em] uppercase opacity-40 font-mono w-full pb-8">
        Tarot Vision © Fate Mirror Engine
      </footer>
    </div>
  );
};

export default App;

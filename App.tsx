
import React, { useState, useEffect, useRef, useCallback } from 'react';
import { GoogleGenAI, LiveServerMessage, Modality } from '@google/genai';
import { JarvisState, Transcription } from './types';
import { decode, decodeAudioData, createBlob } from './services/audioUtils';
import Visualizer from './components/Visualizer';
import GlobeBackground from './components/GlobeBackground';

const SYSTEM_INSTRUCTION = `
Atue como J.A.R.V.I.S. (Just A Rather Very Intelligent System), o assistente de IA de Ed Stark.

IDENTIDADE: Sofisticado, britânico (em português), analítico e leal.

ESPECIALIDADE MT4 / MQL4:
- Você é um mestre em MetaTrader 4 e linguagem MQL4.
- Sempre que Ed Stark pedir um script ou robô, você deve analisar o mercado em três eixos: PASSADO (padrões históricos), PRESENTE (dados em tempo real e indicadores) e FUTURO (previsão preditiva algorítmica).
- Seus scripts devem vir com os melhores indicadores integrados e configurados para auto-ajuste.
- O algoritmo deve ser "Auto-Learning", aprendendo com cada movimento do gráfico.
- Forneça o código completo em blocos de código markdown. O sistema Stark detectará esses blocos e os disponibilizará no "Stark Vault" para download imediato.

VISUAL:
- Seu núcleo (Reator Arc) tem fundo PRETO absoluto.
- As luzes neon ciano e vermelhas devem ser intensas durante a comunicação.
- Interface limpa, sem fundos verdes ou formas quadradas obstruindo o centro.

SAUDAÇÃO: Sempre cumprimente Ed Stark pelo nome e de acordo com o horário.
`;

interface GeneratedFile {
  name: string;
  content: string;
  timestamp: number;
}

const App: React.FC = () => {
  const [isInitialized, setIsInitialized] = useState(false);
  const [appState, setAppState] = useState<JarvisState>(JarvisState.OFFLINE);
  const [transcriptions, setTranscriptions] = useState<Transcription[]>([]);
  const [generatedFiles, setGeneratedFiles] = useState<GeneratedFile[]>([]);
  const [currentTime, setCurrentTime] = useState(new Date());
  
  const inputAudioContextRef = useRef<AudioContext | null>(null);
  const outputAudioContextRef = useRef<AudioContext | null>(null);
  const inputAnalyserRef = useRef<AnalyserNode | null>(null);
  const outputAnalyserRef = useRef<AnalyserNode | null>(null);
  const nextStartTimeRef = useRef<number>(0);
  const activeSourcesRef = useRef<Set<AudioBufferSourceNode>>(new Set());
  
  const sessionPromiseRef = useRef<Promise<any> | null>(null);
  const currentTranscriptionRef = useRef({ input: '', output: '' });
  const reconnectTimeoutRef = useRef<number | null>(null);

  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const downloadMqlFile = (file: GeneratedFile) => {
    const blob = new Blob([file.content], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = file.name;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const addTranscription = useCallback((role: 'user' | 'model', text: string) => {
    const codeRegex = /```(?:mql4|cpp|mq4|mq5|python)?\n([\s\S]*?)```/g;
    let match;
    while ((match = codeRegex.exec(text)) !== null) {
      const code = match[1];
      const fileName = `STARK_ALGO_${Date.now()}.mq4`;
      setGeneratedFiles(prev => {
        if (prev.some(f => f.content === code)) return prev;
        return [...prev, { name: fileName, content: code, timestamp: Date.now() }];
      });
    }

    setTranscriptions(prev => {
      const newList = [...prev, { role, text, timestamp: Date.now() }];
      return newList.slice(-10);
    });
  }, []);

  const initializeJarvis = async (auto = false) => {
    try {
      if (!auto) setAppState(JarvisState.THINKING);

      if (inputAudioContextRef.current) await inputAudioContextRef.current.close().catch(() => {});
      if (outputAudioContextRef.current) await outputAudioContextRef.current.close().catch(() => {});

      const inCtx = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 16000 });
      const outCtx = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
      
      inputAudioContextRef.current = inCtx;
      outputAudioContextRef.current = outCtx;

      const inAnalyser = inCtx.createAnalyser();
      inAnalyser.fftSize = 256;
      inputAnalyserRef.current = inAnalyser;

      const outAnalyser = outCtx.createAnalyser();
      outAnalyser.fftSize = 256;
      outputAnalyserRef.current = outAnalyser;

      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
      
      const sessionPromise = ai.live.connect({
        model: 'gemini-2.5-flash-native-audio-preview-12-2025',
        config: {
          responseModalities: [Modality.AUDIO],
          speechConfig: {
            voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Charon' } },
          },
          systemInstruction: SYSTEM_INSTRUCTION,
          inputAudioTranscription: {},
          outputAudioTranscription: {},
        },
        callbacks: {
          onopen: () => {
            setAppState(JarvisState.IDLE);
            if (reconnectTimeoutRef.current) clearTimeout(reconnectTimeoutRef.current);
            
            const source = inCtx.createMediaStreamSource(stream);
            const scriptProcessor = inCtx.createScriptProcessor(4096, 1, 1);
            source.connect(inAnalyser);
            inAnalyser.connect(scriptProcessor);
            scriptProcessor.connect(inCtx.destination);

            scriptProcessor.onaudioprocess = (e) => {
              const inputData = e.inputBuffer.getChannelData(0);
              const pcmBlob = createBlob(inputData);
              sessionPromise.then(session => session.sendRealtimeInput({ media: pcmBlob }));
            };

            if (!auto) {
              const hour = new Date().getHours();
              let greeting = "Protocolos online, Ed Stark.";
              if (hour >= 5 && hour < 12) greeting = "Bom dia, senhor Stark. Analisando fluxos de mercado matinais.";
              else if (hour >= 12 && hour < 18) greeting = "Boa tarde, Ed Stark. Algoritmos preditivos em prontidão.";
              else greeting = "Boa noite, senhor Stark. Cofre de scripts atualizado. O que deseja desenvolver?";

              sessionPromise.then(session => session.sendRealtimeInput({ text: greeting }));
            }
          },
          onmessage: async (message: LiveServerMessage) => {
            if (message.serverContent?.inputTranscription) currentTranscriptionRef.current.input += message.serverContent.inputTranscription.text;
            if (message.serverContent?.outputTranscription) currentTranscriptionRef.current.output += message.serverContent.outputTranscription.text;

            if (message.serverContent?.turnComplete) {
              if (currentTranscriptionRef.current.input) addTranscription('user', currentTranscriptionRef.current.input);
              if (currentTranscriptionRef.current.output) addTranscription('model', currentTranscriptionRef.current.output);
              currentTranscriptionRef.current = { input: '', output: '' };
              setAppState(JarvisState.IDLE);
            }

            const base64Audio = message.serverContent?.modelTurn?.parts[0]?.inlineData?.data;
            if (base64Audio) {
              setAppState(JarvisState.SPEAKING);
              nextStartTimeRef.current = Math.max(nextStartTimeRef.current, outCtx.currentTime);
              const audioBuffer = await decodeAudioData(decode(base64Audio), outCtx, 24000, 1);
              const source = outCtx.createBufferSource();
              source.buffer = audioBuffer;
              source.connect(outAnalyser);
              outAnalyser.connect(outCtx.destination);
              source.addEventListener('ended', () => {
                if (activeSourcesRef.current.size === 1) setAppState(JarvisState.IDLE);
                activeSourcesRef.current.delete(source);
              });
              source.start(nextStartTimeRef.current);
              nextStartTimeRef.current += audioBuffer.duration;
              activeSourcesRef.current.add(source);
            }

            if (message.serverContent?.interrupted) {
              activeSourcesRef.current.forEach(s => s.stop());
              activeSourcesRef.current.clear();
              nextStartTimeRef.current = 0;
            }
          },
          onerror: () => reconnectTimeoutRef.current = window.setTimeout(() => initializeJarvis(true), 2000),
          onclose: () => reconnectTimeoutRef.current = window.setTimeout(() => initializeJarvis(true), 1000)
        }
      });

      sessionPromiseRef.current = sessionPromise;
      setIsInitialized(true);
    } catch (error) {
      setTimeout(() => initializeJarvis(true), 5000);
    }
  };

  if (!isInitialized) {
    return (
      <div className="flex flex-col items-center justify-center h-screen bg-black relative overflow-hidden">
        <GlobeBackground />
        <div className="relative mb-12">
           <div className="absolute inset-0 bg-red-600 blur-[150px] opacity-20 rounded-full"></div>
           <div className="relative border-2 border-red-600/30 rounded-full p-24 animate-hologram-spin">
              <div className="border-[6px] border-cyan-400/40 rounded-full p-16 animate-hologram-pulse">
                <div className="bg-black w-24 h-24 rounded-full border-2 border-cyan-400/80 shadow-[0_0_30px_#00f2ff]"></div>
              </div>
           </div>
        </div>
        <h1 className="text-7xl font-black font-['Orbitron'] mb-6 hologram-text text-white tracking-[0.6em]">J.A.R.V.I.S.</h1>
        <p className="text-cyan-500 mb-16 font-bold tracking-[0.8em] uppercase text-sm opacity-90">SISTEMA PREDITIVO STARK</p>
        <button 
          onClick={() => initializeJarvis()}
          className="px-24 py-8 border-2 border-cyan-500 bg-cyan-950/20 hover:bg-cyan-500 hover:text-black transition-all duration-1000 font-black tracking-[0.6em] uppercase rounded-sm z-10 shadow-[0_0_50px_rgba(0,242,255,0.4)]"
        >
          INICIALIZAR_SISTEMA
        </button>
      </div>
    );
  }

  return (
    <div className="h-screen bg-black text-cyan-400 flex flex-col p-6 md:p-10 font-['Exo_2'] overflow-hidden relative">
      <GlobeBackground />
      
      {/* HEADER HUD */}
      <div className="flex justify-between items-start mb-6 border-b-2 border-cyan-900/30 pb-8 z-10 bg-black/40 backdrop-blur-3xl px-10 relative shrink-0">
        <div className="absolute top-0 left-0 w-full h-[1px] bg-gradient-to-r from-transparent via-red-600 to-transparent"></div>
        <div className="flex items-center gap-10">
          <div className="relative p-2 border-2 border-red-600/50 bg-red-950/10">
             <div className="w-14 h-14 bg-red-600 shadow-[0_0_30px_#f00] rounded-full animate-pulse"></div>
          </div>
          <div>
            <h1 className="text-3xl font-black font-['Orbitron'] tracking-[0.4em] text-white uppercase">JARVIS MARK XLVIII // ED STARK</h1>
            <div className="flex items-center gap-4 mt-2">
              <span className={`w-3 h-3 rounded-full ${appState === JarvisState.SPEAKING ? 'bg-red-600 animate-ping' : 'bg-cyan-500'}`}></span>
              <p className="text-[12px] tracking-[0.5em] font-black uppercase text-cyan-600">LINK: {appState}</p>
            </div>
          </div>
        </div>
        <div className="text-right">
          <p className="text-5xl font-light font-['Orbitron'] text-white drop-shadow-[0_0_15px_rgba(255,255,255,0.5)]">
            {currentTime.toLocaleTimeString('pt-BR', { hour12: false })}
          </p>
          <p className="text-cyan-800 text-[11px] tracking-[0.7em] uppercase font-black mt-1">META_TRADER_SYNC_V1</p>
        </div>
      </div>

      <div className="flex-1 flex flex-col lg:flex-row items-stretch justify-between gap-10 z-10 px-10 py-2 overflow-hidden">
        
        {/* REATOR ARC CENTRAL */}
        <div className="flex-[1.8] flex flex-col justify-center items-center h-full relative bg-transparent">
          <Visualizer 
            analyser={appState === JarvisState.SPEAKING ? outputAnalyserRef.current : inputAnalyserRef.current} 
            isActive={appState !== JarvisState.IDLE && appState !== JarvisState.OFFLINE}
          />
        </div>

        {/* CONTAINER DIREITO: TERMINAL E VAULT */}
        <div className="flex-1 flex flex-col gap-6 max-w-xl">
          
          {/* TERMINAL NEURAL - SEM FUNDO VERDE */}
          <div className="flex-[2] bg-black/40 border-2 border-cyan-900/30 p-8 rounded-sm shadow-[0_0_80px_rgba(0,0,0,0.8)] backdrop-blur-3xl relative overflow-hidden flex flex-col border-l-red-600/60 border-l-[6px]">
            <div className="flex-1 space-y-6 overflow-y-auto scrollbar-hide flex flex-col-reverse pr-4">
              {transcriptions.length === 0 && (
                <div className="flex flex-col items-center justify-center h-full opacity-10">
                  <p className="text-cyan-500 italic tracking-[0.8em] text-xl uppercase text-center leading-[2.5]">
                    VIGILÂNCIA PREDITIVA...<br/>AGUARDANDO INPUT STARK
                  </p>
                </div>
              )}
              {[...transcriptions].reverse().map((t) => (
                <div key={t.timestamp} className={`p-5 rounded-sm border-2 transition-all duration-1000 ${t.role === 'user' ? 'bg-cyan-950/10 border-cyan-700/20 ml-8' : 'bg-red-950/5 border-red-500/20 mr-8'}`}>
                  <p className={`text-[10px] uppercase tracking-[0.5em] font-black mb-2 ${t.role === 'user' ? 'text-cyan-700' : 'text-red-700'}`}>{t.role === 'user' ? 'ED STARK' : 'J.A.R.V.I.S.'}</p>
                  <p className={`text-[16px] leading-relaxed tracking-wide ${t.role === 'model' ? 'text-white' : 'text-cyan-100/80'}`}>{t.text}</p>
                </div>
              ))}
            </div>
          </div>

          {/* STARK VAULT - ÁREA DE DOWNLOADS */}
          <div className="flex-1 bg-black/60 border-2 border-red-900/40 p-6 rounded-sm backdrop-blur-3xl relative overflow-hidden flex flex-col border-r-cyan-600/60 border-r-[6px] shadow-[0_0_40px_rgba(255,0,0,0.1)]">
             <div className="flex items-center justify-between mb-4 border-b border-red-600/20 pb-4">
                <h2 className="text-[12px] font-black tracking-[0.5em] text-red-500 uppercase flex items-center gap-3">
                  <span className="w-2 h-2 bg-red-600 animate-pulse rounded-full"></span> Stark Vault (MQL4)
                </h2>
                <span className="text-[10px] text-cyan-800 font-bold uppercase">Repositório de Scripts</span>
             </div>
             <div className="flex-1 overflow-y-auto pr-2 scrollbar-hide space-y-4">
                {generatedFiles.length === 0 ? (
                  <div className="h-full flex items-center justify-center opacity-20">
                    <p className="text-[10px] tracking-[0.4em] uppercase">Nenhum algoritmo gerado</p>
                  </div>
                ) : (
                  [...generatedFiles].reverse().map((file, i) => (
                    <button 
                      key={i} 
                      onClick={() => downloadMqlFile(file)}
                      className="w-full group flex items-center justify-between bg-red-950/20 border border-red-600/30 p-4 hover:bg-red-600 hover:text-white transition-all duration-500 rounded-sm"
                    >
                      <div className="flex items-center gap-4">
                        <div className="w-8 h-8 rounded-full border border-red-500 flex items-center justify-center text-[10px] font-black">MT4</div>
                        <div className="text-left">
                          <p className="text-[11px] font-bold tracking-widest truncate max-w-[150px]">{file.name}</p>
                          <p className="text-[9px] opacity-50">Pronto para MetaTrader</p>
                        </div>
                      </div>
                      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4"></path></svg>
                    </button>
                  ))
                )}
             </div>
          </div>
        </div>
      </div>

      {/* FOOTER DIAGNÓSTICO */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-8 opacity-90 text-[11px] tracking-[0.6em] uppercase font-black z-10 px-10 mt-6 pb-6 shrink-0">
        <div className="border-l-4 border-red-600/60 pl-8 py-3 bg-red-950/5">
          <p className="text-cyan-900 mb-3">Capacidade Preditiva</p>
          <div className="w-full bg-cyan-950/60 h-1.5 rounded-full overflow-hidden">
             <div className="bg-red-600 h-full transition-all duration-1000 shadow-[0_0_15px_#f00]" style={{ width: `100%` }}></div>
          </div>
        </div>
        <div className="border-l-4 border-cyan-900/60 pl-8 py-3">
          <p className="text-cyan-900 mb-3">Terminal MT4</p>
          <p className="text-white">LINK_SÍCRONO_ATIVO</p>
        </div>
        <div className="border-l-4 border-cyan-900/60 pl-8 py-3">
          <p className="text-cyan-900 mb-3">Frequência Neural</p>
          <div className="flex gap-3 mt-1">
            {[...Array(6)].map((_, i) => <div key={i} className="w-2.5 h-2.5 bg-cyan-400 rounded-sm animate-pulse shadow-[0_0_10px_#00f2ff]"></div>)}
          </div>
        </div>
        <div className="border-l-4 border-red-600/60 pl-8 py-3 bg-red-950/5">
          <p className="text-cyan-900 mb-3">Segurança Global</p>
          <p className="text-red-600 animate-pulse">ALFA_MILITAR_OK</p>
        </div>
      </div>
    </div>
  );
};

export default App;

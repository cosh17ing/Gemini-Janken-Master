import React, { useState, useCallback, useRef } from 'react';
import { JankenMove, GameResult, GameState } from './types';
import { analyzeHandImage, generateSpeech } from './services/geminiService';
import { playPcmAudio } from './utils/audio';
import { Button } from './components/Button';

// Move logic
const MOVES = [JankenMove.ROCK, JankenMove.PAPER, JankenMove.SCISSORS];

const MOVE_ICONS: Record<JankenMove, string> = {
  [JankenMove.ROCK]: '✊',
  [JankenMove.PAPER]: '✋',
  [JankenMove.SCISSORS]: '✌️',
  [JankenMove.UNKNOWN]: '❓',
};

const MOVE_NAMES: Record<JankenMove, string> = {
  [JankenMove.ROCK]: 'Rock',
  [JankenMove.PAPER]: 'Paper',
  [JankenMove.SCISSORS]: 'Scissors',
  [JankenMove.UNKNOWN]: 'Unknown',
};

const determineWinner = (p1: JankenMove, p2: JankenMove): GameResult => {
  if (p1 === p2) return GameResult.DRAW;
  if (
    (p1 === JankenMove.ROCK && p2 === JankenMove.SCISSORS) ||
    (p1 === JankenMove.PAPER && p2 === JankenMove.ROCK) ||
    (p1 === JankenMove.SCISSORS && p2 === JankenMove.PAPER)
  ) {
    return GameResult.WIN;
  }
  return GameResult.LOSE;
};

const App: React.FC = () => {
  const [gameState, setGameState] = useState<GameState>({
    score: 0,
    playerMove: null,
    aiMove: null,
    result: GameResult.PENDING,
    history: [],
    isProcessing: false,
    commentary: "Ready to play! Choose your move or upload a photo.",
  });

  const [lastAnalysisImage, setLastAnalysisImage] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const speak = useCallback(async (text: string) => {
    try {
      const audioData = await generateSpeech(text);
      if (audioData) {
        await playPcmAudio(audioData);
      }
    } catch (e) {
      console.error("TTS Error", e);
    }
  }, []);

  const playRound = useCallback(async (playerMove: JankenMove, customCommentary?: string) => {
    setGameState(prev => ({ ...prev, isProcessing: true }));

    // AI Logic: Random move
    const aiMove = MOVES[Math.floor(Math.random() * MOVES.length)];
    const result = determineWinner(playerMove, aiMove);

    let newScore = gameState.score;
    let resultText = "";
    
    if (result === GameResult.WIN) {
      newScore += 10;
      resultText = "You Win! +10 Points.";
    } else if (result === GameResult.LOSE) {
      resultText = "You Lose!";
    } else {
      resultText = "It's a Draw!";
    }

    const finalCommentary = customCommentary 
      ? `${customCommentary} I chose ${MOVE_NAMES[aiMove]}. ${resultText}`
      : `You chose ${MOVE_NAMES[playerMove]}. I chose ${MOVE_NAMES[aiMove]}. ${resultText}`;

    setGameState(prev => ({
      ...prev,
      score: newScore,
      playerMove,
      aiMove,
      result,
      isProcessing: false,
      commentary: finalCommentary,
      history: [result, ...prev.history].slice(0, 5)
    }));

    // Trigger TTS
    await speak(finalCommentary);

  }, [gameState.score, speak]);

  const handleManualMove = (move: JankenMove) => {
    setLastAnalysisImage(null);
    playRound(move);
  };

  const handleFileUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    // Reset file input so same file can be selected again if needed
    event.target.value = '';

    setGameState(prev => ({ 
      ...prev, 
      isProcessing: true, 
      commentary: "Analyzing your image... please wait." 
    }));

    const reader = new FileReader();
    reader.onloadend = async () => {
      const base64String = reader.result as string;
      const base64Data = base64String.split(',')[1];
      
      setLastAnalysisImage(base64String);

      // Analyze with Gemini
      const analysis = await analyzeHandImage(base64Data, file.type);
      
      if (analysis.move === JankenMove.UNKNOWN) {
        const msg = `I see: ${analysis.description}. But I couldn't identify a Rock, Paper, or Scissors hand!`;
        setGameState(prev => ({
          ...prev,
          isProcessing: false,
          commentary: msg
        }));
        await speak(msg);
      } else {
        // Proceed to game with identified move
        await playRound(analysis.move, `I see ${analysis.description}. That looks like ${MOVE_NAMES[analysis.move]}!`);
      }
    };
    reader.readAsDataURL(file);
  };

  const triggerFileUpload = () => {
    fileInputRef.current?.click();
  };

  const getResultColor = (res: GameResult) => {
    switch (res) {
      case GameResult.WIN: return "text-green-400";
      case GameResult.LOSE: return "text-red-400";
      case GameResult.DRAW: return "text-yellow-400";
      default: return "text-slate-400";
    }
  };

  return (
    <div className="min-h-screen bg-slate-900 flex flex-col items-center justify-start p-4 md:p-8 max-w-4xl mx-auto">
      
      {/* Header & Score */}
      <header className="w-full flex justify-between items-center mb-8 bg-slate-800 p-4 rounded-2xl shadow-xl border border-slate-700">
        <div className="flex items-center gap-3">
          <span className="material-icons text-purple-400 text-3xl">sports_esports</span>
          <h1 className="text-xl md:text-2xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-purple-400 to-pink-400">
            Janken Master
          </h1>
        </div>
        <div className="flex flex-col items-end">
          <span className="text-slate-400 text-xs font-semibold uppercase tracking-wider">Score</span>
          <span className="text-3xl font-mono font-bold text-yellow-400">{gameState.score}</span>
        </div>
      </header>

      {/* Main Game Stage */}
      <main className="w-full grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
        
        {/* Left: Player Side */}
        <div className="bg-slate-800/50 rounded-3xl p-6 border border-slate-700 flex flex-col items-center justify-center min-h-[300px] relative overflow-hidden group">
          <h2 className="text-slate-400 uppercase tracking-widest text-sm font-bold mb-4">You</h2>
          
          {lastAnalysisImage ? (
            <div className="relative w-48 h-48 mb-4">
               <img src={lastAnalysisImage} alt="Your upload" className="w-full h-full object-cover rounded-xl border-2 border-indigo-500 shadow-lg shadow-indigo-500/20" />
               {gameState.playerMove && (
                 <div className="absolute -bottom-4 -right-4 bg-slate-900 border border-slate-600 rounded-full w-16 h-16 flex items-center justify-center text-3xl shadow-xl">
                   {MOVE_ICONS[gameState.playerMove]}
                 </div>
               )}
            </div>
          ) : (
            <div className={`text-9xl transition-transform duration-500 ${gameState.isProcessing ? 'animate-bounce' : ''}`}>
              {gameState.playerMove ? MOVE_ICONS[gameState.playerMove] : '👤'}
            </div>
          )}
          
          <div className="mt-4 font-bold text-xl text-indigo-300">
            {gameState.playerMove ? MOVE_NAMES[gameState.playerMove] : "Waiting..."}
          </div>
        </div>

        {/* Right: AI Side */}
        <div className="bg-slate-800/50 rounded-3xl p-6 border border-slate-700 flex flex-col items-center justify-center min-h-[300px]">
          <h2 className="text-slate-400 uppercase tracking-widest text-sm font-bold mb-4">Gemini AI</h2>
          <div className={`text-9xl transition-all duration-500 ${gameState.isProcessing ? 'opacity-50 blur-sm scale-90' : 'scale-100'}`}>
            {gameState.aiMove ? MOVE_ICONS[gameState.aiMove] : '🤖'}
          </div>
          <div className="mt-4 font-bold text-xl text-purple-300">
            {gameState.aiMove ? MOVE_NAMES[gameState.aiMove] : "Thinking..."}
          </div>
        </div>
      </main>

      {/* Result & Commentary */}
      <section className="w-full mb-8 text-center bg-slate-800 rounded-xl p-6 border border-slate-700 shadow-lg">
        <h3 className={`text-3xl font-black uppercase mb-2 ${getResultColor(gameState.result)}`}>
           {gameState.result === GameResult.PENDING ? "Start Game" : 
            gameState.result === GameResult.WIN ? "VICTORY" : 
            gameState.result === GameResult.LOSE ? "DEFEAT" : "DRAW"}
        </h3>
        <p className="text-slate-300 italic min-h-[3rem] flex items-center justify-center">
          "{gameState.commentary}"
        </p>
      </section>

      {/* Controls */}
      <section className="w-full">
        <div className="grid grid-cols-3 gap-3 md:gap-6 mb-6">
          <Button 
            onClick={() => handleManualMove(JankenMove.ROCK)} 
            disabled={gameState.isProcessing}
            className="flex-col py-6 text-2xl"
          >
            <span>✊</span>
            <span className="text-sm font-normal">Rock</span>
          </Button>
          <Button 
            onClick={() => handleManualMove(JankenMove.PAPER)}
            disabled={gameState.isProcessing}
            className="flex-col py-6 text-2xl"
          >
            <span>✋</span>
            <span className="text-sm font-normal">Paper</span>
          </Button>
          <Button 
            onClick={() => handleManualMove(JankenMove.SCISSORS)}
            disabled={gameState.isProcessing}
            className="flex-col py-6 text-2xl"
          >
            <span>✌️</span>
            <span className="text-sm font-normal">Scissors</span>
          </Button>
        </div>

        <div className="relative">
          <div className="absolute inset-0 flex items-center">
            <div className="w-full border-t border-slate-700"></div>
          </div>
          <div className="relative flex justify-center text-sm">
            <span className="px-2 bg-slate-900 text-slate-500">OR</span>
          </div>
        </div>

        <div className="mt-6 flex justify-center">
           <input 
             type="file" 
             ref={fileInputRef} 
             onChange={handleFileUpload} 
             accept="image/*" 
             className="hidden" 
           />
           <Button 
             variant="secondary" 
             className="w-full md:w-auto min-w-[300px]"
             onClick={triggerFileUpload}
             isLoading={gameState.isProcessing}
           >
             <span className="material-icons">camera_alt</span>
             Use Photo Hand (Analyze Image)
           </Button>
        </div>
      </section>
      
      {/* Footer Info */}
      <footer className="mt-12 text-slate-500 text-xs text-center">
        Powered by Gemini 3 Pro (Vision) & Gemini 2.5 Flash (TTS)
      </footer>
    </div>
  );
};

export default App;

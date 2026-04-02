import React, { useState, useEffect } from 'react';
import { Sparkles, Camera, ArrowRight, Loader2, RefreshCw, Layers, Instagram, Layout, Image as ImageIcon, Download, Maximize2, CheckCircle2, Info, Copy, History, Trash2, ExternalLink } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { ImageUpload } from './components/ImageUpload';
import { PhotoshootGallery } from './components/PhotoshootGallery';
import { generatePhotoshoot, generateInstagramPost, generateBanner, analyzeProductImage, type ProductAnalysis } from './services/ai';
import { cn } from './lib/utils';

interface PhotoshootResult {
  angle: string;
  url: string;
}

interface SavedSession {
  id: string;
  timestamp: number;
  image: string;
  analysis: ProductAnalysis;
  results: PhotoshootResult[];
  type: AppSection;
}

const LOADING_MESSAGES = [
  "Step 1: Analyzing garment details and fabric...",
  "Step 1: Detecting color palette and patterns...",
  "Step 2: Selecting the perfect model for your garment...",
  "Step 2: Setting up studio lighting and softboxes...",
  "Step 2: Capturing high-resolution 4K shots...",
  "Step 3: Designing professional ad layouts...",
  "Step 3: Finalizing the high-end aesthetic..."
];

type AppSection = 'photoshoot' | 'instagram' | 'banner' | 'history';

export default function App() {
  const [activeSection, setActiveSection] = useState<AppSection>('photoshoot');
  const [image, setImage] = useState<string | null>(null);
  const [mimeType, setMimeType] = useState<string>('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [results, setResults] = useState<PhotoshootResult[]>([]);
  const [loadingMessageIndex, setLoadingMessageIndex] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [analysis, setAnalysis] = useState<ProductAnalysis | null>(null);
  const [history, setHistory] = useState<SavedSession[]>([]);
  const [copyStatus, setCopyStatus] = useState<string | null>(null);

  // Instagram specific state
  const [instaPrompt, setInstaPrompt] = useState('');
  const [instaStyle, setInstaStyle] = useState('Minimal Luxury');

  // Banner specific state
  const [bannerPrompt, setBannerPrompt] = useState('SUMMER SALE\nUP TO 50% OFF');
  const [bannerWidth, setBannerWidth] = useState(1200);
  const [bannerHeight, setBannerHeight] = useState(628);

  // Load history from localStorage
  useEffect(() => {
    try {
      const savedHistory = localStorage.getItem('vogue_ai_history');
      if (savedHistory) {
        setHistory(JSON.parse(savedHistory));
      }
    } catch (e) {
      console.error("Failed to load history from localStorage", e);
    }
  }, []);

  // Save history to localStorage with quota management
  useEffect(() => {
    const saveHistory = (data: SavedSession[]) => {
      try {
        localStorage.setItem('vogue_ai_history', JSON.stringify(data));
      } catch (e: any) {
        if (e.name === 'QuotaExceededError' || e.code === 22 || e.code === 1014) {
          // If quota exceeded, remove the oldest item and try again
          if (data.length > 1) {
            console.warn("Storage quota exceeded, removing oldest history item...");
            const truncatedHistory = data.slice(0, -1);
            setHistory(truncatedHistory);
            // The next useEffect cycle will try to save the truncated history
          } else {
            console.error("Storage quota exceeded even with 1 item. History cannot be saved.");
          }
        } else {
          console.error("Failed to save history to localStorage", e);
        }
      }
    };

    saveHistory(history);
  }, [history]);

  useEffect(() => {
    let interval: any;
    if (isGenerating) {
      interval = setInterval(() => {
        setLoadingMessageIndex((prev) => (prev + 1) % LOADING_MESSAGES.length);
      }, 3000);
    }
    return () => clearInterval(interval);
  }, [isGenerating]);

  const handleUpload = (_file: File, base64: string) => {
    setImage(base64);
    setMimeType(_file.type);
    setAnalysis(null);
    setError(null);
  };

  const handleClear = () => {
    setImage(null);
    setMimeType('');
    setResults([]);
    setAnalysis(null);
    setError(null);
  };

  const saveToHistory = (newResults: PhotoshootResult[], currentAnalysis: ProductAnalysis) => {
    if (!image) return;
    const session: SavedSession = {
      id: Date.now().toString(),
      timestamp: Date.now(),
      image,
      analysis: currentAnalysis,
      results: newResults,
      type: activeSection,
    };
    setHistory(prev => {
      const newHistory = [session, ...prev];
      // Keep only the most recent 10 items to prevent storage issues
      return newHistory.slice(0, 10);
    });
  };

  const deleteFromHistory = (id: string) => {
    setHistory(prev => prev.filter(s => s.id !== id));
  };

  const loadFromHistory = (session: SavedSession) => {
    setImage(session.image);
    setAnalysis(session.analysis);
    setResults(session.results);
    setActiveSection(session.type);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const copyToClipboard = async (text: string, label: string) => {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
        setCopyStatus(label);
        setTimeout(() => setCopyStatus(null), 2000);
      } else {
        throw new Error("Clipboard API not available");
      }
    } catch (err) {
      console.error("Failed to copy:", err);
      // Fallback or just ignore
    }
  };

  const handleGenerate = async () => {
    setIsGenerating(true);
    setResults([]);
    setError(null);

    try {
      let currentAnalysis = analysis;
      
      // Step 1: Image Analysis (if not already done)
      if (image && !currentAnalysis) {
        setLoadingMessageIndex(0);
        currentAnalysis = await analyzeProductImage(image, mimeType);
        setAnalysis(currentAnalysis);
      }

      let newResults: PhotoshootResult[] = [];

      if (activeSection === 'photoshoot') {
        if (!image || !currentAnalysis) throw new Error("Please upload a product image.");
        const angles: ("front" | "side" | "back" | "close-up")[] = ["front", "side", "back", "close-up"];
        
        // Generate all angles in parallel for much faster results
        const photoshootPromises = angles.map(async (angle) => {
          const url = await generatePhotoshoot(image, mimeType, angle, currentAnalysis!);
          return { angle, url };
        });

        newResults = await Promise.all(photoshootPromises);
        setResults(newResults);
      } else if (activeSection === 'instagram') {
        const url = await generateInstagramPost(instaPrompt, instaStyle, image || undefined, mimeType || undefined);
        newResults = [{ angle: 'Instagram Post', url }];
        setResults(newResults);
      } else if (activeSection === 'banner') {
        const url = await generateBanner(bannerPrompt, bannerWidth, bannerHeight, currentAnalysis || undefined, image || undefined, mimeType || undefined);
        newResults = [{ angle: 'Smart Banner', url }];
        setResults(newResults);
      }

      if (currentAnalysis && newResults.length > 0) {
        saveToHistory(newResults, currentAnalysis);
      }
    } catch (err: any) {
      console.error("Generation failed:", err);
      setError(err.message || "Something went wrong. Please try again.");
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FDFDFD] text-neutral-900 font-sans selection:bg-neutral-900 selection:text-white">
      {/* Navigation */}
      <nav className="sticky top-0 z-50 bg-white/80 backdrop-blur-md border-b border-neutral-100 px-6 py-4">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 bg-black rounded flex items-center justify-center">
              <span className="text-white font-serif font-bold text-lg italic">V</span>
            </div>
            <span className="font-serif text-xl font-bold tracking-tighter uppercase italic">VogueAI</span>
          </div>
          
          <div className="hidden md:flex items-center gap-4 p-1 bg-neutral-100 rounded-full">
            <button 
              onClick={() => setActiveSection('photoshoot')}
              className={cn(
                "px-4 py-1.5 rounded-full text-[10px] uppercase tracking-widest font-bold transition-all",
                activeSection === 'photoshoot' ? "bg-white text-black shadow-sm" : "text-neutral-500 hover:text-black"
              )}
            >
              Photoshoot
            </button>
            <button 
              onClick={() => setActiveSection('instagram')}
              className={cn(
                "px-4 py-1.5 rounded-full text-[10px] uppercase tracking-widest font-bold transition-all",
                activeSection === 'instagram' ? "bg-white text-black shadow-sm" : "text-neutral-500 hover:text-black"
              )}
            >
              Instagram
            </button>
            <button 
              onClick={() => setActiveSection('banner')}
              className={cn(
                "px-4 py-1.5 rounded-full text-[10px] uppercase tracking-widest font-bold transition-all",
                activeSection === 'banner' ? "bg-white text-black shadow-sm" : "text-neutral-500 hover:text-black"
              )}
            >
              Smart Banner
            </button>
            <button 
              onClick={() => setActiveSection('history')}
              className={cn(
                "px-4 py-1.5 rounded-full text-[10px] uppercase tracking-widest font-bold transition-all flex items-center gap-2",
                activeSection === 'history' ? "bg-white text-black shadow-sm" : "text-neutral-500 hover:text-black"
              )}
            >
              <History size={12} />
              History
            </button>
          </div>

          <button 
            onClick={handleClear}
            className="p-2 hover:bg-neutral-100 rounded-full transition-colors"
          >
            <RefreshCw size={18} className={cn(isGenerating && "animate-spin")} />
          </button>
        </div>
      </nav>

      <main className="max-w-7xl mx-auto px-6 py-12">
        {activeSection === 'history' ? (
          <div className="space-y-12">
            <div className="text-center mb-12">
              <h1 className="text-5xl font-serif font-medium mb-4">Your Studio History</h1>
              <p className="text-neutral-500">Access and download your previously generated assets.</p>
            </div>
            
            {history.length === 0 ? (
              <div className="text-center py-20 bg-neutral-50 rounded-3xl border border-dashed border-neutral-200">
                <History className="mx-auto text-neutral-300 mb-4" size={48} />
                <p className="text-neutral-400 font-medium">No saved sessions yet.</p>
                <button 
                  onClick={() => setActiveSection('photoshoot')}
                  className="mt-4 text-black font-bold text-xs uppercase tracking-widest hover:underline"
                >
                  Start Creating
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
                {history.map((session) => (
                  <motion.div 
                    key={session.id}
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    className="bg-white border border-neutral-100 rounded-3xl overflow-hidden shadow-sm hover:shadow-md transition-all group"
                  >
                    <div className="aspect-[4/5] relative overflow-hidden bg-neutral-100">
                      <img 
                        src={session.results[0]?.url || session.image} 
                        className="w-full h-full object-cover"
                        referrerPolicy="no-referrer"
                      />
                      <div className="absolute top-4 left-4 px-3 py-1 bg-black/50 backdrop-blur-md rounded-full text-[10px] text-white font-bold uppercase tracking-widest">
                        {session.type}
                      </div>
                      <button 
                        onClick={() => deleteFromHistory(session.id)}
                        className="absolute top-4 right-4 p-2 bg-white/10 backdrop-blur-md rounded-full text-white hover:bg-red-500 transition-colors opacity-0 group-hover:opacity-100"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                    <div className="p-6 space-y-4">
                      <div>
                        <h3 className="font-medium text-lg truncate">{session.analysis.shopifyTitle}</h3>
                        <p className="text-xs text-neutral-400">{new Date(session.timestamp).toLocaleDateString()}</p>
                      </div>
                      <button 
                        onClick={() => loadFromHistory(session)}
                        className="w-full py-3 bg-neutral-100 rounded-xl text-xs font-bold uppercase tracking-widest hover:bg-neutral-200 transition-colors flex items-center justify-center gap-2"
                      >
                        <ExternalLink size={14} />
                        View Session
                      </button>
                    </div>
                  </motion.div>
                ))}
              </div>
            )}
          </div>
        ) : (
          <>
            {/* Hero Section */}
        <div className="text-center mb-16">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="inline-flex items-center gap-2 px-4 py-1.5 bg-neutral-100 rounded-full text-[10px] font-bold uppercase tracking-widest text-neutral-600 mb-6"
          >
            <Sparkles size={12} />
            <span>3-Step Intelligent Creative Studio</span>
          </motion.div>
          
          <motion.h1 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="text-5xl md:text-7xl font-serif font-medium tracking-tight mb-6"
          >
            {activeSection === 'photoshoot' && <>Intelligent Photoshoots <br /><span className="italic text-neutral-400">100% Accuracy</span></>}
            {activeSection === 'instagram' && <>Viral Instagram Posts <br /><span className="italic text-neutral-400">Ad-Ready</span></>}
            {activeSection === 'banner' && <>Smart Ad Banners <br /><span className="italic text-neutral-400">Fixed Layout</span></>}
          </motion.h1>
          
          <motion.p 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
            className="max-w-2xl mx-auto text-neutral-500 text-lg leading-relaxed"
          >
            {activeSection === 'photoshoot' && "Our AI first analyzes your garment's fabric, color, and design to ensure 100% accuracy in the final photoshoot."}
            {activeSection === 'instagram' && "Create scroll-stopping Instagram posts with bold headlines, trendy fonts, and aesthetic layouts designed for high conversion."}
            {activeSection === 'banner' && "Generate professional advertising banners with a fixed layout: product on the left, high-converting text on the right."}
          </motion.p>
        </div>

        {/* Action Section */}
        <div className="flex flex-col items-center gap-12">
          <div className="w-full flex flex-col lg:flex-row gap-12 items-start justify-center">
            {/* Left: Upload & Analysis */}
            <div className="w-full lg:w-1/2 space-y-6">
              <div className="flex items-center gap-3 mb-2">
                <div className="w-6 h-6 rounded-full bg-neutral-900 text-white flex items-center justify-center text-xs font-bold">1</div>
                <h2 className="text-xl font-medium">
                  {activeSection === 'photoshoot' ? "Upload Product" : "Product Image (Optional)"}
                </h2>
              </div>
              <ImageUpload 
                onUpload={handleUpload} 
                preview={image} 
                onClear={handleClear}
                disabled={isGenerating}
              />

              {/* Analysis Results Display */}
              <AnimatePresence>
                {analysis && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    className="bg-neutral-50 border border-neutral-100 rounded-3xl p-6 space-y-6 overflow-hidden"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2 text-neutral-900 font-bold text-xs uppercase tracking-widest">
                        <CheckCircle2 size={16} className="text-green-600" />
                        <span>Intelligence Analysis Complete</span>
                      </div>
                    </div>

                    {/* Shopify & Instagram Content */}
                    <div className="space-y-6">
                      {/* Shopify Title */}
                      <div className="space-y-2">
                        <div className="flex items-center justify-between">
                          <p className="text-[10px] uppercase tracking-widest text-neutral-400 font-bold">Shopify Title</p>
                          <button 
                            onClick={() => copyToClipboard(analysis.shopifyTitle, 'Title')}
                            className="flex items-center gap-1.5 text-[10px] uppercase tracking-widest font-bold text-neutral-600 hover:text-black transition-colors"
                          >
                            {copyStatus === 'Title' ? <CheckCircle2 size={12} className="text-green-600" /> : <Copy size={12} />}
                            {copyStatus === 'Title' ? 'Copied' : 'Copy'}
                          </button>
                        </div>
                        <div className="p-3 bg-white border border-neutral-100 rounded-xl text-sm font-medium">
                          {analysis.shopifyTitle}
                        </div>
                      </div>

                      {/* Instagram Caption */}
                      <div className="space-y-2">
                        <div className="flex items-center justify-between">
                          <p className="text-[10px] uppercase tracking-widest text-neutral-400 font-bold">Instagram Caption</p>
                          <button 
                            onClick={() => copyToClipboard(analysis.instagramCaption, 'Caption')}
                            className="flex items-center gap-1.5 text-[10px] uppercase tracking-widest font-bold text-neutral-600 hover:text-black transition-colors"
                          >
                            {copyStatus === 'Caption' ? <CheckCircle2 size={12} className="text-green-600" /> : <Copy size={12} />}
                            {copyStatus === 'Caption' ? 'Copied' : 'Copy'}
                          </button>
                        </div>
                        <div className="p-3 bg-white border border-neutral-100 rounded-xl text-xs text-neutral-600 leading-relaxed italic">
                          {analysis.instagramCaption}
                        </div>
                      </div>

                      {/* Shopify Description */}
                      <div className="space-y-2">
                        <div className="flex items-center justify-between">
                          <p className="text-[10px] uppercase tracking-widest text-neutral-400 font-bold">Shopify Description (HTML)</p>
                          <button 
                            onClick={() => copyToClipboard(analysis.shopifyDescription, 'Description')}
                            className="flex items-center gap-1.5 text-[10px] uppercase tracking-widest font-bold text-neutral-600 hover:text-black transition-colors"
                          >
                            {copyStatus === 'Description' ? <CheckCircle2 size={12} className="text-green-600" /> : <Copy size={12} />}
                            {copyStatus === 'Description' ? 'Copied' : 'Copy'}
                          </button>
                        </div>
                        <div className="p-3 bg-white border border-neutral-100 rounded-xl text-[10px] font-mono text-neutral-500 h-32 overflow-y-auto">
                          {analysis.shopifyDescription}
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-4 pt-4 border-t border-neutral-200">
                      <div className="space-y-1">
                        <p className="text-[10px] uppercase tracking-widest text-neutral-400">Type</p>
                        <p className="text-sm font-medium capitalize">{analysis.clothingType}</p>
                      </div>
                      <div className="space-y-1">
                        <p className="text-[10px] uppercase tracking-widest text-neutral-400">Fabric</p>
                        <p className="text-sm font-medium capitalize">{analysis.fabric}</p>
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Right: Controls & Status */}
            <div className="w-full lg:w-1/2 space-y-8">
              <div className="flex items-center gap-3 mb-2">
                <div className="w-6 h-6 rounded-full bg-neutral-900 text-white flex items-center justify-center text-xs font-bold">2</div>
                <h2 className="text-xl font-medium">Configure & Generate</h2>
              </div>

              <div className="bg-white border border-neutral-100 rounded-3xl p-8 shadow-sm space-y-6">
                {activeSection === 'instagram' && (
                  <div className="space-y-4">
                    <div>
                      <label className="text-[10px] uppercase tracking-widest text-neutral-400 mb-2 block font-bold">Post Prompt (Headline/Offer)</label>
                      <textarea 
                        value={instaPrompt}
                        onChange={(e) => setInstaPrompt(e.target.value)}
                        placeholder="e.g. Summer Sale 50% Off - Limited Time Only"
                        className="w-full p-4 bg-neutral-50 border border-neutral-100 rounded-2xl focus:ring-2 focus:ring-black outline-none transition-all resize-none h-24"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] uppercase tracking-widest text-neutral-400 mb-2 block font-bold">Style Option</label>
                      <div className="grid grid-cols-2 gap-2">
                        {['Minimal Luxury', 'Bold Sale', 'Streetwear Hype', 'Elegant Fashion'].map((style) => (
                          <button
                            key={style}
                            onClick={() => setInstaStyle(style)}
                            className={cn(
                              "p-3 rounded-xl text-xs font-medium border transition-all",
                              instaStyle === style ? "bg-black text-white border-black" : "bg-white text-neutral-600 border-neutral-100 hover:border-neutral-300"
                            )}
                          >
                            {style}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                {activeSection === 'banner' && (
                  <div className="space-y-4">
                    <div className="p-4 bg-amber-50 border border-amber-100 rounded-2xl flex gap-3">
                      <Sparkles className="text-amber-600 shrink-0" size={20} />
                      <p className="text-xs text-amber-800 leading-relaxed">
                        <strong>Premium Ad Layout:</strong> Strictly follows the <strong>Left Product + Right Text</strong> rule. Optimized for luxury brands with gold/white accents and soft studio lighting.
                      </p>
                    </div>
                    <div>
                      <label className="text-[10px] uppercase tracking-widest text-neutral-400 mb-2 block font-bold">Banner Text Content</label>
                      <textarea 
                        value={bannerPrompt}
                        onChange={(e) => setBannerPrompt(e.target.value)}
                        placeholder="Line 1: Headline&#10;Line 2: Offer/Subtext"
                        className="w-full p-4 bg-neutral-50 border border-neutral-100 rounded-2xl focus:ring-2 focus:ring-black outline-none transition-all resize-none h-24 font-mono text-sm"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className="text-[10px] uppercase tracking-widest text-neutral-400 mb-2 block font-bold">Width (px)</label>
                        <input 
                          type="number"
                          value={bannerWidth}
                          onChange={(e) => setBannerWidth(Number(e.target.value))}
                          className="w-full p-4 bg-neutral-50 border border-neutral-100 rounded-2xl focus:ring-2 focus:ring-black outline-none transition-all"
                        />
                      </div>
                      <div>
                        <label className="text-[10px] uppercase tracking-widest text-neutral-400 mb-2 block font-bold">Height (px)</label>
                        <input 
                          type="number"
                          value={bannerHeight}
                          onChange={(e) => setBannerHeight(Number(e.target.value))}
                          className="w-full p-4 bg-neutral-50 border border-neutral-100 rounded-2xl focus:ring-2 focus:ring-black outline-none transition-all"
                        />
                      </div>
                    </div>
                  </div>
                )}

                {activeSection === 'photoshoot' && (
                  <div className="space-y-4">
                    <div className="p-4 bg-neutral-50 border border-neutral-100 rounded-2xl space-y-3">
                      <p className="text-[10px] uppercase tracking-widest text-neutral-400 font-bold">Intelligent Workflow</p>
                      <div className="space-y-2">
                        <div className="flex items-center gap-2 text-xs">
                          <div className="w-1.5 h-1.5 rounded-full bg-neutral-900" />
                          <span>Deep Image Analysis</span>
                        </div>
                        <div className="flex items-center gap-2 text-xs">
                          <div className="w-1.5 h-1.5 rounded-full bg-neutral-900" />
                          <span>Consistent Model Generation</span>
                        </div>
                        <div className="flex items-center gap-2 text-xs">
                          <div className="w-1.5 h-1.5 rounded-full bg-neutral-900" />
                          <span>4 Perspective Views</span>
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                <button
                  onClick={handleGenerate}
                  disabled={isGenerating || (activeSection === 'photoshoot' && !image)}
                  className={cn(
                    "w-full py-5 rounded-2xl font-bold text-lg transition-all flex items-center justify-center gap-3 shadow-xl",
                    !isGenerating && (activeSection !== 'photoshoot' || image)
                      ? "bg-neutral-900 text-white hover:bg-neutral-800 hover:-translate-y-1 active:translate-y-0" 
                      : "bg-neutral-100 text-neutral-400 cursor-not-allowed"
                  )}
                >
                  {isGenerating ? (
                    <>
                      <Loader2 className="animate-spin" />
                      <span>Processing Step {Math.floor(loadingMessageIndex / 2) + 1}...</span>
                    </>
                  ) : (
                    <>
                      {activeSection === 'photoshoot' && <Camera size={24} />}
                      {activeSection === 'instagram' && <Instagram size={24} />}
                      {activeSection === 'banner' && <Layout size={24} />}
                      <span>{analysis ? 'Regenerate' : 'Analyze & Generate'}</span>
                    </>
                  )}
                </button>

                {error && (
                  <p className="text-red-500 text-sm text-center font-medium">{error}</p>
                )}
              </div>

              <AnimatePresence mode="wait">
                {isGenerating && (
                  <motion.div
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -10 }}
                    key={loadingMessageIndex}
                    className="flex items-center gap-4 p-6 bg-neutral-900 rounded-2xl text-white shadow-2xl"
                  >
                    <div className="p-3 bg-white/10 rounded-xl">
                      <Layers className="animate-pulse" size={24} />
                    </div>
                    <div>
                      <p className="text-[10px] uppercase tracking-[0.2em] text-white/40 mb-1">Intelligent Studio</p>
                      <p className="font-medium">{LOADING_MESSAGES[loadingMessageIndex]}</p>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>

          {/* Results Section */}
          {(results.length > 0 || isGenerating) && (
            <div className="w-full pt-12 border-t border-neutral-100">
              <div className="flex items-center justify-between mb-12">
                <div>
                  <h2 className="text-3xl font-serif font-medium mb-2">Generated Assets</h2>
                  <p className="text-neutral-500">Professional ready-to-use creative assets for your brand.</p>
                </div>
                <div className="flex items-center gap-4">
                  <span className="text-xs font-bold uppercase tracking-widest text-neutral-400">
                    {results.length} Asset{results.length !== 1 ? 's' : ''} Ready
                  </span>
                </div>
              </div>
              
              {activeSection === 'photoshoot' ? (
                <PhotoshootGallery results={results} />
              ) : (
                <div className="grid grid-cols-1 gap-8 w-full max-w-4xl mx-auto py-12">
                  {results.map((result, index) => (
                    <motion.div
                      key={index}
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="group relative rounded-3xl overflow-hidden bg-neutral-100 shadow-xl"
                      style={{ aspectRatio: activeSection === 'instagram' ? '1080/1350' : `${bannerWidth}/${bannerHeight}` }}
                    >
                      <img
                        src={result.url}
                        alt={result.angle}
                        className="w-full h-full object-contain transition-transform duration-700 group-hover:scale-105"
                        referrerPolicy="no-referrer"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300">
                        <div className="absolute bottom-0 inset-x-0 p-8 flex items-end justify-between">
                          <div>
                            <p className="text-white/60 text-xs uppercase tracking-[0.2em] mb-1">Format</p>
                            <h4 className="text-white text-xl font-medium">{result.angle}</h4>
                          </div>
                          <div className="flex gap-3">
                            <button 
                              onClick={() => {
                                const link = document.createElement('a');
                                link.href = result.url;
                                link.download = `vogue-ai-${activeSection}-${index}.png`;
                                link.click();
                              }}
                              className="p-3 bg-white/10 backdrop-blur-md border border-white/20 rounded-full text-white hover:bg-white hover:text-black transition-all"
                            >
                              <Download size={20} />
                            </button>
                          </div>
                        </div>
                      </div>
                    </motion.div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </>
    )}
  </main>

      {/* Footer */}
      <footer className="mt-24 border-t border-neutral-100 py-12 px-6">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-center justify-between gap-8">
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 bg-black rounded flex items-center justify-center">
              <span className="text-white font-serif font-bold text-xs italic">V</span>
            </div>
            <span className="font-serif text-lg font-bold tracking-tighter uppercase italic">VogueAI</span>
          </div>
          
          <p className="text-neutral-400 text-xs tracking-widest uppercase">
            &copy; 2026 VogueAI. Powered by Gemini 2.5 Flash.
          </p>
          
          <div className="flex gap-6 text-neutral-400 text-xs font-medium uppercase tracking-widest">
            <a href="#" className="hover:text-black transition-colors">Privacy</a>
            <a href="#" className="hover:text-black transition-colors">Terms</a>
            <a href="#" className="hover:text-black transition-colors">Support</a>
          </div>
        </div>
      </footer>
    </div>
  );
}

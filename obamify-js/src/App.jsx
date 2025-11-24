import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Sim, CellBody } from './physics-sim.js';
import { VoronoiRenderer } from './voronoi-renderer.js';
import { loadPreset, getPresets, getPixelsFromImage, cropScaleImage, loadImage, loadWeights } from './preset-loader.js';
import Controls from './components/Controls';
import './App.css';

function App() {
    const canvasRef = useRef(null);
    const rendererRef = useRef(null);
    const simRef = useRef(null);
    const seedsRef = useRef([]);
    const colorsRef = useRef([]);
    const sourcePixelsRef = useRef([]);
    const animationFrameRef = useRef(null);
    
    const [sidelen, setSidelen] = useState(128);
    const [animate, setAnimate] = useState(true);
    const [reverse, setReverse] = useState(false);
    const [animationSpeed, setAnimationSpeed] = useState(1.0);
    const [currentPreset, setCurrentPreset] = useState(null);
    const [presets, setPresets] = useState([]);
    const [loading, setLoading] = useState(false);
    const [generating, setGenerating] = useState(false);
    const [generationProgress, setGenerationProgress] = useState(0);
    const [proximityImportance, setProximityImportance] = useState(13);
    const [sourceImage, setSourceImage] = useState(null);
    const [targetImage, setTargetImage] = useState(null);
    const workerRef = useRef(null);
    const cancelGenerationRef = useRef(false);
    
    const handleLoadPreset = useCallback(async (presetName) => {
        setLoading(true);
        
        try {
            const preset = await loadPreset(presetName);
            setCurrentPreset(presetName);
            
            // Process source image - resize to target resolution
            const canvas = cropScaleImage(preset.sourceImg, 0, 0, 1.0, sidelen);
            const resizedPixels = getPixelsFromImage(canvas);
            
            // Initialize seeds and colors based on the resized image
            const seeds = [];
            const colors = [];
            const gridSize = Math.sqrt(resizedPixels.length);
            const pixelSize = sidelen / gridSize;
            
            for (let y = 0; y < gridSize; y++) {
                for (let x = 0; x < gridSize; x++) {
                    const idx = y * gridSize + x;
                    if (idx < resizedPixels.length) {
                        seeds.push({
                            x: (x + 0.5) * pixelSize,
                            y: (y + 0.5) * pixelSize
                        });
                        colors.push(resizedPixels[idx]);
                    }
                }
            }
            
            seedsRef.current = seeds;
            colorsRef.current = colors;
            
            // Initialize simulation
            const sim = new Sim(presetName);
            sim.cells = Array(seeds.length).fill(null).map(() => 
                new CellBody(0, 0, 0, 0, 0.13)
            );
            
            // Set assignments
            sim.setAssignments(preset.assignments, sidelen);
            sim.preparePlay(seeds, reverse);
            simRef.current = sim;
            
            // Render initial frame
            if (rendererRef.current) {
                rendererRef.current.renderOptimized(seeds, colors, sidelen);
            }
            
        } catch (error) {
            console.error('Error loading preset:', error);
            alert('Error loading preset: ' + error.message);
        } finally {
            setLoading(false);
        }
    }, [sidelen, reverse]);
    
    // Initialize renderer
    useEffect(() => {
        if (canvasRef.current && !rendererRef.current) {
            rendererRef.current = new VoronoiRenderer(canvasRef.current);
            const resize = () => {
                if (rendererRef.current) {
                    rendererRef.current.resize(window.innerWidth, window.innerHeight);
                }
            };
            resize();
            window.addEventListener('resize', resize);
            return () => window.removeEventListener('resize', resize);
        }
    }, []);
    
    // Load presets on mount
    useEffect(() => {
        getPresets().then(presetList => {
            setPresets(presetList);
            if (presetList.length > 0) {
                handleLoadPreset(presetList[0]);
            }
        });
    }, [handleLoadPreset]);
    
    // Handle resolution change
    useEffect(() => {
        if (currentPreset) {
            handleLoadPreset(currentPreset);
        }
    }, [sidelen, handleLoadPreset, currentPreset]);
    
    const handleReverse = useCallback(() => {
        const newReverse = !reverse;
        setReverse(newReverse);
        if (simRef.current) {
            simRef.current.preparePlay(seedsRef.current, newReverse);
        }
    }, [reverse]);
    
    // Initialize worker
    useEffect(() => {
        // Create worker using Vite's worker syntax
        workerRef.current = new Worker(
            new URL('./genetic-algorithm-worker.js', import.meta.url),
            { type: 'module' }
        );

        workerRef.current.onmessage = (e) => {
            const { type, progress, assignments, error } = e.data;

            if (type === 'PROGRESS') {
                setGenerationProgress(progress);
                // Update preview with current assignments
                if (rendererRef.current && seedsRef.current.length > 0 && assignments && sourcePixelsRef.current.length > 0) {
                    const previewColors = assignments.map(srcIdx => {
                        if (srcIdx >= 0 && srcIdx < sourcePixelsRef.current.length) {
                            return sourcePixelsRef.current[srcIdx];
                        }
                        return { r: 0, g: 0, b: 0 };
                    });
                    rendererRef.current.renderOptimized(seedsRef.current, previewColors, sidelen);
                }
            } else if (type === 'DONE') {
                // Final assignments received
                if (assignments) {
                    handleAssignmentsComplete(assignments);
                }
                setGenerating(false);
                setGenerationProgress(0);
            } else if (type === 'ERROR') {
                console.error('Worker error:', error);
                alert('Error generating assignments: ' + error);
                setGenerating(false);
                setGenerationProgress(0);
            }
        };

        workerRef.current.onerror = (error) => {
            console.error('Worker error:', error);
            alert('Worker error: ' + error.message);
            setGenerating(false);
            setGenerationProgress(0);
        };

        return () => {
            if (workerRef.current) {
                workerRef.current.terminate();
                workerRef.current = null;
            }
        };
    }, []);

    const handleAssignmentsComplete = useCallback((assignments) => {
        // Process source image to get final colors
        if (!sourceImage) return;

        const sourceCanvas = cropScaleImage(sourceImage, 0, 0, 1.0, sidelen);
        const sourcePixels = getPixelsFromImage(sourceCanvas);

        // Initialize seeds
        const seeds = [];
        const gridSize = Math.sqrt(sourcePixels.length);
        const pixelSize = sidelen / gridSize;

        for (let y = 0; y < gridSize; y++) {
            for (let x = 0; x < gridSize; x++) {
                const idx = y * gridSize + x;
                if (idx < sourcePixels.length) {
                    seeds.push({
                        x: (x + 0.5) * pixelSize,
                        y: (y + 0.5) * pixelSize
                    });
                }
            }
        }

        seedsRef.current = seeds;

        // Final colors based on assignments
        const colors = assignments.map(srcIdx => {
            if (srcIdx >= 0 && srcIdx < sourcePixels.length) {
                return sourcePixels[srcIdx];
            }
            return { r: 0, g: 0, b: 0 };
        });
        colorsRef.current = colors;

        // Initialize simulation with new assignments
        const sim = new Sim('generated');
        sim.cells = Array(seeds.length).fill(null).map(() => 
            new CellBody(0, 0, 0, 0, 0.13)
        );

        sim.setAssignments(assignments, sidelen);
        sim.preparePlay(seeds, reverse);
        simRef.current = sim;

        // Render initial frame
        if (rendererRef.current) {
            rendererRef.current.renderOptimized(seeds, colors, sidelen);
        }
    }, [sourceImage, sidelen, reverse]);

    const handleGenerateNew = useCallback(async () => {
        if (!sourceImage || !targetImage) {
            alert('Please select both source and target images first');
            return;
        }

        if (!workerRef.current) {
            alert('Worker not initialized');
            return;
        }

        setGenerating(true);
        setGenerationProgress(0);
        cancelGenerationRef.current = false;

        try {
            // Process source image
            const sourceCanvas = cropScaleImage(sourceImage, 0, 0, 1.0, sidelen);
            const sourcePixels = getPixelsFromImage(sourceCanvas);

            // Process target image
            const targetCanvas = cropScaleImage(targetImage, 0, 0, 1.0, sidelen);
            const targetPixels = getPixelsFromImage(targetCanvas);

            // Store source pixels for preview updates
            sourcePixelsRef.current = sourcePixels;

            // Initialize seeds for preview
            const seeds = [];
            const gridSize = Math.sqrt(sourcePixels.length);
            const pixelSize = sidelen / gridSize;

            for (let y = 0; y < gridSize; y++) {
                for (let x = 0; x < gridSize; x++) {
                    const idx = y * gridSize + x;
                    if (idx < sourcePixels.length) {
                        seeds.push({
                            x: (x + 0.5) * pixelSize,
                            y: (y + 0.5) * pixelSize
                        });
                    }
                }
            }

            seedsRef.current = seeds;

            // Load weights (uniform for now)
            const weights = await loadWeights(sidelen, null);

            // Send work to worker
            workerRef.current.postMessage({
                type: 'GENERATE_ASSIGNMENTS',
                data: {
                    sourcePixels,
                    targetPixels,
                    weights,
                    sidelen,
                    proximityImportance
                }
            });

        } catch (error) {
            console.error('Error preparing generation:', error);
            alert('Error preparing generation: ' + error.message);
            setGenerating(false);
            setGenerationProgress(0);
        }
    }, [sourceImage, targetImage, sidelen, proximityImportance]);

    const handleSourceImageChange = useCallback((event) => {
        const file = event.target.files[0];
        if (file) {
            const reader = new FileReader();
            reader.onload = (e) => {
                const img = new Image();
                img.onload = () => setSourceImage(img);
                img.src = e.target.result;
            };
            reader.readAsDataURL(file);
        }
    }, []);

    const handleTargetImageChange = useCallback((event) => {
        const file = event.target.files[0];
        if (file) {
            const reader = new FileReader();
            reader.onload = (e) => {
                const img = new Image();
                img.onload = () => setTargetImage(img);
                img.src = e.target.result;
            };
            reader.readAsDataURL(file);
        }
    }, []);

    const handleCancelGeneration = useCallback(() => {
        if (workerRef.current) {
            workerRef.current.postMessage({ type: 'CANCEL' });
        }
        cancelGenerationRef.current = true;
        setGenerating(false);
        setGenerationProgress(0);
    }, []);
    
    // Animation loop
    useEffect(() => {
        if (!animate || !simRef.current || !rendererRef.current) {
            if (animationFrameRef.current) {
                cancelAnimationFrame(animationFrameRef.current);
                animationFrameRef.current = null;
            }
            return;
        }
        
        const animateLoop = () => {
            if (!animate || !simRef.current) return;
            
            const seeds = seedsRef.current;
            const colors = colorsRef.current;
            
            if (seeds.length === 0 || colors.length === 0) {
                animationFrameRef.current = requestAnimationFrame(animateLoop);
                return;
            }
            
            // Run simulation multiple times based on speed
            const steps = Math.max(1, Math.floor(animationSpeed));
            const remainder = animationSpeed - steps;
            
            for (let i = 0; i < steps; i++) {
                simRef.current.update(seeds, sidelen);
            }
            
            // Handle fractional speed
            if (remainder > 0.01) {
                if (Math.random() < remainder) {
                    simRef.current.update(seeds, sidelen);
                }
            }
            
            // Render
            rendererRef.current.renderOptimized(seeds, colors, sidelen);
            
            animationFrameRef.current = requestAnimationFrame(animateLoop);
        };
        
        animationFrameRef.current = requestAnimationFrame(animateLoop);
        
        return () => {
            if (animationFrameRef.current) {
                cancelAnimationFrame(animationFrameRef.current);
                animationFrameRef.current = null;
            }
        };
    }, [animate, animationSpeed, sidelen]);
    
    return (
        <div className="app">
            <canvas ref={canvasRef} className="canvas" />
            <Controls
                presets={presets}
                currentPreset={currentPreset}
                onPresetChange={handleLoadPreset}
                sidelen={sidelen}
                onSidelenChange={setSidelen}
                proximityImportance={proximityImportance}
                onProximityImportanceChange={setProximityImportance}
                animationSpeed={animationSpeed}
                onAnimationSpeedChange={setAnimationSpeed}
                animate={animate}
                onAnimateChange={setAnimate}
                onReverse={handleReverse}
                onGenerateNew={handleGenerateNew}
                onSourceImageChange={handleSourceImageChange}
                onTargetImageChange={handleTargetImageChange}
                generating={generating}
                generationProgress={generationProgress}
                onCancelGeneration={handleCancelGeneration}
            />
            {loading && (
                <div className="loading">Loading...</div>
            )}
        </div>
    );
}

export default App;


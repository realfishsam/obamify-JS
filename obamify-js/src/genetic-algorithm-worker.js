/**
 * Web Worker for genetic algorithm computation
 * Runs in background thread to keep UI responsive
 * 
 * This file needs to be imported as a worker using Vite's worker syntax
 */

import { generateAssignments } from './genetic-algorithm.js';

let cancelled = false;

// Listen for messages from main thread
self.onmessage = async function(e) {
    const { type, data } = e.data;
    
    if (type === 'GENERATE_ASSIGNMENTS') {
        cancelled = false;
        const {
            sourcePixels,
            targetPixels,
            weights,
            sidelen,
            proximityImportance
        } = data;
        
        try {
            const assignments = await generateAssignments(
                sourcePixels,
                targetPixels,
                weights,
                sidelen,
                proximityImportance,
                // Progress callback - send to main thread
                (progress, currentAssignments) => {
                    if (!cancelled) {
                        self.postMessage({
                            type: 'PROGRESS',
                            progress,
                            assignments: currentAssignments
                        });
                    }
                },
                // Cancel check
                () => cancelled
            );
            
            if (!cancelled) {
                // Send final assignments
                self.postMessage({
                    type: 'DONE',
                    assignments
                });
            }
        } catch (error) {
            if (error.message !== 'Cancelled') {
                self.postMessage({
                    type: 'ERROR',
                    error: error.message
                });
            }
        }
    } else if (type === 'CANCEL') {
        cancelled = true;
    }
};


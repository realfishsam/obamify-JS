/**
 * Genetic algorithm for pixel assignment
 * Ported from Rust implementation in obamify/src/app/calculate/mod.rs
 */

const SWAPS_PER_GENERATION_PER_PIXEL = 128;

/**
 * Calculate heuristic cost for matching a source pixel to a target pixel
 * @param {number} aposX - Source pixel X position
 * @param {number} aposY - Source pixel Y position
 * @param {number} bposX - Target pixel X position
 * @param {number} bposY - Target pixel Y position
 * @param {Object} a - Source pixel color {r, g, b} (0-255)
 * @param {Object} b - Target pixel color {r, g, b} (0-255)
 * @param {number} colorWeight - Weight for color difference
 * @param {number} spatialWeight - Weight for spatial distance (proximity importance)
 * @returns {number} Heuristic cost
 */
function heuristic(aposX, aposY, bposX, bposY, a, b, colorWeight, spatialWeight) {
    const spatial = Math.pow(aposX - bposX, 2) + Math.pow(aposY - bposY, 2);
    const color = Math.pow(a.r - b.r, 2) + Math.pow(a.g - b.g, 2) + Math.pow(a.b - b.b, 2);
    return color * colorWeight + Math.pow(spatial * spatialWeight, 2);
}

/**
 * Pixel class representing a source pixel with its position and color
 */
class Pixel {
    constructor(srcX, srcY, rgb, h = 0) {
        this.srcX = srcX;
        this.srcY = srcY;
        this.rgb = rgb; // {r, g, b} in 0-255 range
        this.h = h; // current heuristic value
    }

    updateHeuristic(newH) {
        this.h = newH;
    }

    calcHeuristic(targetPosX, targetPosY, targetCol, weight, proximityImportance) {
        return heuristic(
            this.srcX,
            this.srcY,
            targetPosX,
            targetPosY,
            this.rgb,
            targetCol,
            weight,
            proximityImportance
        );
    }
}

/**
 * Simple seeded random number generator
 */
class SeededRandom {
    constructor(seed) {
        this.state = seed;
    }

    next() {
        this.state = (this.state * 1103515245 + 12345) & 0x7fffffff;
        return this.state / 0x7fffffff;
    }

    genRange(min, max) {
        return Math.floor(this.next() * (max - min)) + min;
    }
}

/**
 * Generate assignments using genetic algorithm
 * @param {Array} sourcePixels - Array of {r, g, b} colors (0-255) from source image
 * @param {Array} targetPixels - Array of {r, g, b} colors (0-255) from target image
 * @param {Array} weights - Array of weights for each pixel (0-255)
 * @param {number} sidelen - Side length of the square image
 * @param {number} proximityImportance - Weight for spatial distance
 * @param {Function} onProgress - Callback for progress updates (progress: number, assignments: Array)
 * @param {Function} onCancel - Function that returns true if cancelled
 * @returns {Promise<Array>} Array of assignments where assignments[dstIdx] = srcIdx
 */
export async function generateAssignments(
    sourcePixels,
    targetPixels,
    weights,
    sidelen,
    proximityImportance,
    onProgress = null,
    onCancel = null
) {
    // Convert normalized colors (0-1) to 0-255 range if needed
    const normalizeColor = (c) => {
        if (!c || typeof c !== 'object') {
            console.error('Invalid color:', c);
            return { r: 0, g: 0, b: 0 };
        }
        if (c.r === undefined || c.g === undefined || c.b === undefined) {
            console.error('Color missing r, g, or b:', c);
            return { r: 0, g: 0, b: 0 };
        }
        if (c.r <= 1.0 && c.g <= 1.0 && c.b <= 1.0) {
            return { r: Math.floor(c.r * 255), g: Math.floor(c.g * 255), b: Math.floor(c.b * 255) };
        }
        return { r: Math.floor(c.r), g: Math.floor(c.g), b: Math.floor(c.b) };
    };

    // Validate arrays have same length
    if (sourcePixels.length !== targetPixels.length) {
        throw new Error(`Source and target pixel arrays must have same length. Source: ${sourcePixels.length}, Target: ${targetPixels.length}`);
    }

    if (sourcePixels.length !== sidelen * sidelen) {
        throw new Error(`Pixel array length (${sourcePixels.length}) does not match sidelen² (${sidelen * sidelen})`);
    }

    // Initialize pixels array
    const pixels = sourcePixels.map((color, i) => {
        const x = i % sidelen;
        const y = Math.floor(i / sidelen);
        const normalizedColor = normalizeColor(color);
        const normalizedTarget = normalizeColor(targetPixels[i]);
        const weight = weights[i] || 255;
        
        const pixel = new Pixel(x, y, normalizedColor, 0);
        const h = pixel.calcHeuristic(x, y, normalizedTarget, weight, proximityImportance);
        pixel.updateHeuristic(h);
        return pixel;
    });

    // Initialize random number generator with seed
    const rng = new SeededRandom(12345);
    const swapsPerGeneration = SWAPS_PER_GENERATION_PER_PIXEL * pixels.length;

    let maxDist = sidelen;

    while (true) {
        // Check for cancellation
        if (onCancel && onCancel()) {
            throw new Error('Cancelled');
        }

        let swapsMade = 0;

        // Perform swaps in this generation
        // Process in batches to allow UI updates
        const BATCH_SIZE = Math.max(1000, Math.floor(swapsPerGeneration / 100));
        for (let batchStart = 0; batchStart < swapsPerGeneration; batchStart += BATCH_SIZE) {
            const batchEnd = Math.min(batchStart + BATCH_SIZE, swapsPerGeneration);
            
            for (let i = batchStart; i < batchEnd; i++) {
            // Pick random position a
            const apos = rng.genRange(0, pixels.length);
            const ax = apos % sidelen;
            const ay = Math.floor(apos / sidelen);

            // Pick random position b within maxDist of a
            const bx = Math.max(0, Math.min(
                sidelen - 1,
                ax + rng.genRange(-maxDist, maxDist + 1)
            ));
            const by = Math.max(0, Math.min(
                sidelen - 1,
                ay + rng.genRange(-maxDist, maxDist + 1)
            ));
            const bpos = by * sidelen + bx;

            // Ensure bpos is within bounds
            if (bpos >= pixels.length || bpos < 0) {
                continue;
            }

            // Get target colors
            const tA = targetPixels[apos];
            const tB = targetPixels[bpos];
            
            if (!tA || !tB) {
                continue;
            }
            
            const normalizedTA = normalizeColor(tA);
            const normalizedTB = normalizeColor(tB);

            // Calculate heuristics if we swap
            const aOnBH = pixels[apos].calcHeuristic(
                bx, by,
                normalizedTB,
                weights[bpos] || 255,
                proximityImportance
            );

            const bOnAH = pixels[bpos].calcHeuristic(
                ax, ay,
                normalizedTA,
                weights[apos] || 255,
                proximityImportance
            );

            // Check if swap improves total cost
            const improvementA = pixels[apos].h - bOnAH;
            const improvementB = pixels[bpos].h - aOnBH;

            if (improvementA + improvementB > 0) {
                // Swap pixels
                [pixels[apos], pixels[bpos]] = [pixels[bpos], pixels[apos]];
                pixels[apos].updateHeuristic(bOnAH);
                pixels[bpos].updateHeuristic(aOnBH);
                swapsMade += 1;
            }
            }
            
            // Yield to UI every batch
            if (batchEnd < swapsPerGeneration) {
                await new Promise(resolve => setTimeout(resolve, 0));
            }
        }

        // Generate assignments array
        const assignments = pixels.map(p => p.srcY * sidelen + p.srcX);

        // Check termination condition
        if (maxDist < 4 && swapsMade < 10) {
            if (onProgress) {
                onProgress(1.0, assignments);
            }
            return assignments;
        }

        // Report progress
        if (onProgress) {
            const progress = 1.0 - maxDist / sidelen;
            onProgress(progress, assignments);
        }

        // Reduce max distance for next generation
        maxDist = Math.max(2.0, maxDist * 0.99);

        // Yield to allow UI updates
        await new Promise(resolve => setTimeout(resolve, 0));
    }
}


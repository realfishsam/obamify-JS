/**
 * Preset loading and image processing utilities
 */

/**
 * Load image from URL or file
 */
export async function loadImage(src) {
    return new Promise((resolve, reject) => {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => resolve(img);
        img.onerror = reject;
        img.src = src;
    });
}

/**
 * Get pixel data from image
 */
export function getPixelsFromImage(img) {
    const canvas = document.createElement('canvas');
    canvas.width = img.width;
    canvas.height = img.height;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(img, 0, 0);
    
    const imageData = ctx.getImageData(0, 0, img.width, img.height);
    const pixels = [];
    
    for (let i = 0; i < imageData.data.length; i += 4) {
        pixels.push({
            r: imageData.data[i] / 255.0,
            g: imageData.data[i + 1] / 255.0,
            b: imageData.data[i + 2] / 255.0
        });
    }
    
    return pixels;
}

/**
 * Resize and crop image
 */
export function cropScaleImage(img, x, y, scale, targetSize) {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    
    const w = img.width;
    const h = img.height;
    const s = Math.max(1.0, scale);
    
    const baseSide = Math.min(w, h);
    let cropSide = Math.floor(baseSide / s);
    cropSide = Math.max(1, Math.min(cropSide, w, h));
    
    const maxXOff = Math.max(0, w - cropSide);
    const maxYOff = Math.max(0, h - cropSide);
    
    const xn = (Math.max(-1, Math.min(1, x)) + 1.0) * 0.5;
    const yn = (Math.max(-1, Math.min(1, y)) + 1.0) * 0.5;
    
    const x0 = Math.floor(xn * maxXOff);
    const y0 = Math.floor(yn * maxYOff);
    
    canvas.width = cropSide;
    canvas.height = cropSide;
    ctx.drawImage(img, x0, y0, cropSide, cropSide, 0, 0, cropSide, cropSide);
    
    if (cropSide !== targetSize) {
        const resizedCanvas = document.createElement('canvas');
        resizedCanvas.width = targetSize;
        resizedCanvas.height = targetSize;
        const resizedCtx = resizedCanvas.getContext('2d');
        resizedCtx.drawImage(canvas, 0, 0, targetSize, targetSize);
        return resizedCanvas;
    }
    
    return canvas;
}

/**
 * Load weights image (default: uniform weights)
 */
export async function loadWeights(sidelen, weightsImg = null) {
    if (!weightsImg) {
        // Uniform weights
        return Array(sidelen * sidelen).fill(255);
    }
    
    const pixels = getPixelsFromImage(weightsImg);
    return pixels.map(p => Math.floor(p.r * 255));
}

/**
 * Load preset from directory
 */
export async function loadPreset(presetName) {
    const sourceImg = await loadImage(`presets/${presetName}/source.png`);
    const assignmentsText = await fetch(`presets/${presetName}/assignments.json`).then(r => r.text());
    const assignments = JSON.parse(assignmentsText);
    
    return {
        name: presetName,
        sourceImg: sourceImg,
        assignments: assignments
    };
}

/**
 * Get list of available presets
 */
export async function getPresets() {
    // For now, return hardcoded list
    // In a real implementation, you'd fetch this from a server
    return ['cat', 'cat2', 'blackhole', 'colorful', 'wisetree'];
}


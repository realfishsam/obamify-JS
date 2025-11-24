/**
 * Voronoi diagram renderer using Canvas 2D
 * Simpler approach than JFA - uses distance-based rendering
 */

export class VoronoiRenderer {
    constructor(canvas) {
        this.canvas = canvas;
        this.ctx = canvas.getContext('2d');
        this.width = canvas.width;
        this.height = canvas.height;
    }
    
    resize(width, height) {
        this.width = width;
        this.height = height;
        this.canvas.width = width;
        this.canvas.height = height;
    }
    
    /**
     * Render Voronoi diagram from seeds and colors
     * Uses a simple distance-based approach
     */
    render(seeds, colors, sidelen) {
        const imageData = this.ctx.createImageData(this.width, this.height);
        const data = imageData.data;
        const scale = this.width / sidelen;
        
        // For each pixel, find the closest seed
        for (let y = 0; y < this.height; y++) {
            for (let x = 0; x < this.width; x++) {
                const px = x / scale;
                const py = y / scale;
                
                let minDist = Infinity;
                let closestIdx = 0;
                
                // Find closest seed
                for (let i = 0; i < seeds.length; i++) {
                    const seed = seeds[i];
                    const dx = seed.x - px;
                    const dy = seed.y - py;
                    const dist = dx * dx + dy * dy;
                    
                    if (dist < minDist) {
                        minDist = dist;
                        closestIdx = i;
                    }
                }
                
                // Set pixel color
                const color = colors[closestIdx];
                const idx = (y * this.width + x) * 4;
                data[idx] = Math.floor(color.r * 255);
                data[idx + 1] = Math.floor(color.g * 255);
                data[idx + 2] = Math.floor(color.b * 255);
                data[idx + 3] = 255;
            }
        }
        
        this.ctx.putImageData(imageData, 0, 0);
    }
    
    /**
     * Optimized render using spatial partitioning
     */
    renderOptimized(seeds, colors, sidelen) {
        const imageData = this.ctx.createImageData(this.width, this.height);
        const data = imageData.data;
        const scale = this.width / sidelen;
        const gridSize = Math.ceil(Math.sqrt(seeds.length));
        const cellSize = sidelen / gridSize;
        
        // Create grid for faster lookup
        const grid = Array(gridSize * gridSize).fill(null).map(() => []);
        for (let i = 0; i < seeds.length; i++) {
            const gx = Math.floor(seeds[i].x / cellSize);
            const gy = Math.floor(seeds[i].y / cellSize);
            const idx = Math.min(gridSize - 1, Math.max(0, gy)) * gridSize +
                       Math.min(gridSize - 1, Math.max(0, gx));
            grid[idx].push(i);
        }
        
        // Render with grid optimization
        for (let y = 0; y < this.height; y++) {
            for (let x = 0; x < this.width; x++) {
                const px = x / scale;
                const py = y / scale;
                
                const gx = Math.floor(px / cellSize);
                const gy = Math.floor(py / cellSize);
                
                let minDist = Infinity;
                let closestIdx = 0;
                
                // Check current cell and neighbors
                for (let dy = -1; dy <= 1; dy++) {
                    for (let dx = -1; dx <= 1; dx++) {
                        const ngx = gx + dx;
                        const ngy = gy + dy;
                        
                        if (ngx < 0 || ngy < 0 || ngx >= gridSize || ngy >= gridSize) {
                            continue;
                        }
                        
                        const nidx = ngy * gridSize + ngx;
                        for (const seedIdx of grid[nidx]) {
                            const seed = seeds[seedIdx];
                            const dist = Math.pow(seed.x - px, 2) + Math.pow(seed.y - py, 2);
                            
                            if (dist < minDist) {
                                minDist = dist;
                                closestIdx = seedIdx;
                            }
                        }
                    }
                }
                
                const color = colors[closestIdx];
                const idx = (y * this.width + x) * 4;
                data[idx] = Math.floor(color.r * 255);
                data[idx + 1] = Math.floor(color.g * 255);
                data[idx + 2] = Math.floor(color.b * 255);
                data[idx + 3] = 255;
            }
        }
        
        this.ctx.putImageData(imageData, 0, 0);
    }
}


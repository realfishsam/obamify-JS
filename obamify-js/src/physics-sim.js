/**
 * Physics simulation for morphing animation
 * Recreates morph_sim.rs logic
 */

const PERSONAL_SPACE = 0.95;
const MAX_VELOCITY = 6.0;
const ALIGNMENT_FACTOR = 0.8;

function factorCurve(x) {
    return Math.min(x * x * x, 1000.0);
}

export class CellBody {
    constructor(srcx, srcy, dstx, dsty, dstForce = 0.13) {
        this.srcx = srcx;
        this.srcy = srcy;
        this.dstx = dstx;
        this.dsty = dsty;
        this.dstForce = dstForce;
        this.velx = 0.0;
        this.vely = 0.0;
        this.accx = 0.0;
        this.accy = 0.0;
        this.age = 0;
        this.strokeId = 0;
    }
    
    update(pos) {
        this.velx += this.accx;
        this.vely += this.accy;
        
        this.accx = 0.0;
        this.accy = 0.0;
        
        this.velx *= 0.97;
        this.vely *= 0.97;
        
        pos.x += Math.max(-MAX_VELOCITY, Math.min(MAX_VELOCITY, this.velx));
        pos.y += Math.max(-MAX_VELOCITY, Math.min(MAX_VELOCITY, this.vely));
        
        this.age += 1;
    }
    
    applyDstForce(pos, sidelen) {
        const elapsed = this.age / 60.0;
        const factor = this.dstForce === 0.0 ? 0.1 : factorCurve(elapsed * this.dstForce);
        
        const dx = this.dstx - pos.x;
        const dy = this.dsty - pos.y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        
        this.accx += (dx * dist * factor) / sidelen;
        this.accy += (dy * dist * factor) / sidelen;
    }
    
    applyNeighbourForce(pos, other, pixelSize) {
        const dx = other.x - pos.x;
        const dy = other.y - pos.y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        const personalSpace = pixelSize * PERSONAL_SPACE;
        
        const weight = (1.0 / dist) * (personalSpace - dist) / personalSpace;
        
        if (dist > 0.0 && dist < personalSpace) {
            this.accx -= dx * weight;
            this.accy -= dy * weight;
        } else if (Math.abs(dist) < Number.EPSILON) {
            // Random direction if exactly on top
            const seed = (pos.x * 1000) ^ (pos.y * 1000);
            const rng = seededRandom(seed);
            this.accx += (rng() - 0.5) * 0.1;
            this.accy += (rng() - 0.5) * 0.1;
        }
        
        return Math.max(0.0, weight);
    }
    
    applyWallForce(pos, sidelen, pixelSize) {
        const personalSpace = pixelSize * PERSONAL_SPACE * 0.5;
        
        if (pos.x < personalSpace) {
            this.accx += (personalSpace - pos.x) / personalSpace;
        } else if (pos.x > sidelen - personalSpace) {
            this.accx -= (pos.x - (sidelen - personalSpace)) / personalSpace;
        }
        
        if (pos.y < personalSpace) {
            this.accy += (personalSpace - pos.y) / personalSpace;
        } else if (pos.y > sidelen - personalSpace) {
            this.accy -= (pos.y - (sidelen - personalSpace)) / personalSpace;
        }
    }
    
    applyStrokeAttraction(pos, otherCell, weight) {
        this.accx += (otherCell.x - pos.x) * weight * 0.8;
        this.accy += (otherCell.y - pos.y) * weight * 0.8;
    }
}

export class Sim {
    constructor(name) {
        this.cells = [];
        this.name = name;
        this.reversed = false;
    }
    
    update(positions, sidelen) {
        const gridSize = Math.sqrt(this.cells.length);
        const pixelSize = sidelen / gridSize;
        
        // Create spatial grid
        const grid = Array(this.cells.length).fill(null).map(() => []);
        
        for (let i = 0; i < positions.length; i++) {
            const p = positions[i];
            const x = p.x / pixelSize;
            const y = p.y / pixelSize;
            
            const index = Math.floor(Math.max(0, Math.min(gridSize - 1, y)) * gridSize +
                Math.max(0, Math.min(gridSize - 1, x)));
            grid[index].push(i);
        }
        
        // Apply forces
        for (let i = 0; i < this.cells.length; i++) {
            this.cells[i].applyWallForce(positions[i], sidelen, pixelSize);
            this.cells[i].applyDstForce(positions[i], sidelen);
        }
        
        // Neighbor forces with alignment
        for (let i = 0; i < this.cells.length; i++) {
            const pos = positions[i];
            const col = Math.floor(pos.x / pixelSize);
            const row = Math.floor(pos.y / pixelSize);
            
            let avgXvel = 0.0;
            let avgYvel = 0.0;
            let count = 0.0;
            
            for (let dy = 0; dy <= 2; dy++) {
                for (let dx = 0; dx <= 2; dx++) {
                    if (col + dx === 0 || row + dy === 0 ||
                        col + dx >= gridSize || row + dy >= gridSize) {
                        continue;
                    }
                    
                    const ncol = col + dx - 1;
                    const nrow = row + dy - 1;
                    const nindex = nrow * gridSize + ncol;
                    
                    for (const other of grid[nindex]) {
                        if (other === i) continue;
                        
                        const otherCell = positions[other];
                        const weight = this.cells[i].applyNeighbourForce(
                            positions[i],
                            otherCell,
                            pixelSize
                        );
                        
                        if (this.cells[i].strokeId === this.cells[other].strokeId) {
                            this.cells[i].applyStrokeAttraction(positions[i], otherCell, weight);
                        }
                        
                        avgXvel += this.cells[other].velx * weight;
                        avgYvel += this.cells[other].vely * weight;
                        count += weight;
                    }
                }
            }
            
            if (count > 0.0) {
                avgXvel /= count;
                avgYvel /= count;
                
                this.cells[i].accx += (avgXvel - this.cells[i].velx) * ALIGNMENT_FACTOR;
                this.cells[i].accy += (avgYvel - this.cells[i].vely) * ALIGNMENT_FACTOR;
            }
        }
        
        // Update positions
        for (let i = 0; i < this.cells.length; i++) {
            this.cells[i].update(positions[i]);
        }
    }
    
    setAssignments(assignments, sidelen) {
        const width = Math.sqrt(this.cells.length);
        const pixelsize = sidelen / width;
        
        for (let dstIdx = 0; dstIdx < assignments.length; dstIdx++) {
            const srcIdx = assignments[dstIdx];
            const srcX = (srcIdx % width);
            const srcY = Math.floor(srcIdx / width);
            const dstX = (dstIdx % width);
            const dstY = Math.floor(dstIdx / width);
            
            const prev = this.cells[srcIdx];
            
            this.cells[srcIdx] = new CellBody(
                (srcX + 0.5) * pixelsize,
                (srcY + 0.5) * pixelsize,
                (dstX + 0.5) * pixelsize,
                (dstY + 0.5) * pixelsize,
                prev.dstForce
            );
            
            this.cells[srcIdx].age = prev.age;
            this.cells[srcIdx].strokeId = prev.strokeId;
        }
    }
    
    preparePlay(positions, reverse) {
        if (this.reversed === reverse) {
            for (let i = 0; i < this.cells.length; i++) {
                positions[i].x = this.cells[i].srcx;
                positions[i].y = this.cells[i].srcy;
                this.cells[i].age = 0;
            }
        } else {
            for (let i = 0; i < this.cells.length; i++) {
                positions[i].x = this.cells[i].dstx;
                positions[i].y = this.cells[i].dsty;
            }
            this.switch();
        }
    }
    
    switch() {
        for (const cell of this.cells) {
            [cell.srcx, cell.dstx] = [cell.dstx, cell.srcx];
            [cell.srcy, cell.dsty] = [cell.dsty, cell.srcy];
            cell.age = 0;
        }
        this.reversed = !this.reversed;
    }
}

function seededRandom(seed) {
    let state = seed;
    return function() {
        state = (state * 1103515245 + 12345) & 0x7fffffff;
        return state / 0x7fffffff;
    };
}


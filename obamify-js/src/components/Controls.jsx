import React from 'react';
import './Controls.css';

function Controls({
    presets,
    currentPreset,
    onPresetChange,
    sidelen,
    onSidelenChange,
    proximityImportance,
    onProximityImportanceChange,
    animationSpeed,
    onAnimationSpeedChange,
    animate,
    onAnimateChange,
    onReverse,
    onGenerateNew,
    onSourceImageChange,
    onTargetImageChange,
    generating,
    generationProgress,
    onCancelGeneration
}) {
    return (
        <div className="controls">
            <h2>obamify</h2>
            
            <label htmlFor="preset-select">Preset:</label>
            <select
                id="preset-select"
                value={currentPreset || ''}
                onChange={(e) => onPresetChange(e.target.value)}
            >
                {presets.map(preset => (
                    <option key={preset} value={preset}>
                        {preset}
                    </option>
                ))}
            </select>
            
            <label htmlFor="resolution">
                Resolution: <span>{sidelen}</span>
            </label>
            <input
                type="range"
                id="resolution"
                min="64"
                max="256"
                value={sidelen}
                step="32"
                onChange={(e) => onSidelenChange(parseInt(e.target.value))}
            />
            
            <label htmlFor="proximity">
                Proximity Importance: <span>{proximityImportance}</span>
            </label>
            <input
                type="range"
                id="proximity"
                min="1"
                max="50"
                value={proximityImportance}
                onChange={(e) => onProximityImportanceChange(parseInt(e.target.value))}
            />
            
            <label htmlFor="speed">
                Animation Speed: <span>{animationSpeed.toFixed(1)}</span>x
            </label>
            <input
                type="range"
                id="speed"
                min="0.1"
                max="5.0"
                value={animationSpeed}
                step="0.1"
                onChange={(e) => onAnimationSpeedChange(parseFloat(e.target.value))}
            />
            
            <button onClick={() => onAnimateChange(!animate)}>
                {animate ? 'Pause' : 'Play'}
            </button>
            
            <button onClick={onReverse}>Reverse</button>
            
            <div style={{ marginTop: '20px', borderTop: '1px solid #ccc', paddingTop: '20px' }}>
                <h3>Generate New Assignment</h3>
                
                <label htmlFor="source-image">Source Image:</label>
                <input
                    type="file"
                    id="source-image"
                    accept="image/*"
                    onChange={onSourceImageChange}
                    disabled={generating}
                />
                
                <label htmlFor="target-image">Target Image:</label>
                <input
                    type="file"
                    id="target-image"
                    accept="image/*"
                    onChange={onTargetImageChange}
                    disabled={generating}
                />
                
                {generating ? (
                    <div>
                        <div>Generating... {Math.floor(generationProgress * 100)}%</div>
                        <button onClick={onCancelGeneration}>Cancel</button>
                    </div>
                ) : (
                    <button onClick={onGenerateNew}>Generate New</button>
                )}
            </div>
        </div>
    );
}

export default Controls;


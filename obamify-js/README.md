# obamify-js

JavaScript/React port of obamify - revolutionary new technology that turns any image into obama.

This is a React recreation of the original Rust implementation, using Canvas 2D for rendering instead of WebGPU.

## Features

- **Genetic Algorithm**: Pixel assignment using genetic algorithm (swaps pixels to minimize cost function)
- **Physics Simulation**: Smooth morphing animation between source and target images
- **Voronoi Rendering**: Distance-based Voronoi diagram rendering
- **Preset System**: Load and switch between saved transformations
- **Speed Control**: Adjustable animation speed (0.1x to 5.0x)

## How to Use

1. Install dependencies:
```bash
npm install
```

2. Start the development server:
```bash
npm run dev
```

3. The app will open in your browser automatically

4. Select a preset from the dropdown
5. Adjust resolution, proximity importance, and animation speed settings
6. Toggle animation on/off
7. Click "Reverse" to reverse the animation direction

## Building for Production

```bash
npm run build
```

The built files will be in the `dist` directory.

## Architecture

- `src/App.jsx`: Main React application component
- `src/components/Controls.jsx`: UI controls component
- `src/genetic-algorithm.js`: Genetic algorithm for pixel assignment
- `src/physics-sim.js`: Physics simulation for morphing animation
- `src/voronoi-renderer.js`: Canvas 2D based Voronoi rendering
- `src/preset-loader.js`: Image loading and preset management

## Differences from Rust Version

- Uses Canvas 2D instead of WebGPU for rendering
- Simpler Voronoi algorithm (distance-based instead of Jump Flood Algorithm)
- No Web Worker support (runs on main thread)
- Genetic algorithm only (no optimal/Hungarian algorithm implementation)
- Built with React for modern UI management

## License

Same as original obamify project.

# obamify-js

JavaScript/React port of [obamify](https://github.com/Spu7Nix/obamify) - revolutionary new technology that turns any image into obama.

This is a React recreation of the original Rust implementation, using Canvas 2D for rendering instead of WebGPU.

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

## License

Same as original obamify project: MIT

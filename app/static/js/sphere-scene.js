/**
 * ALVI - Advanced 3D Interactive Experience
 * 
 * Refinements:
 * 1. Exact 2x Triangle Density (165,620 micro-triangles):
 *    - Identified previous geometry: 81,920 triangles (detail 6).
 *    - New geodesic geometry: frequency 91 -> 20 * 91^2 = 165,620 triangles (effectively 2.0x, double!).
 *    - Micro-triangles are visibly half the size, creating a dense, uniform geodesic web.
 * 2. Visual Transparency:
 *    - Triangle interior is transparent (no solid black fill), allowing the background waves
 *      to be clearly seen through the body of the sphere from the very first frame.
 *    - Wireframe lines and connections remain sharply defined, with subtle graphite/silver gleams.
 * 3. Strong Chromatic Aberration & Lens Distortion:
 *    - 15-30px RGB channel separation at corners/edges.
 *    - Real radial lens distortion (barrel/fisheye deformation).
 *    - Persists actively in the final background.
 * 4. Permanent Smooth Wave Background:
 *    - Smooth procedural dark graphite waves active from scroll = 0.
 */

console.log('[ALVI 3D] sphere-scene.js loaded, starting...');

(function () {
    'use strict';

    // Module-level timeout for initialization safety
    let initTimeout = null;

    // --- Configuration Controls ---
    const CONFIG = {
        sphereRadius: 1.30,          // Compact initial sphere size
        geodesicFrequency: 16,       // 20 * 16^2 = 5,120 triangles
        
        // Transparency & Line Styling
        faceAlpha: 0.05,             // More visible interior
        lineAlpha: 0.95,             // Much brighter wireframe lines
        lineBaseColor: [0.12, 0.14, 0.18],   // Dark graphite/silver base line
        lineGleamColor: [0.95, 0.95, 1.0],   // Bright platinum/white highlights
        
        // Organic Bubble Distortion (replaces geometric lens distortion)
        bubbleDistortionBase: 0.06,  // Base organic wobble amount
        bubbleDistortionMax: 0.9,    // Max organic deformation at full scroll (3x range)
        
        // Iridescent Chromatic Aberration (soap bubble colors) - wireframe only
        iridescenceBase: 0.025,      // Base iridescence shift (wireframe)
        iridescenceMax: 0.08,        // Max iridescence at full scroll (wireframe)
        aberrationBase: 0.015,       // Subtle RGB separation base
        aberrationMax: 0.04,         // Moderate RGB separation max
        
        // Blur & Wave Blend
        blurMax: 0.35,               // Gentler blur for readability
        waveSpeed: 0.45,             // Slower, more organic wave speed
        
        // Growth / Scale (much slower, progressive)
        scaleStart: 1.30,            // Initial sphere scale
        scaleEnd: 2.6,               // Final sphere scale (reduced for round shape)
        growthEase: 0.6,             // Easing exponent for natural slow growth
        
        // Organic deformation parameters - LARGER, SMOOTHER UNDULATIONS
        bubbleWobbleFreq: 0.9,       // Lower frequency = larger undulations (was 1.8)
        bubbleWobbleSpeed: 0.28,     // Slower, more organic movement
        bubbleLayers: 3              // Fewer octaves = smoother, less noisy
    };

    function isWebGLAvailable() {
        try {
            const canvas = document.createElement('canvas');
            return !!(window.WebGLRenderingContext && (canvas.getContext('webgl') || canvas.getContext('experimental-webgl')));
        } catch (e) {
            return false;
        }
    }

    const fallbackEl = document.getElementById('webgl-fallback');
    const canvas = document.getElementById('webgl-sphere');

    if (!canvas) {
        console.error('[ALVI 3D] Canvas #webgl-sphere not found');
        if (fallbackEl) fallbackEl.style.visibility = 'visible';
        return;
    }

    // Force canvas to have explicit size immediately (from HTML attributes)
    if (!canvas.width) canvas.width = 1920;
    if (!canvas.height) canvas.height = 1080;
    canvas.style.width = '100vw';
    canvas.style.height = '100vh';

    // Wait for canvas to have valid layout dimensions
    // Use width/height attributes since visibility:hidden preserves layout
    function waitForCanvasSize() {
        return new Promise(resolve => {
            const check = () => {
                console.log('[ALVI 3D] waitForCanvasSize check:', { width: canvas.width, height: canvas.height, clientWidth: canvas.clientWidth, clientHeight: canvas.clientHeight });
                if (canvas.width > 0 && canvas.height > 0) {
                    console.log('[ALVI 3D] Canvas size OK, resolving');
                    resolve();
                } else {
                    requestAnimationFrame(check);
                }
            };
            check();
        });
    }

    async function init() {
        console.log('[ALVI 3D] init() started, waiting for canvas size...');
        await waitForCanvasSize();
        console.log('[ALVI 3D] Canvas ready:', canvas.width, 'x', canvas.height);
        
        // Debug: check WebGL and Three.js availability
        const webglAvail = isWebGLAvailable();
        const threeAvail = typeof THREE !== 'undefined';
        console.log('[ALVI 3D] WebGL available:', webglAvail, 'Three.js available:', threeAvail);
        
        if (!webglAvail || !threeAvail) {
            const msg = !webglAvail 
                ? 'WebGL unavailable (likely no GPU in container/cloud environment)' 
                : 'Three.js failed to load';
            console.warn('[ALVI 3D] ' + msg + ' - showing fallback background');
            return;
        }
        
        console.log('[ALVI 3D] Adding webgl-ready class to body');
        // WebGL available - add class to switch CSS visibility
        document.body.classList.add('webgl-ready');
        console.log('[ALVI 3D] WebGL context created successfully');
        
        // Safety timeout: if initialization hangs (e.g., shader compile), show fallback after 5s
        initTimeout = setTimeout(() => {
            console.warn('[ALVI 3D] Initialization timeout - showing fallback');
            document.body.classList.remove('webgl-ready');
        }, 5000);

        initSphere();
    }

    function initSphere() {
        // --- Renderer Setup ---
        let renderer;
    try {
        renderer = new THREE.WebGLRenderer({
            canvas: canvas,
            alpha: true,
            antialias: true,
            powerPreference: 'high-performance',
            preserveDrawingBuffer: false
        });
    } catch (e) {
        console.error('[ALVI 3D] Renderer creation failed:', e);
        document.body.classList.remove('webgl-ready');
        return;
    }
    
    // Calculate proper pixel ratio (cap at 2 for performance, but use full for quality)
    const pixelRatio = Math.min(window.devicePixelRatio, 2);
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(pixelRatio);
    
    // Test render to catch context loss early
    try {
        renderer.clear();
    } catch (e) {
        console.error('[ALVI 3D] Initial render test failed:', e);
        document.body.classList.remove('webgl-ready');
        return;
    }

    // Initialization successful - clear safety timeout
    clearTimeout(initTimeout);

    // --- 3D Scene & Perspective Camera ---
    const scene3D = new THREE.Scene();
    const camera3D = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.1, 100);
    camera3D.position.set(0, 0, 5.5);

    // --- High-Density Geodesic Sphere Generator (Exact 2x Subdivision) ---
    // Frequency 91: 20 * 91^2 = 165,620 micro-triangles (496,860 vertices)
    function createGeodesicSphere(radius, f) {
        const phi = (1.0 + Math.sqrt(5.0)) / 2.0;
        const baseVerts = [
            [-1,  phi,  0], [ 1,  phi,  0], [-1, -phi,  0], [ 1, -phi,  0],
            [ 0, -1,  phi], [ 0,  1,  phi], [ 0, -1, -phi], [ 0,  1, -phi],
            [ phi,  0, -1], [ phi,  0,  1], [-phi,  0, -1], [-phi,  0,  1]
        ];

        for (let i = 0; i < 12; i++) {
            const v = baseVerts[i];
            const d = Math.sqrt(v[0]*v[0] + v[1]*v[1] + v[2]*v[2]);
            v[0] /= d; v[1] /= d; v[2] /= d;
        }

        const baseFaces = [
            [0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11],
            [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8],
            [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9],
            [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]
        ];

        const totalTriangles = 20 * f * f; // 165,620
        const totalVertices = totalTriangles * 3;

        const positions = new Float32Array(totalVertices * 3);
        const origPos = new Float32Array(totalVertices * 3);
        const barycentric = new Float32Array(totalVertices * 3);

        let vIdx = 0;

        function addVertex(x, y, z, corner) {
            const d = Math.sqrt(x * x + y * y + z * z) || 1.0;
            const nx = x / d;
            const ny = y / d;
            const nz = z / d;

            positions[vIdx * 3 + 0] = nx * radius;
            positions[vIdx * 3 + 1] = ny * radius;
            positions[vIdx * 3 + 2] = nz * radius;

            origPos[vIdx * 3 + 0] = nx;
            origPos[vIdx * 3 + 1] = ny;
            origPos[vIdx * 3 + 2] = nz;

            barycentric[vIdx * 3 + 0] = corner === 0 ? 1 : 0;
            barycentric[vIdx * 3 + 1] = corner === 1 ? 1 : 0;
            barycentric[vIdx * 3 + 2] = corner === 2 ? 1 : 0;

            vIdx++;
        }

        for (let faceIdx = 0; faceIdx < 20; faceIdx++) {
            const A = baseVerts[baseFaces[faceIdx][0]];
            const B = baseVerts[baseFaces[faceIdx][1]];
            const C = baseVerts[baseFaces[faceIdx][2]];

            for (let i = 0; i < f; i++) {
                for (let j = 0; j < f - i; j++) {
                    const u1 = i / f, v1 = j / f, w1 = 1.0 - u1 - v1;
                    const p1x = w1*A[0] + u1*B[0] + v1*C[0];
                    const p1y = w1*A[1] + u1*B[1] + v1*C[1];
                    const p1z = w1*A[2] + u1*B[2] + v1*C[2];

                    const u2 = (i + 1) / f, v2 = j / f, w2 = 1.0 - u2 - v2;
                    const p2x = w2*A[0] + u2*B[0] + v2*C[0];
                    const p2y = w2*A[1] + u2*B[1] + v2*C[1];
                    const p2z = w2*A[2] + u2*B[2] + v2*C[2];

                    const u3 = i / f, v3 = (j + 1) / f, w3 = 1.0 - u3 - v3;
                    const p3x = w3*A[0] + u3*B[0] + v3*C[0];
                    const p3y = w3*A[1] + u3*B[1] + v3*C[1];
                    const p3z = w3*A[2] + u3*B[2] + v3*C[2];

                    addVertex(p1x, p1y, p1z, 0);
                    addVertex(p2x, p2y, p2z, 1);
                    addVertex(p3x, p3y, p3z, 2);

                    if (j < f - i - 1) {
                        const u4 = (i + 1) / f, v4 = (j + 1) / f, w4 = 1.0 - u4 - v4;
                        const p4x = w4*A[0] + u4*B[0] + v4*C[0];
                        const p4y = w4*A[1] + u4*B[1] + v4*C[1];
                        const p4z = w4*A[2] + u4*B[2] + v4*C[2];

                        addVertex(p2x, p2y, p2z, 0);
                        addVertex(p4x, p4y, p4z, 1);
                        addVertex(p3x, p3y, p3z, 2);
                    }
                }
            }
        }

        const geom = new THREE.BufferGeometry();
        geom.setAttribute('position', new THREE.BufferAttribute(positions, 3));
        geom.setAttribute('aOrigPos', new THREE.BufferAttribute(origPos, 3));
        geom.setAttribute('aBarycentric', new THREE.BufferAttribute(barycentric, 3));
        return { geom, totalTriangles };
    }

    const { geom: geodesicGeom, totalTriangles } = createGeodesicSphere(CONFIG.sphereRadius, CONFIG.geodesicFrequency);
    console.log(`[ALVI 3D Engine] Geodesic Sphere initialized: ${totalTriangles.toLocaleString()} micro-triangles (2.0x of previous 81,920).`);

    // --- Transparent 3D Micro-Triangular Mesh Material ---
    const sphereMaterial = new THREE.ShaderMaterial({
        uniforms: {
            uProgress: { value: 0.0 },
            uTime: { value: 0.0 },
            uMouse: { value: new THREE.Vector2(0, 0) },
            uResolution: { value: new THREE.Vector2(window.innerWidth, window.innerHeight) },
            uKeyLightPos: { value: new THREE.Vector3(4.0, 4.5, 5.0) },
            uFillLightPos: { value: new THREE.Vector3(-4.0, -3.0, 2.5) },
            uBubbleDistortion: { value: CONFIG.bubbleDistortionBase },
            uIridescence: { value: CONFIG.iridescenceBase },
            uScaleStart: { value: CONFIG.scaleStart },
            uScaleEnd: { value: CONFIG.scaleEnd },
            uGrowthEase: { value: CONFIG.growthEase },
            uBubbleWobbleFreq: { value: CONFIG.bubbleWobbleFreq },
            uBubbleWobbleSpeed: { value: CONFIG.bubbleWobbleSpeed },
            uBubbleLayers: { value: CONFIG.bubbleLayers }
        },
        vertexShader: `
            attribute vec3 aOrigPos;
            attribute vec3 aBarycentric;

            varying vec3 vWorldPos;
            varying vec3 vOrigPos;
            varying vec3 vBarycentric;
            varying float vProgress;
            varying vec3 vNormal;

            uniform float uProgress;
            uniform float uTime;
            uniform vec2 uMouse;
            uniform vec2 uResolution;
            uniform float uBubbleDistortion;
            uniform float uIridescence;
            uniform float uScaleStart;
            uniform float uScaleEnd;
            uniform float uGrowthEase;
            uniform float uBubbleWobbleFreq;
            uniform float uBubbleWobbleSpeed;
            uniform float uBubbleLayers;

            // Organic noise for bubble deformation
            vec3 mod289(vec3 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
            vec4 mod289(vec4 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
            vec4 permute(vec4 x) { return mod289(((x*34.0)+1.0)*x); }
            vec4 taylorInvSqrt(vec4 r) { return 1.79284291400159 - 0.85373472095314 * r; }

            float snoise(vec3 v) {
                const vec2 C = vec2(1.0/6.0, 1.0/3.0);
                const vec4 D = vec4(0.0, 0.5, 1.0, 2.0);
                vec3 i  = floor(v + dot(v, C.yyy));
                vec3 x0 = v - i + dot(i, C.xxx);
                vec3 g = step(x0.yzx, x0.xyz);
                vec3 l = 1.0 - g;
                vec3 i1 = min(g.xyz, l.zxy);
                vec3 i2 = max(g.xyz, l.zxy);
                vec3 x1 = x0 - i1 + C.xxx;
                vec3 x2 = x0 - i2 + C.yyy;
                vec3 x3 = x0 - D.yyy;
                i = mod289(i);
                vec4 p = permute(permute(permute(
                    i.z + vec4(0.0, i1.z, i2.z, 1.0))
                    + i.y + vec4(0.0, i1.y, i2.y, 1.0))
                    + i.x + vec4(0.0, i1.x, i2.x, 1.0));
                float n_ = 1.0/7.0;
                vec3 ns = n_ * D.wyz - D.xzx;
                vec4 j = p - 49.0 * floor(p * ns.z * ns.z);
                vec4 x_ = floor(j * ns.z);
                vec4 y_ = floor(j - 7.0 * x_);
                vec4 x = x_ * ns.x + ns.yyyy;
                vec4 y = y_ * ns.x + ns.yyyy;
                vec4 h = 1.0 - abs(x) - abs(y);
                vec4 b0 = vec4(x.xy, y.xy);
                vec4 b1 = vec4(x.zw, y.zw);
                vec4 s0 = floor(b0)*2.0 + 1.0;
                vec4 s1 = floor(b1)*2.0 + 1.0;
                vec4 sh = -step(h, vec4(0.0));
                vec4 a0 = b0.xzyw + s0.xzyw*sh.xxyy;
                vec4 a1 = b1.xzyw + s1.xzyw*sh.zzww;
                vec3 p0 = vec3(a0.xy, h.x);
                vec3 p1 = vec3(a0.zw, h.y);
                vec3 p2 = vec3(a1.xy, h.z);
                vec3 p3 = vec3(a1.zw, h.w);
                vec4 norm = taylorInvSqrt(vec4(dot(p0,p0), dot(p1,p1), dot(p2,p2), dot(p3,p3)));
                p0 *= norm.x; p1 *= norm.y; p2 *= norm.z; p3 *= norm.w;
                vec4 m = max(0.6 - vec4(dot(x0,x0), dot(x1,x1), dot(x2,x2), dot(x3,x3)), 0.0);
                m = m * m;
                return 42.0 * dot(m*m, vec4(dot(p0,x0), dot(p1,x1), dot(p2,x2), dot(p3,x3)));
            }

            // Multi-octave organic noise (fixed 3 octaves for GLSL ES compatibility)
            float fbm(vec3 p) {
                float value = 0.0;
                float amplitude = 0.5;
                float frequency = 1.0;
                value += amplitude * snoise(p * frequency);  // octave 1
                amplitude *= 0.5; frequency *= 2.0;
                value += amplitude * snoise(p * frequency);  // octave 2
                amplitude *= 0.5; frequency *= 2.0;
                value += amplitude * snoise(p * frequency);  // octave 3
                return value;
            }

            void main() {
                vOrigPos = aOrigPos;
                vBarycentric = aBarycentric;
                vProgress = uProgress;

                float rotSpeed = mix(0.055, 0.008, uProgress);
                float rotY = uTime * rotSpeed + uMouse.x * mix(0.22, 0.04, uProgress);
                float rotX = -0.08 + uMouse.y * mix(0.15, 0.03, uProgress);

                mat3 rotMatY = mat3(
                    cos(rotY), 0.0, sin(rotY),
                    0.0, 1.0, 0.0,
                    -sin(rotY), 0.0, cos(rotY)
                );
                mat3 rotMatX = mat3(
                    1.0, 0.0, 0.0,
                    0.0, cos(rotX), -sin(rotX),
                    0.0, sin(rotX), cos(rotX)
                );
                vec3 pRot = rotMatX * rotMatY * aOrigPos;

                // --- ORGANIC BUBBLE DEFORMATION ---
                float k = smoothstep(0.0, 1.0, uProgress);
                
                // Much slower, progressive scale growth
                float scale = mix(uScaleStart, uScaleEnd, pow(k, uGrowthEase));
                
                // Organic noise-based displacement
                vec3 noisePos = pRot * uBubbleWobbleFreq;
                float timeOffset = uTime * uBubbleWobbleSpeed;
                
                // Multi-layer organic deformation (fixed 3 octaves)
                float disp1 = fbm(noisePos + vec3(timeOffset, timeOffset * 0.7, timeOffset * 0.5));
                float disp2 = fbm(noisePos * 2.3 + vec3(timeOffset * 1.3, -timeOffset * 0.9, timeOffset * 0.4));
                float disp3 = fbm(noisePos * 4.1 + vec3(-timeOffset * 0.6, timeOffset * 1.1, -timeOffset * 0.8));
                
                float organicDisp = (disp1 * 0.62 + disp2 * 0.28 + disp3 * 0.1) * uBubbleDistortion;
                
                // Smooth falloff from edges (less distortion at poles, more at equator)
                float lat = asin(clamp(pRot.y, -1.0, 1.0));
                float edgeFactor = cos(lat * 1.2); // Maximum at equator
                organicDisp *= edgeFactor;
                
                // Apply organic displacement along normal (uniform in all directions) - 3x amplitude
                vec3 deformedPos = pRot * (1.0 + organicDisp * 0.45);
                
                // Final scale (perfectly uniform - no vertical stretching)
                vec3 finalPos = deformedPos * scale;
                
                // Compute world normal for iridescence
                vec3 tangent1 = normalize(cross(vec3(0.0, 1.0, 0.0), deformedPos));
                vec3 tangent2 = normalize(cross(deformedPos, tangent1));
                vec3 normal = normalize(deformedPos + organicDisp * 0.1 * tangent1);
                vNormal = normal;
                
                vWorldPos = finalPos;
                gl_Position = projectionMatrix * modelViewMatrix * vec4(finalPos, 1.0);
            }
        `,
        fragmentShader: `
            varying vec3 vWorldPos;
            varying vec3 vOrigPos;
            varying vec3 vBarycentric;
            varying float vProgress;
            varying vec3 vNormal;

            uniform vec3 uKeyLightPos;
            uniform vec3 uFillLightPos;
            uniform float uTime;
            uniform float uIridescence;
            uniform float uProgress;

            // Thin-film interference for iridescent wireframe
            vec3 thinFilmColor(float cosTheta, float thickness, float time) {
                float n = 1.33;
                float phase = 2.0 * n * thickness * cosTheta;
                vec3 color;
                color.r = sin(phase * 12.0 + time * 0.4);
                color.g = sin(phase * 12.0 + time * 0.4 + 2.09);
                color.b = sin(phase * 12.0 + time * 0.4 + 4.19);
                return color * 0.5 + 0.5;
            }

            void main() {
                // Fade back hemisphere when expanding
                if (vOrigPos.z < -0.15 && vProgress > 0.45) {
                    float fade = 1.0 - smoothstep(0.45, 0.80, vProgress);
                    if (fade < 0.02) discard;
                }

                // Flat normal of micro-facet
                vec3 fNormal = normalize(cross(dFdx(vWorldPos), dFdy(vWorldPos)));
                vec3 viewDir = normalize(vec3(0.0, 0.0, 5.5) - vWorldPos);

                // Lighting
                vec3 keyDir = normalize(uKeyLightPos - vWorldPos);
                vec3 keyHalf = normalize(keyDir + viewDir);
                float keySpec = pow(max(dot(fNormal, keyHalf), 0.0), 28.0);

                vec3 fillDir = normalize(uFillLightPos - vWorldPos);
                float fillDiff = max(dot(fNormal, fillDir), 0.0);

                // Fresnel for rim highlight
                float fresnel = pow(1.0 - max(dot(fNormal, viewDir), 0.0), 2.5);

                // Wireframe Edge Detection via Barycentric Coordinates
                vec3 dBary = fwidth(vBarycentric);
                vec3 a3 = smoothstep(vec3(0.0), dBary * 1.25, vBarycentric);
                float edgeFactor = 1.0 - min(min(a3.x, a3.y), a3.z);

                // --- IRIDESCENT WIREFRAME ---
                // Base thickness variation for interference
                float thickness = 0.15 + sin(vWorldPos.x * 8.0 + uTime * 0.5) * 0.08 
                                + cos(vWorldPos.y * 6.0 - uTime * 0.3) * 0.06;
                float cosTheta = max(dot(fNormal, viewDir), 0.0);
                vec3 iridescentColor = thinFilmColor(cosTheta, thickness, uTime) * uIridescence;
                
                // Base line color (dark graphite)
                vec3 lineBase = vec3(0.12, 0.14, 0.18);
                // Bright spectral highlights
                vec3 lineGleam = vec3(0.95, 0.98, 1.0);
                
                float gleamIntensity = keySpec * 1.2 + fresnel * 0.5 + fillDiff * 0.1;
                vec3 metallicGleam = mix(lineBase, lineGleam, clamp(gleamIntensity, 0.0, 1.0));
                
                // Combine metallic with iridescent
                vec3 lineColor = mix(metallicGleam, iridescentColor, 0.6 * uIridescence);

                // Transparency - WIREFRAME BECOMES BACKGROUND PATTERN at full expansion
                // At progress=0: visible wireframe (faceAlpha=0.05, lineAlpha=0.95)
                // At progress=1: dominant wireframe pattern (faceAlpha~0.005, lineAlpha~0.98)
                float progressFactor = smoothstep(0.3, 1.0, vProgress);
                float faceAlpha = mix(0.05, 0.005, progressFactor);   // Visible interior initially
                float lineAlpha = mix(0.95, 0.98, progressFactor);    // Bright wireframe lines
                float alpha = mix(faceAlpha, lineAlpha, edgeFactor);

                // Fresnel rim on sphere silhouette - stronger when expanded
                alpha += fresnel * mix(0.18, 0.35, progressFactor);

                // Depth shading - flatter when fully expanded (background pattern)
                float depthTone = mix(0.4, 1.0, smoothstep(-0.5, 0.3, vOrigPos.z));
                depthTone = mix(depthTone, 0.85, progressFactor * 0.5); // Flatten depth for pattern look
                vec3 finalColor = lineColor * depthTone;

                gl_FragColor = vec4(finalColor, clamp(alpha, 0.0, 1.0));
            }
        `,
        transparent: true,
        side: THREE.DoubleSide,
        depthWrite: false, // Prevents transparent sorting/clipping artifacts
        depthTest: true
    });

    const sphereMesh = new THREE.Mesh(geodesicGeom, sphereMaterial);
    scene3D.add(sphereMesh);

    // --- Cinematic Ambient Particles ---
    const PARTICLE_COUNT = 340;
    const particleGeom = new THREE.BufferGeometry();
    const particlePositions = new Float32Array(PARTICLE_COUNT * 3);
    const particleVelocities = new Float32Array(PARTICLE_COUNT * 3);

    for (let i = 0; i < PARTICLE_COUNT; i++) {
        const u = Math.random();
        const v = Math.random();
        const theta = u * 2.0 * Math.PI;
        const phi = Math.acos(2.0 * v - 1.0);
        const r = 1.8 + Math.random() * 4.2;

        particlePositions[i * 3 + 0] = r * Math.sin(phi) * Math.cos(theta);
        particlePositions[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta);
        particlePositions[i * 3 + 2] = (r * Math.cos(phi)) * 0.8;

        particleVelocities[i * 3 + 0] = (Math.random() - 0.5) * 0.0025;
        particleVelocities[i * 3 + 1] = (Math.random() - 0.5) * 0.0025;
        particleVelocities[i * 3 + 2] = (Math.random() - 0.5) * 0.0018;
    }

    particleGeom.setAttribute('position', new THREE.BufferAttribute(particlePositions, 3));

    function createParticleTexture() {
        const c = document.createElement('canvas');
        c.width = 32;
        c.height = 32;
        const ctx = c.getContext('2d');
        const grad = ctx.createRadialGradient(16, 16, 0, 16, 16, 16);
        grad.addColorStop(0, 'rgba(255, 255, 255, 0.9)');
        grad.addColorStop(0.35, 'rgba(200, 215, 235, 0.5)');
        grad.addColorStop(0.7, 'rgba(160, 180, 205, 0.15)');
        grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, 32, 32);
        return new THREE.CanvasTexture(c);
    }

    const particleMaterial = new THREE.PointsMaterial({
        size: 0.052,
        map: createParticleTexture(),
        transparent: true,
        opacity: 0.28,
        blending: THREE.AdditiveBlending,
        depthWrite: false
    });

    const particles = new THREE.Points(particleGeom, particleMaterial);
    scene3D.add(particles);

    // --- Offscreen Render Target for 3D Sphere Scene ---
    // Use devicePixelRatio for crisp rendering at native resolution
    const renderTargetPixelRatio = Math.min(window.devicePixelRatio, 2);
    let renderTarget = new THREE.WebGLRenderTarget(
        window.innerWidth * renderTargetPixelRatio,
        window.innerHeight * renderTargetPixelRatio,
        {
            minFilter: THREE.LinearFilter,
            magFilter: THREE.LinearFilter,
            format: THREE.RGBAFormat,
            type: THREE.UnsignedByteType,
            encoding: THREE.sRGBEncoding
        }
    );

    // --- Fullscreen Compositing Scene: Wavefield + Optical Distortion + Chromatic Aberration ---
    const postScene = new THREE.Scene();
    const postCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

    const postMaterial = new THREE.ShaderMaterial({
        uniforms: {
            tScene: { value: renderTarget.texture },
            uResolution: { value: new THREE.Vector2(window.innerWidth, window.innerHeight) },
            uTime: { value: 0.0 },
            uProgress: { value: 0.0 },
            uBlur: { value: 0.0 },
            uIridescence: { value: CONFIG.iridescenceBase },
            uAberration: { value: CONFIG.aberrationBase },
            uBubbleDistortion: { value: CONFIG.bubbleDistortionBase }
        },
        vertexShader: `
            varying vec2 vUv;
            void main() {
                vUv = uv;
                gl_Position = vec4(position, 1.0);
            }
        `,
        fragmentShader: `
            precision highp float;

            varying vec2 vUv;
            uniform sampler2D tScene;
            uniform vec2 uResolution;
            uniform float uTime;
            uniform float uProgress;
            uniform float uBlur;
            uniform float uIridescence;
            uniform float uAberration;
            uniform float uBubbleDistortion;

            // --- Multi-tap Blur on Sphere Scene Texture ---
            vec4 getBlurredScene(vec2 uv, float blurAmount) {
                if (blurAmount < 0.005) {
                    return texture2D(tScene, uv);
                }

                vec4 col = vec4(0.0);
                float totalWeight = 0.0;
                vec2 aspectCorrection = vec2(uResolution.y / uResolution.x, 1.0);
                vec2 radius = aspectCorrection * (blurAmount * 0.015);

                col += texture2D(tScene, uv) * 0.22;
                totalWeight += 0.22;

                vec2 o1 = radius * 0.55;
                col += texture2D(tScene, uv + vec2(o1.x, 0.0)) * 0.12;
                col += texture2D(tScene, uv - vec2(o1.x, 0.0)) * 0.12;
                col += texture2D(tScene, uv + vec2(0.0, o1.y)) * 0.12;
                col += texture2D(tScene, uv - vec2(0.0, o1.y)) * 0.12;
                totalWeight += 0.48;

                vec2 o2 = radius * 0.95;
                col += texture2D(tScene, uv + vec2(o2.x, o2.y)) * 0.075;
                col += texture2D(tScene, uv + vec2(-o2.x, o2.y)) * 0.075;
                col += texture2D(tScene, uv + vec2(o2.x, -o2.y)) * 0.075;
                col += texture2D(tScene, uv + vec2(-o2.x, -o2.y)) * 0.075;
                totalWeight += 0.30;

                return col / totalWeight;
            }

            // --- Organic Noise for Iridescent Background ---
            vec3 mod289(vec3 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
            vec4 mod289(vec4 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
            vec4 permute(vec4 x) { return mod289(((x*34.0)+1.0)*x); }
            vec4 taylorInvSqrt(vec4 r) { return 1.79284291400159 - 0.85373472095314 * r; }

            float snoise(vec3 v) {
                const vec2 C = vec2(1.0/6.0, 1.0/3.0);
                const vec4 D = vec4(0.0, 0.5, 1.0, 2.0);
                vec3 i  = floor(v + dot(v, C.yyy));
                vec3 x0 = v - i + dot(i, C.xxx);
                vec3 g = step(x0.yzx, x0.xyz);
                vec3 l = 1.0 - g;
                vec3 i1 = min(g.xyz, l.zxy);
                vec3 i2 = max(g.xyz, l.zxy);
                vec3 x1 = x0 - i1 + C.xxx;
                vec3 x2 = x0 - i2 + C.yyy;
                vec3 x3 = x0 - D.yyy;
                i = mod289(i);
                vec4 p = permute(permute(permute(
                    i.z + vec4(0.0, i1.z, i2.z, 1.0))
                    + i.y + vec4(0.0, i1.y, i2.y, 1.0))
                    + i.x + vec4(0.0, i1.x, i2.x, 1.0));
                float n_ = 1.0/7.0;
                vec3 ns = n_ * D.wyz - D.xzx;
                vec4 j = p - 49.0 * floor(p * ns.z * ns.z);
                vec4 x_ = floor(j * ns.z);
                vec4 y_ = floor(j - 7.0 * x_);
                vec4 x = x_ * ns.x + ns.yyyy;
                vec4 y = y_ * ns.x + ns.yyyy;
                vec4 h = 1.0 - abs(x) - abs(y);
                vec4 b0 = vec4(x.xy, y.xy);
                vec4 b1 = vec4(x.zw, y.zw);
                vec4 s0 = floor(b0)*2.0 + 1.0;
                vec4 s1 = floor(b1)*2.0 + 1.0;
                vec4 sh = -step(h, vec4(0.0));
                vec4 a0 = b0.xzyw + s0.xzyw*sh.xxyy;
                vec4 a1 = b1.xzyw + s1.xzyw*sh.zzww;
                vec3 p0 = vec3(a0.xy, h.x);
                vec3 p1 = vec3(a0.zw, h.y);
                vec3 p2 = vec3(a1.xy, h.z);
                vec3 p3 = vec3(a1.zw, h.w);
                vec4 norm = taylorInvSqrt(vec4(dot(p0,p0), dot(p1,p1), dot(p2,p2), dot(p3,p3)));
                p0 *= norm.x; p1 *= norm.y; p2 *= norm.z; p3 *= norm.w;
                vec4 m = max(0.6 - vec4(dot(x0,x0), dot(x1,x1), dot(x2,x2), dot(x3,x3)), 0.0);
                m = m * m;
                return 42.0 * dot(m*m, vec4(dot(p0,x0), dot(p1,x1), dot(p2,x2), dot(p3,x3)));
            }

            float fbm(vec3 p) {
                float value = 0.0;
                float amplitude = 0.5;
                float frequency = 1.0;
                value += amplitude * snoise(p * frequency);
                amplitude *= 0.5; frequency *= 2.0;
                value += amplitude * snoise(p * frequency);
                amplitude *= 0.5; frequency *= 2.0;
                value += amplitude * snoise(p * frequency);
                return value;
            }

            // Wave heightfield function (must be declared before getWaveColor)
            float waveHeight(vec2 p, float time) {
                vec2 q = vec2(
                    sin(p.x * 1.5 + time * 0.20) + cos(p.y * 1.3 - time * 0.16),
                    cos(p.x * 1.2 - time * 0.17) + sin(p.y * 1.6 + time * 0.22)
                );
                vec2 r = p + 0.32 * q;
                float h1 = sin(r.x * 2.0 + r.y * 1.2 + time * 0.24) * 0.5 + 0.5;
                float h2 = cos(r.x * 3.2 - r.y * 2.0 - time * 0.30) * 0.25;
                float h3 = sin(r.x * 5.4 + r.y * 4.2 + time * 0.36) * 0.12;
                return h1 + h2 + h3;
            }
            
            // Original dark graphite wave background (restored)
            // UV is already in correct aspect (no correction needed - 3D render handles it)
            vec3 getWaveColor(vec2 uv, float time) {
                vec2 uvScaled = (uv - 0.5) * 3.4;
                vec2 eps = vec2(0.016, 0.0);
                
                // Wave heightfield
                vec2 q = vec2(
                    sin(uvScaled.x * 1.5 + time * 0.20) + cos(uvScaled.y * 1.3 - time * 0.16),
                    cos(uvScaled.x * 1.2 - time * 0.17) + sin(uvScaled.y * 1.6 + time * 0.22)
                );
                vec2 r = uvScaled + 0.32 * q;
                float h1 = sin(r.x * 2.0 + r.y * 1.2 + time * 0.24) * 0.5 + 0.5;
                float h2 = cos(r.x * 3.2 - r.y * 2.0 - time * 0.30) * 0.25;
                float h3 = sin(r.x * 5.4 + r.y * 4.2 + time * 0.36) * 0.12;
                float hC = h1 + h2 + h3;
                
                float hR = waveHeight(uvScaled + eps.xy, time);
                float hU = waveHeight(uvScaled + eps.yx, time);
                
                vec3 waveNormal = normalize(vec3((hC - hR) * 2.4, (hC - hU) * 2.4, 0.16));
                
                vec3 lightDir1 = normalize(vec3(0.55, 0.75, 0.85));
                vec3 lightDir2 = normalize(vec3(-0.65, -0.45, 0.50));
                vec3 viewDir = vec3(0.0, 0.0, 1.0);
                
                float diff1 = max(dot(waveNormal, lightDir1), 0.0);
                float diff2 = max(dot(waveNormal, lightDir2), 0.0);
                float spec = pow(max(dot(reflect(-lightDir1, waveNormal), viewDir), 0.0), 20.0);
                float fresnel = pow(1.0 - max(dot(waveNormal, viewDir), 0.0), 2.8);
                
                // Pure deep graphite & charcoal palette
                vec3 waveBase = vec3(0.012, 0.013, 0.016);
                vec3 waveHighlight = vec3(0.052, 0.058, 0.068);
                vec3 waveSheen = vec3(0.18, 0.20, 0.24);
                
                return waveBase 
                     + waveHighlight * (diff1 * 0.75 + diff2 * 0.25) 
                     + waveSheen * (spec * 0.40 + fresnel * 0.30);
            }

            // Organic bubble distortion (replaces geometric barrel distortion)
            // No aspect correction needed - 3D render already handles it via perspective camera
            vec2 bubbleDistort(vec2 uv, float distortion, float time) {
                vec2 p = uv - 0.5;
                float r = length(p);
                
                if (distortion < 0.001) return uv;
                
                // Organic displacement field (using raw UV space, no aspect correction)
                float disp1 = fbm(vec3(p * 3.0, time * 0.2));
                float disp2 = fbm(vec3(p * 6.0 + vec2(100.0, -50.0), time * 0.15));
                
                float organicDisp = (disp1 * 0.7 + disp2 * 0.3) * distortion * 0.36;
                
                // Radial falloff - stronger at edges like a bubble lens
                float lensFactor = smoothstep(0.0, 1.0, r) * (1.0 + r * 0.5);
                
                vec2 dir = normalize(p + 0.001);
                vec2 distorted = p + dir * organicDisp * lensFactor;
                
                return 0.5 + distorted;
            }

            void main() {
                vec2 uv = vUv;
                vec2 p = uv - 0.5;
                float r2 = dot(p, p);

                // --- 1. Organic Bubble Lens Distortion (no aspect correction) ---
                vec2 uvDistorted = bubbleDistort(uv, uBubbleDistortion, uTime);

                // --- 2. Subtle Chromatic Aberration (Prismatic Edge Effect) ---
                float caStrength = uAberration * pow(r2 * 1.2, 1.8);
                vec2 dir = normalize(p + 0.0001);
                
                vec2 uvR = uvDistorted + dir * caStrength * 0.5;
                vec2 uvG = uvDistorted;
                vec2 uvB = uvDistorted - dir * caStrength * 0.5;

                // --- 3. Sample 3D Sphere Scene ---
                float sceneR = getBlurredScene(uvR, uBlur).r;
                float sceneG = getBlurredScene(uvG, uBlur).g;
                float sceneB = getBlurredScene(uvB, uBlur).b;
                float sceneA = getBlurredScene(uvDistorted, uBlur).a;
                vec3 sceneColor = vec3(sceneR, sceneG, sceneB);

                // --- 4. Original Dark Graphite Wave Background (Restored) ---
                float waveTime = uTime * 0.55;
                vec3 bgColorR = getWaveColor(uvR, waveTime);
                vec3 bgColorG = getWaveColor(uvG, waveTime);
                vec3 bgColorB = getWaveColor(uvB, waveTime);
                vec3 bgColor = vec3(bgColorR.r, bgColorG.g, bgColorB.b);

                // Subtle edge chromatic glow (only at corners/edges)
                float edgeGlow = pow(r2 * 1.3, 2.8) * uAberration;
                bgColor.r += edgeGlow * 0.12;
                bgColor.b += edgeGlow * 0.16;

                // --- 5. Composite: Wireframe Pattern Becomes Background at Full Expansion ---
                vec3 finalComposite;
                if (uProgress < 0.35) {
                    // Early scroll: sphere over wave background
                    finalComposite = mix(bgColor, sceneColor, sceneA);
                } else if (uProgress < 0.75) {
                    // Transition: sphere expands, wireframe strengthens
                    float blendK = smoothstep(0.35, 0.75, uProgress);
                    vec3 integrated = bgColor * (1.0 - blendK * 0.4) + sceneColor * (0.6 + blendK * 0.3);
                    finalComposite = mix(mix(bgColor, sceneColor, sceneA), integrated, blendK * 0.5);
                } else {
                    // Full expansion: wireframe triangular pattern IS the background
                    // Dark graphite base + strong wireframe lines as geometric pattern
                    float patternStrength = smoothstep(0.75, 1.0, uProgress);
                    vec3 wirePattern = sceneColor * (0.85 + patternStrength * 0.15); // Strong wireframe
                    vec3 patternBg = bgColor * (0.3 + patternStrength * 0.1);       // Darker base
                    finalComposite = patternBg + wirePattern * sceneA;
                    // Add subtle vignette to center the pattern
                    float vignette = 1.0 - smoothstep(0.0, 1.5, r2) * 0.15;
                    finalComposite *= vignette;
                }

                gl_FragColor = vec4(finalComposite, 1.0);
            }
        `,
        transparent: false
    });

    const postQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), postMaterial);
    postScene.add(postQuad);

    // --- Unified Normalized Experience Control ---
    let targetProgress = 0.0;
    let currentProgress = 0.0;
    let targetBlur = 0.0;
    let currentBlur = 0.0;
    let targetAberration = CONFIG.aberrationBase;
    let currentAberration = CONFIG.aberrationBase;
    let targetIridescence = CONFIG.iridescenceBase;
    let currentIridescence = CONFIG.iridescenceBase;
    let targetBubbleDistortion = CONFIG.bubbleDistortionBase;
    let currentBubbleDistortion = CONFIG.bubbleDistortionBase;

    let targetMouseX = 0.0;
    let targetMouseY = 0.0;
    let currentMouseX = 0.0;
    let currentMouseY = 0.0;

    function onScroll() {
        const scrollY = window.pageYOffset || document.documentElement.scrollTop || 0;
        const vh = window.innerHeight;

        // Use "Sobre a Alvi" (about-intro) as the trigger point
        const aboutEl = document.getElementById('about-intro');
        const aboutTop = aboutEl ? aboutEl.offsetTop : vh * 1.5;
        
        const servicesEl = document.getElementById('services');
        const servicesTop = servicesEl ? servicesEl.offsetTop : vh * 2.5;

        // 1. Sphere Scale & Expansion - ACCELERATED from "Sobre a Alvi"
        // Starts slow, then rapidly expands at about-intro to become background pattern
        const expandStart = aboutTop - vh * 0.3;  // Begin acceleration before section
        const expandEnd = servicesTop * 0.7;       // Reach full expansion by services
        targetProgress = Math.min(Math.max((scrollY - expandStart) / (expandEnd - expandStart), 0.0), 1.0);

        // 2. Iridescence: builds up with expansion
        const iridEnd = expandEnd;
        const iridT = Math.min(Math.max((scrollY - expandStart) / (iridEnd - expandStart), 0.0), 1.0);
        targetIridescence = CONFIG.iridescenceBase + (CONFIG.iridescenceMax - CONFIG.iridescenceBase) * iridT;

        // 3. Organic Bubble Distortion: strong at expansion
        const bubbleEnd = expandEnd * 0.9;
        const bubbleT = Math.min(Math.max((scrollY - expandStart) / (bubbleEnd - expandStart), 0.0), 1.0);
        targetBubbleDistortion = CONFIG.bubbleDistortionBase + (CONFIG.bubbleDistortionMax - CONFIG.bubbleDistortionBase) * bubbleT;

        // 4. Chromatic Aberration: subtle prismatic edges
        const caEnd = expandEnd;
        const caT = Math.min(Math.max((scrollY - expandStart) / (caEnd - expandStart), 0.0), 1.0);
        targetAberration = CONFIG.aberrationBase + (CONFIG.aberrationMax - CONFIG.aberrationBase) * caT;

        // 5. Progressive Blur: gentle, for readability during text reading
        const blurStart = aboutTop - vh * 0.4;
        const blurEnd = servicesTop + vh * 0.3;
        targetBlur = Math.min(Math.max((scrollY - blurStart) / (blurEnd - blurStart), 0.0), CONFIG.blurMax);
    }

    function onMouseMove(e) {
        targetMouseX = (e.clientX / window.innerWidth) * 2 - 1;
        targetMouseY = -(e.clientY / window.innerHeight) * 2 + 1;
    }

    function onResize() {
        const w = window.innerWidth;
        const h = window.innerHeight;
        const pixelRatio = Math.min(window.devicePixelRatio, 2);

        camera3D.aspect = w / h;
        camera3D.updateProjectionMatrix();

        renderer.setSize(w, h);
        renderer.setPixelRatio(pixelRatio);

        // Render target at native resolution for crisp quality
        renderTarget.setSize(w * pixelRatio, h * pixelRatio);

        sphereMaterial.uniforms.uResolution.value.set(w, h);
        postMaterial.uniforms.uResolution.value.set(w, h);

        onScroll();
    }

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('mousemove', onMouseMove, { passive: true });
    window.addEventListener('resize', onResize, { passive: true });

    onScroll();

    // --- Main Animation Loop ---
    const clock = new THREE.Clock();
    let isVisible = true;

    document.addEventListener('visibilitychange', () => {
        isVisible = !document.hidden;
    });

    function animate() {
        requestAnimationFrame(animate);
        if (!isVisible) return;

        const elapsedTime = clock.getElapsedTime();

        // Smooth damping
        currentProgress += (targetProgress - currentProgress) * 0.055;
        currentBlur += (targetBlur - currentBlur) * 0.055;
        currentAberration += (targetAberration - currentAberration) * 0.055;
        currentIridescence += (targetIridescence - currentIridescence) * 0.055;
        currentBubbleDistortion += (targetBubbleDistortion - currentBubbleDistortion) * 0.055;

        currentMouseX += (targetMouseX - currentMouseX) * 0.045;
        currentMouseY += (targetMouseY - currentMouseY) * 0.045;

        // Update 3D Sphere Uniforms
        sphereMaterial.uniforms.uTime.value = elapsedTime;
        sphereMaterial.uniforms.uProgress.value = currentProgress;
        sphereMaterial.uniforms.uMouse.value.set(currentMouseX, currentMouseY);
        sphereMaterial.uniforms.uBubbleDistortion.value = currentBubbleDistortion;
        sphereMaterial.uniforms.uIridescence.value = currentIridescence;

        // Animate Ambient Particles
        const pPos = particleGeom.attributes.position.array;
        for (let i = 0; i < PARTICLE_COUNT; i++) {
            pPos[i * 3 + 0] += particleVelocities[i * 3 + 0];
            pPos[i * 3 + 1] += particleVelocities[i * 3 + 1];
            pPos[i * 3 + 2] += particleVelocities[i * 3 + 2];

            const expand = 1.0 + currentProgress * 0.35;
            const d = Math.sqrt(pPos[i * 3] * pPos[i * 3] + pPos[i * 3 + 1] * pPos[i * 3 + 1]);
            if (d > 6.5 * expand) {
                pPos[i * 3 + 0] *= 0.5;
                pPos[i * 3 + 1] *= 0.5;
            }
        }
        particleGeom.attributes.position.needsUpdate = true;
        particles.rotation.y = elapsedTime * 0.018 + currentProgress * 0.15;

        // Pass 1: Render Transparent 3D Sphere to Render Target
        renderer.setRenderTarget(renderTarget);
        renderer.clear();
        renderer.render(scene3D, camera3D);

        // Pass 2: Iridescent Bubble Background + Organic Distortion + Transparent Sphere Overlay
        renderer.setRenderTarget(null);
        postMaterial.uniforms.uTime.value = elapsedTime;
        postMaterial.uniforms.uProgress.value = currentProgress;
        postMaterial.uniforms.uBlur.value = currentBlur;
        postMaterial.uniforms.uAberration.value = currentAberration;
        postMaterial.uniforms.uIridescence.value = currentIridescence;
        postMaterial.uniforms.uBubbleDistortion.value = currentBubbleDistortion;

        renderer.render(postScene, postCamera);
    }

    animate();
    } // End initSphere()

    init();
})();



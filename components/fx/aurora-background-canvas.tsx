"use client";

import { useEffect, useRef, useState } from "react";

const VERTEX_SHADER = `#version 300 es
in vec2 a_position;
out vec2 v_uv;
void main() {
  v_uv = a_position * 0.5 + 0.5;
  gl_Position = vec4(a_position, 0.0, 1.0);
}
`;

// 奶黄 / 浅粉 / 薰衣草三色极光着色器（参照 React Bits Aurora 思路）
const FRAGMENT_SHADER = `#version 300 es
precision mediump float;
in vec2 v_uv;
out vec4 outColor;

uniform float u_time;
uniform vec2 u_resolution;
uniform vec2 u_mouse;

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
    mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}

float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.52;
  mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
  for (int i = 0; i < 4; i++) {
    v += a * noise(p);
    p = rot * p * 2.02;
    a *= 0.5;
  }
  return v;
}

void main() {
  vec2 uv = v_uv;
  vec2 drift = (u_mouse - 0.5) * 0.14;
  float t = u_time * 0.22;

  vec2 q = vec2(
    fbm(uv * 2.2 + vec2(t * 0.7, -t * 0.4) + drift),
    fbm(uv * 2.4 + vec2(-t * 0.5, t * 0.6) - drift * 0.6)
  );

  float wave1 = sin((uv.x * 2.8 + q.x * 2.4) + t * 1.1) * 0.5 + 0.5;
  float wave2 = cos((uv.y * 2.2 + q.y * 2.2) - t * 0.9) * 0.5 + 0.5;
  float ribbon = smoothstep(0.12, 0.92, fbm(uv * 1.8 + q * 1.5 + vec2(0.0, t * 0.35)));

  // 柔和奶黄、桃粉、薰衣草紫
  vec3 cHoney = vec3(1.00, 0.86, 0.46);
  vec3 cRose = vec3(1.00, 0.69, 0.78);
  vec3 cLavender = vec3(0.75, 0.70, 0.96);

  vec3 col = mix(cHoney, cRose, smoothstep(0.2, 0.85, wave1));
  col = mix(col, cLavender, smoothstep(0.25, 0.9, wave2) * 0.72);

  // 顶部与四周柔和渐变，保证正文阅读清晰
  float topMask = smoothstep(0.05, 0.98, uv.y * 0.88 + 0.18);
  float alpha = ribbon * topMask * 0.34;

  outColor = vec4(col, alpha);
}
`;

function compileShader(gl: WebGL2RenderingContext, type: number, source: string) {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

export function AuroraBackgroundCanvas() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [fallback, setFallback] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const gl = canvas.getContext("webgl2", {
      alpha: true,
      antialias: false,
      depth: false,
      stencil: false,
      powerPreference: "low-power",
      premultipliedAlpha: true,
    });

    if (!gl) {
      queueMicrotask(() => setFallback(true));
      return;
    }

    const vs = compileShader(gl, gl.VERTEX_SHADER, VERTEX_SHADER);
    const fs = compileShader(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER);
    if (!vs || !fs) {
      if (vs) gl.deleteShader(vs);
      if (fs) gl.deleteShader(fs);
      queueMicrotask(() => setFallback(true));
      return;
    }

    const program = gl.createProgram();
    if (!program) {
      gl.deleteShader(vs);
      gl.deleteShader(fs);
      queueMicrotask(() => setFallback(true));
      return;
    }

    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      gl.deleteProgram(program);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
      queueMicrotask(() => setFallback(true));
      return;
    }

    const buffer = gl.createBuffer();
    if (!buffer) {
      gl.deleteProgram(program);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
      queueMicrotask(() => setFallback(true));
      return;
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
      gl.STATIC_DRAW,
    );

    const posLoc = gl.getAttribLocation(program, "a_position");
    const timeLoc = gl.getUniformLocation(program, "u_time");
    const resLoc = gl.getUniformLocation(program, "u_resolution");
    const mouseLoc = gl.getUniformLocation(program, "u_mouse");

    gl.enableVertexAttribArray(posLoc);
    gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);
    gl.useProgram(program);

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1, 1100 / Math.max(innerWidth, innerHeight, 1));
      const width = Math.max(1, Math.floor(window.innerWidth * dpr));
      const height = Math.max(1, Math.floor(window.innerHeight * dpr));
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
        gl.viewport(0, 0, width, height);
      }
    };
    resize();

    let targetX = 0.5;
    let targetY = 0.5;
    let currentX = 0.5;
    let currentY = 0.5;
    let rafId = 0;
    let paused = document.hidden;
    const startTime = performance.now();

    const onPointerMove = (event: PointerEvent) => {
      if (window.innerWidth <= 0 || window.innerHeight <= 0) return;
      targetX = event.clientX / window.innerWidth;
      targetY = 1 - event.clientY / window.innerHeight;
    };

    let lastDraw = 0;
    const render = (now: number) => {
      if (paused) return;
      if (now - lastDraw < 1000 / 24) {
        rafId = window.requestAnimationFrame(render);
        return;
      }
      lastDraw = now;
      currentX += (targetX - currentX) * 0.05;
      currentY += (targetY - currentY) * 0.05;

      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform1f(timeLoc, (now - startTime) * 0.001);
      gl.uniform2f(resLoc, canvas.width, canvas.height);
      gl.uniform2f(mouseLoc, currentX, currentY);
      gl.drawArrays(gl.TRIANGLES, 0, 6);

      rafId = window.requestAnimationFrame(render);
    };

    const onLost = () => {
      paused = true;
      window.cancelAnimationFrame(rafId);
      setFallback(true);
    };
    const onVisibility = () => {
      if (gl.isContextLost() || paused === document.hidden) return;
      paused = document.hidden;
      if (paused) {
        window.cancelAnimationFrame(rafId);
      } else {
        rafId = window.requestAnimationFrame(render);
      }
    };

    canvas.addEventListener("webglcontextlost", onLost);
    window.addEventListener("resize", resize, { passive: true });
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    document.addEventListener("visibilitychange", onVisibility);

    if (!paused) {
      rafId = window.requestAnimationFrame(render);
    }

    return () => {
      window.cancelAnimationFrame(rafId);
      canvas.removeEventListener("webglcontextlost", onLost);
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointermove", onPointerMove);
      document.removeEventListener("visibilitychange", onVisibility);
      gl.deleteBuffer(buffer);
      gl.deleteProgram(program);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
    };
  }, [fallback]);

  if (fallback) {
    return (
      <div
        data-glass-skip=""
        data-aurora-mode="static"
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 -z-10 bg-[radial-gradient(ellipse_at_20%_10%,rgba(255,218,102,0.28),transparent_55%),radial-gradient(ellipse_at_80%_15%,rgba(255,155,179,0.22),transparent_50%),radial-gradient(ellipse_at_55%_85%,rgba(183,168,232,0.22),transparent_55%)]"
      />
    );
  }

  return (
    <canvas
      ref={canvasRef}
      data-glass-skip=""
      data-aurora-mode="webgl"
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 -z-10 size-full"
    />
  );
}

import type { ExpoWebGLRenderingContext } from "expo-gl";

import { SCENE_LIGHT, type Daylight, type SceneLight } from "@/lib/daylight";
import { SAMPLES } from "@/lib/ridge";
import { FRAGMENT, VERTEX } from "./shader";

const FRAME_MS = 31; // about 30 a second is plenty for drifting sand
const RIDGE_MS = 700;
const LIGHT_MS = 900;
// The sand settles once nobody has touched the screen for a while, so an app
// left open doesn't keep the graphics chip busy.
const AWAKE_MS = 20_000;
const SETTLE_MS = 2_500;

const easeInOut = (t: number) => (t < 0.5 ? 8 * t ** 4 : 1 - (-2 * t + 2) ** 4 / 2);
const smooth = (t: number) => t * t * (3 - 2 * t);
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

function mixLight(a: SceneLight, b: SceneLight, t: number): SceneLight {
  const each = <T extends number[]>(p: T, q: T) => p.map((v, i) => mix(v, q[i], t)) as T;
  return {
    top: each(a.top, b.top),
    mid: each(a.mid, b.mid),
    hor: each(a.hor, b.hor),
    sunC: each(a.sunC, b.sunC),
    amb: each(a.amb, b.amb),
    L: each(a.L, b.L),
    sun: each(a.sun, b.sun),
    disc: mix(a.disc, b.disc, t),
    stars: mix(a.stars, b.stars, t),
  };
}

export interface SceneFrame {
  width: number;
  /** The sand line, from the top of the screen */
  base: number;
}

/** Draws the dune, and moves it from one price line or light to the next. */
export class DuneEngine {
  private at: Record<string, WebGLUniformLocation | null> = {};
  private bytes = new Uint8Array(SAMPLES * 4);
  private ridge: Float32Array;
  private ridgeMove: { from: Float32Array; to: Float32Array; since: number } | null = null;
  private light: SceneLight;
  private lightMove: { from: SceneLight; to: SceneLight; since: number } | null = null;
  private frame = 0;
  private lastDraw = 0;
  private sand = 3;
  private awakeUntil = 0;
  private playing = false;

  /** Throws when this phone can't run the shader. */
  constructor(
    private gl: ExpoWebGLRenderingContext,
    private scene: SceneFrame,
    ridge: Float32Array,
    light: Daylight,
    private calm: boolean
  ) {
    this.ridge = ridge;
    this.light = SCENE_LIGHT[light];

    const program = gl.createProgram();
    for (const [type, source] of [
      [gl.VERTEX_SHADER, VERTEX],
      [gl.FRAGMENT_SHADER, FRAGMENT],
    ] as const) {
      const shader = gl.createShader(type);
      if (!program || !shader) throw new Error("No graphics context");
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
        throw new Error(gl.getShaderInfoLog(shader) || "The dune shader did not compile");
      }
      gl.attachShader(program, shader);
    }
    gl.bindAttribLocation(program, 0, "p");
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      throw new Error(gl.getProgramInfoLog(program) || "The dune shader did not link");
    }
    gl.useProgram(program);

    // One triangle that covers the whole view
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

    for (const name of [
      "uRes", "uS", "uT", "uBase", "uW", "uR", "uTop", "uMid", "uHor", "uSunC",
      "uAmb", "uL", "uSun", "uDisc", "uStars",
    ]) {
      this.at[name] = gl.getUniformLocation(program, name);
    }
    gl.uniform1i(this.at.uR, 0);
    gl.uniform1f(this.at.uW, scene.width);
    gl.uniform1f(this.at.uBase, scene.base);
    this.draw();
  }

  setRidge(to: Float32Array) {
    if (this.calm) this.ridge = to;
    else this.ridgeMove = { from: this.ridge, to, since: Date.now() };
    this.run();
  }

  setLight(light: Daylight) {
    const to = SCENE_LIGHT[light];
    if (this.calm) this.light = to;
    else this.lightMove = { from: this.light, to, since: Date.now() };
    this.run();
  }

  play() {
    this.playing = true;
    this.wake();
  }

  pause() {
    this.playing = false;
    cancelAnimationFrame(this.frame);
    this.frame = 0;
  }

  /** Someone is here: keep the sand moving for a while longer. */
  wake() {
    this.awakeUntil = Date.now() + AWAKE_MS;
    this.run();
  }

  private run() {
    if (!this.playing) return;
    if (this.calm) return this.draw();
    if (!this.frame) {
      this.lastDraw = Date.now();
      this.frame = requestAnimationFrame(this.step);
    }
  }

  private step = () => {
    const now = Date.now();
    const left = this.awakeUntil - now;
    if (left <= 0 && !this.ridgeMove && !this.lightMove) {
      this.frame = 0;
      return;
    }
    this.frame = requestAnimationFrame(this.step);
    const passed = now - this.lastDraw;
    if (passed < FRAME_MS) return;
    this.lastDraw = now;
    // Slows to a stop instead of freezing
    this.sand += (Math.min(passed, 100) / 1000) * Math.min(Math.max(left / SETTLE_MS, 0), 1);

    if (this.ridgeMove) {
      const { from, to, since } = this.ridgeMove;
      const t = Math.min((now - since) / RIDGE_MS, 1);
      const e = easeInOut(t);
      this.ridge = t < 1 ? to.map((v, i) => mix(from[i], v, e)) : to;
      if (t === 1) this.ridgeMove = null;
    }
    if (this.lightMove) {
      const { from, to, since } = this.lightMove;
      const t = Math.min((now - since) / LIGHT_MS, 1);
      this.light = mixLight(from, to, smooth(t));
      if (t === 1) this.lightMove = null;
    }
    this.draw();
  };

  private draw() {
    const { gl, at, scene, light, bytes } = this;
    const w = gl.drawingBufferWidth;
    const h = gl.drawingBufferHeight;

    for (let i = 0; i < SAMPLES; i++) {
      const height = Math.min(Math.max((scene.base - this.ridge[i] + 64) / 512, 0), 1);
      const v = Math.round(height * 65535);
      bytes[i * 4] = v >> 8;
      bytes[i * 4 + 1] = v & 255;
    }
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, SAMPLES, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, bytes);

    gl.viewport(0, 0, w, h);
    gl.uniform2f(at.uRes, w, h);
    gl.uniform1f(at.uS, w / scene.width);
    gl.uniform1f(at.uT, this.sand);
    gl.uniform3f(at.uTop, ...light.top);
    gl.uniform3f(at.uMid, ...light.mid);
    gl.uniform3f(at.uHor, ...light.hor);
    gl.uniform3f(at.uSunC, ...light.sunC);
    gl.uniform3f(at.uAmb, ...light.amb);
    gl.uniform3f(at.uL, ...light.L);
    gl.uniform2f(at.uSun, light.sun[0] * scene.width, scene.base - light.sun[1]);
    gl.uniform1f(at.uDisc, light.disc);
    gl.uniform1f(at.uStars, light.stars);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.endFrameEXP();
  }
}

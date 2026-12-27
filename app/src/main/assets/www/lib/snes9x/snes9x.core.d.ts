/**
 * The running emulator, without the contract around it: one Snes9x module, its audio
 * graph, input, picture and battery RAM. `snes9x.sdk.ts` wraps it in the wasm-gaming
 * contract (Snes9xSDK / Snes9xPlay); nothing here is public API.
 *
 * Moved out of the 0.1 `load()` as it was — the loop, the audio clock, the input and
 * the live settings did not change with the contract.
 */
import { type Snes9xConfig } from './snes9x.config.js';
import { type Snes9xMenu } from './snes9x.menu.js';
/**
 * Default keyboard bindings (KeyboardEvent.code → control). The face-button
 * layout mirrors the pad's diamond on the keyboard: X/Z on the bottom row are
 * B/Y, S/A on the row above are A/X.
 */
export declare const DEFAULT_KEYMAP: Readonly<Record<string, string>>;
export interface Snes9xCoreInit {
    canvas: HTMLCanvasElement;
    rom: Uint8Array;
    /** OPFS folder for battery RAM: `snes9x/<namespace>`. */
    storagePath: string;
    /** Key of the settings the Escape overlay remembers (localStorage). */
    settingsKey: string;
    persist: boolean;
    /** What the host asked for; this package's defaults and the remembered settings fill the rest. */
    options: Record<string, unknown>;
    jsUrl?: string | undefined;
    wasmUrl?: string | undefined;
    /** Where the Escape settings overlay is drawn, when it is on. */
    menuMount: HTMLElement;
    /** A new picture size or aspect, so the host can refit the canvas. */
    onResize?: () => void;
    /** Called after each batch of emulated frames, with how many ran (a performance counter). */
    onFrames?: (count: number) => void;
}
/** The pad's controls, as `setControls()` names them. */
export type Snes9xControl = 'a' | 'b' | 'x' | 'y' | 'l' | 'r' | 'start' | 'select' | 'up' | 'down' | 'left' | 'right';
/**
 * The player's bindings: player 1's physical keys (`KeyboardEvent.code`), and the gamepad
 * button (standard mapping) of each control, the same for every pad.
 */
export interface Snes9xControls {
    keys?: Partial<Record<Snes9xControl, string>>;
    buttons?: Partial<Record<Snes9xControl, number>>;
}
/**
 * Default gamepad buttons (standard mapping) per control. The SNES face buttons sit rotated
 * relative to a modern pad: the bottom / right buttons (0 / 1) are B / A, the left / top ones
 * (2 / 3) Y / X.
 */
export declare const DEFAULT_PADMAP: Readonly<Record<Snes9xControl, number>>;
/**
 * Cheat codes for the running game, in Snes9x's text format: one or more
 * `address=value` pairs joined by '+' (hex, e.g. "7e0000=09+7e0001=f0");
 * conditional codes append "?condbyte". The core re-applies enabled codes to
 * the running game every frame. Slot indices come from `add()`.
 */
export interface Snes9xCheats {
    /** Whether the loaded wasm carries the cheat shim. */
    readonly supported: boolean;
    /** Number of registered cheats. */
    count(): number;
    /** Register a code; returns its slot, or -1 when the code does not parse. */
    add(code: string, enabled?: boolean): number;
    /** Enable or disable a registered cheat, live. */
    setEnabled(slot: number, enabled: boolean): void;
    /** Drop a cheat by slot. */
    remove(slot: number): void;
    /** Drop every cheat. */
    clear(): void;
}
/** The running emulator, as `snes9x.sdk.ts` drives it. */
export interface Snes9xCore {
    /** Live settings; writes apply to the running game. */
    readonly config: Snes9xConfig;
    /** The Escape settings overlay, or null. */
    readonly menu: Snes9xMenu | null;
    /** Width / height of the picture as shown (4:3, or the frame's own with square pixels). */
    aspect(): number;
    start(): void;
    pause(): void;
    resume(): void;
    /** Power cycle (re-mapping the cartridge if the region changed). */
    reset(): void;
    saveState(): Uint8Array;
    loadState(bytes: Uint8Array): boolean;
    /** The last frame drawn, as a PNG. */
    snapshot(): Promise<Blob | null>;
    /** Battery RAM to OPFS; true when there was something to write and it was written. */
    persistSram(): Promise<boolean>;
    /** Rebind player 1's keys and every pad's buttons; what is not given keeps its default. Live. */
    setControls(controls: Snes9xControls): void;
    /** Cheat codes — see {@link Snes9xCheats}. */
    readonly cheats: Snes9xCheats;
    destroy(): Promise<void>;
}
export declare function createSnes9xCore(init: Snes9xCoreInit): Promise<Snes9xCore>;
//# sourceMappingURL=snes9x.core.d.ts.map
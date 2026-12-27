/**
 * The running emulator, without the contract around it: one mGBA module, its audio
 * graph, input, picture and battery RAM. `mgba.sdk.ts` wraps it in the wasm-gaming
 * contract (MgbaSDK / MgbaPlay); nothing here is public API.
 *
 * Moved out of the 0.1 `load()` as it was — the loop, the audio clock, the input and
 * the live settings did not change with the contract.
 */
import { type MgbaConfig } from './mgba.config.js';
/**
 * Default keyboard bindings (KeyboardEvent.code → control). X/Z sit where A/B
 * do on the handheld: A is the right-hand button, B the left one.
 */
export declare const DEFAULT_KEYMAP: Readonly<Record<string, string>>;
export interface MgbaCoreInit {
    canvas: HTMLCanvasElement;
    /** The cartridge (`.gba`, `.gb`, `.gbc`, `.sgb`), or a zip holding one. */
    rom: Uint8Array;
    /** A real GBA BIOS, or null for mGBA's high-level replacement. */
    bios: Uint8Array | null;
    /** OPFS folder for battery RAM: `mgba/<namespace>`. */
    storagePath: string;
    /** Key of the remembered live settings (localStorage). */
    settingsKey: string;
    persist: boolean;
    /** What the host asked for; this package's defaults and the remembered settings fill the rest. */
    options: Record<string, unknown>;
    jsUrl?: string | undefined;
    wasmUrl?: string | undefined;
    /** A new picture size or aspect, so the host can refit the canvas. */
    onResize?: () => void;
    /** Called after each batch of emulated frames, with how many ran (a performance counter). */
    onFrames?: (count: number) => void;
}
/** The handheld's controls, as `setControls()` names them. */
export type MgbaControl = 'a' | 'b' | 'l' | 'r' | 'start' | 'select' | 'up' | 'down' | 'left' | 'right';
/** The player's bindings: physical keys (`KeyboardEvent.code`) and gamepad buttons (standard mapping). */
export interface MgbaControls {
    keys?: Partial<Record<MgbaControl, string>>;
    buttons?: Partial<Record<MgbaControl, number>>;
}
/** Default gamepad buttons (standard mapping) per control. */
export declare const DEFAULT_PADMAP: Readonly<Record<MgbaControl, number>>;
/**
 * Cheat codes for the running game (GameShark, VBA `address:value` and
 * codebreaker formats, autodetected by the core). Slot indices come from
 * `add()`; enabling applies the code to the running game immediately.
 */
export interface MgbaCheats {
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
/** The running emulator, as `mgba.sdk.ts` drives it. */
export interface MgbaCore {
    /** Live settings; writes apply to the running game. */
    readonly config: MgbaConfig;
    /** Which core booted the ROM. */
    readonly system: 'gba' | 'gb';
    /** Width / height of the picture as shown. */
    aspect(): number;
    start(): void;
    pause(): void;
    resume(): void;
    /** Power cycle (re-mapping the cartridge if the system, model or BIOS choice changed). */
    reset(): void;
    saveState(): Uint8Array;
    /** False when the state is not this game's (or this build's), or mGBA refused it. */
    loadState(bytes: Uint8Array): boolean;
    /** The last frame drawn, as a PNG. */
    snapshot(): Promise<Blob | null>;
    /** Battery RAM to OPFS; true when it changed and was written. */
    persistSram(): Promise<boolean>;
    /** Rebind keys and gamepad buttons; what is not given keeps its default. Live. */
    setControls(controls: MgbaControls): void;
    /** Cheat codes — see {@link MgbaCheats}. */
    readonly cheats: MgbaCheats;
    destroy(): Promise<void>;
}
export declare function createMgbaCore(init: MgbaCoreInit): Promise<MgbaCore>;
//# sourceMappingURL=mgba.core.d.ts.map
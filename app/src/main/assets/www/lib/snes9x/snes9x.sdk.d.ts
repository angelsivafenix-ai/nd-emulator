/**
 * The engine package's entry point: an `EngineSDK` for Snes9x, the Super Nintendo /
 * Super Famicom emulator.
 *
 * ```js
 * import Snes9xSDK from '@wasm-gaming/snes9x-wasm';
 *
 * const play = await new Snes9xSDK()
 *   .assets({ rom: () => readRom() })         // bytes, or a thunk
 *   .storage({ namespace: 'super-metroid' })  // → OPFS snes9x/super-metroid/
 *   .mount(document.querySelector('#stage'))
 *   .start();
 *
 * play.pause('menu'); play.resume('menu');
 * await play.states.save(0, { thumbnail: await play.snapshot() });
 * play.states.load(0);
 * await play.restart();                        // power cycle
 * await play.destroy();                        // battery RAM flushed, loop stopped, audio closed
 * ```
 *
 * Everything a host drives is the contract's (`@wasm-gaming/engine-specs`); what is this
 * engine's own: the options (the live settings catalog), owner-aware
 * {@link Snes9xPlay.pause} / {@link Snes9xPlay.resume}, {@link Snes9xPlay.states},
 * {@link Snes9xPlay.snapshot}, {@link Snes9xPlay.storagePath} and the `saves` event —
 * the same shape as blastem-wasm and fbneo-wasm, so the engine app is one app.
 *
 * Files in OPFS `snes9x/<namespace>/`: `sram.bin` (battery RAM, flushed every 15 s, on
 * pause and on destroy), and per save-state slot `slot_N.state`, `slot_N.png` (its frame)
 * and `slot_N.lock`. The slots are read into memory at start, so listing them is
 * synchronous; every change is written through.
 */
import { EnginePlayBase, EngineSDKBase, EventEmitter, type EngineInit, type EngineSDKConstructor, type EventsOf } from '@wasm-gaming/engine-specs';
import { type Snes9xControls, type Snes9xCore } from './snes9x.core.js';
import { type Snes9xOptions, type Snes9xPayloads } from './snes9x.options.js';
export type { Snes9xAsset, Snes9xAssets, Snes9xEngineConfig, Snes9xEvents, Snes9xOptions, Snes9xPayloads, Snes9xStorage, } from './snes9x.options.js';
export type { Snes9xConfig } from './snes9x.config.js';
export type { Snes9xControl, Snes9xControls } from './snes9x.core.js';
export { DEFAULT_KEYMAP, DEFAULT_PADMAP } from './snes9x.core.js';
export { SNES9X_SPEC, SNES9X_VIDEO } from './snes9x.options.js';
/**
 * Where an engine keeps one namespace: `<engineId>/<namespace>`, relative to the OPFS
 * root. The same rule as every engine's: segments cleaned, `.` and `..` dropped,
 * anything outside `[A-Za-z0-9._-]` → `_`, nothing usable → `default`; a leading
 * `<engineId>/` is stripped once.
 */
export declare function storagePath(engineId: string, namespace: unknown): {
    namespace: string;
    path: string;
    prefixed: boolean;
};
/** The player's save-state slots: 0-3. */
export declare const STATE_SLOTS = 4;
/**
 * The *unsaved* suspend point (Classic Mini style): written when the player leaves,
 * offered when they come back, and saved into a numbered slot only when they ask.
 */
export declare const AUTO_STATE_SLOT = 9;
/** One save-state slot. */
export interface Snes9xStateSlot {
    slot: number;
    /** When the state was written, or null for an empty slot. */
    savedAt: Date | null;
    /** The frame saved with it (PNG), when the host handed one over. */
    thumbnail: Blob | null;
    /** Protected: cannot be overwritten or removed until unlocked. */
    locked: boolean;
}
/** Save states: Snes9x's snapshots in numbered slots, kept in OPFS. */
export interface Snes9xStates {
    /** The player's slots, 0-3. */
    list(): Snes9xStateSlot[];
    /** Any slot, {@link AUTO_STATE_SLOT} included. */
    get(slot: number): Snes9xStateSlot;
    /** Save the running game (paused or not) into `slot`. Refuses a locked slot. */
    save(slot: number, options?: {
        thumbnail?: Blob | null;
    }): Promise<void>;
    /** Load `slot` into the running game; false when it is empty or Snes9x refused it. */
    load(slot: number): boolean;
    /** Copy a state (and its frame) into another slot — the unsaved point into a numbered one. */
    copy(from: number, to: number): Promise<void>;
    lock(slot: number, locked: boolean): Promise<void>;
    remove(slot: number): Promise<void>;
}
/** The live engine: one booted Snes9x and its session. */
export declare class Snes9xPlay extends EnginePlayBase<Snes9xPayloads> {
    #private;
    constructor(init?: EngineInit<Snes9xPayloads>, events?: EventEmitter<EventsOf<Snes9xPayloads>>);
    /** The normalised namespace this session uses. */
    get namespace(): string;
    /** Where this session's files live, relative to the OPFS root: `snes9x/<namespace>`. */
    get storagePath(): string;
    /** Who holds the pause, or null while running. */
    get pausedBy(): string | null;
    /** The live settings (the options catalog); writes apply to the running game. */
    get settings(): Snes9xCore['config'];
    /** Cheat codes for the running game; `supported` is false on wasm builds without the cheat shim. */
    get cheats(): Snes9xCore['cheats'];
    /**
     * Rebind the pad's controls: player 1's physical keys (`KeyboardEvent.code`) and every
     * pad's buttons (standard mapping). What is left out keeps its default. Live.
     */
    setControls(controls: Snes9xControls): void;
    /** Hear every batch of emulated frames (for a performance counter); returns the unsubscribe. */
    onFrames(listener: (count: number) => void): () => void;
    /** The current frame as a PNG (the 2D canvas keeps the last one, paused or not). */
    snapshot(): Promise<Blob | null>;
    /** Save states — see {@link Snes9xStates}. */
    get states(): Snes9xStates;
    /**
     * Freeze emulation and sound. The first caller owns the pause, and only that owner's
     * {@link resume} lifts it, so an overlay cannot resume a game the host had already
     * frozen. Battery RAM is flushed, since a paused game is often a closed one.
     */
    pause(owner?: string): void;
    resume(owner?: string): void;
    /** Battery RAM to OPFS `snes9x/<namespace>/sram.bin`, when it changed. Emits `saves`. */
    flushSaves(): Promise<void>;
    protected mounted(target: HTMLElement): void;
    protected open(_options: Snes9xOptions): Promise<void>;
    protected patched(kind: string, patch: object): void;
    protected close(): Promise<void>;
}
/**
 * The factory a host constructs: static identity, the configuration chain, and a
 * `start()` that boots Snes9x and opens a session.
 */
export declare class Snes9xSDK extends EngineSDKBase<Snes9xPayloads> {
    static readonly id = "snes9x";
    /** Kept in step with package.json. */
    static readonly version = "0.1.1";
    static readonly name = "Snes9x";
    static readonly description = "Snes9x, the Super Nintendo / Super Famicom emulator, compiled to WebAssembly \u2014 enhancement chips included. Ships no games: the player provides the ROM, and it never leaves their browser.";
    protected createPlay(init: EngineInit<Snes9xPayloads>, events: EventEmitter<EventsOf<Snes9xPayloads>>): Snes9xPlay;
}
/** CI's conformance line: if this class stops satisfying the contract, `make test` fails. */
export declare const SNES9X_ENGINE: EngineSDKConstructor<Snes9xPayloads>;
export default Snes9xSDK;
//# sourceMappingURL=snes9x.sdk.d.ts.map
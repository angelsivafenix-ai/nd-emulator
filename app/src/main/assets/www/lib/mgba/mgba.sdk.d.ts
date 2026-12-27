/**
 * The engine package's entry point: an `EngineSDK` for mGBA, the Game Boy Advance /
 * Game Boy / Game Boy Color emulator.
 *
 * ```js
 * import MgbaSDK from '@wasm-gaming/mgba-wasm';
 *
 * const play = await new MgbaSDK()
 *   .assets({ rom: () => readRom() })         // bytes, or a thunk
 *   .storage({ namespace: 'minish-cap' })     // → OPFS mgba/minish-cap/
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
 * {@link MgbaPlay.pause} / {@link MgbaPlay.resume}, {@link MgbaPlay.states},
 * {@link MgbaPlay.snapshot}, {@link MgbaPlay.storagePath} and the `saves` event —
 * the same shape as blastem-wasm and fbneo-wasm, so the engine app is one app.
 *
 * Files in OPFS `mgba/<namespace>/`: `sram.bin` (battery RAM, flushed every 15 s, on
 * pause and on destroy), and per save-state slot `slot_N.state`, `slot_N.png` (its frame)
 * and `slot_N.lock`. The slots are read into memory at start, so listing them is
 * synchronous; every change is written through.
 */
import { EnginePlayBase, EngineSDKBase, EventEmitter, type EngineInit, type EngineSDKConstructor, type EventsOf } from '@wasm-gaming/engine-specs';
import { type MgbaControls, type MgbaCore } from './mgba.core.js';
import { type MgbaOptions, type MgbaPayloads } from './mgba.options.js';
export type { MgbaAsset, MgbaAssets, MgbaEngineConfig, MgbaEvents, MgbaOptions, MgbaPayloads, MgbaStorage, } from './mgba.options.js';
export type { MgbaConfig } from './mgba.config.js';
export type { MgbaControl, MgbaControls } from './mgba.core.js';
export { DEFAULT_KEYMAP, DEFAULT_PADMAP } from './mgba.core.js';
export { toEscMenuGroups, type EscMenuGroup, type EscMenuOption } from './mgba.options.js';
export { MGBA_SPEC, MGBA_VIDEO } from './mgba.options.js';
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
export interface MgbaStateSlot {
    slot: number;
    /** When the state was written, or null for an empty slot. */
    savedAt: Date | null;
    /** The frame saved with it (PNG), when the host handed one over. */
    thumbnail: Blob | null;
    /** Protected: cannot be overwritten or removed until unlocked. */
    locked: boolean;
}
/** Save states: mGBA's own state blobs in numbered slots, kept in OPFS. */
export interface MgbaStates {
    /** The player's slots, 0-3. */
    list(): MgbaStateSlot[];
    /** Any slot, {@link AUTO_STATE_SLOT} included. */
    get(slot: number): MgbaStateSlot;
    /** Save the running game (paused or not) into `slot`. Refuses a locked slot. */
    save(slot: number, options?: {
        thumbnail?: Blob | null;
    }): Promise<void>;
    /** Load `slot` into the running game; false when it is empty or mGBA refused it (another game's state). */
    load(slot: number): boolean;
    /** Copy a state (and its frame) into another slot — the unsaved point into a numbered one. */
    copy(from: number, to: number): Promise<void>;
    lock(slot: number, locked: boolean): Promise<void>;
    remove(slot: number): Promise<void>;
}
/** The live engine: one booted mGBA and its session. */
export declare class MgbaPlay extends EnginePlayBase<MgbaPayloads> {
    #private;
    constructor(init?: EngineInit<MgbaPayloads>, events?: EventEmitter<EventsOf<MgbaPayloads>>);
    /** The normalised namespace this session uses. */
    get namespace(): string;
    /** Where this session's files live, relative to the OPFS root: `mgba/<namespace>`. */
    get storagePath(): string;
    /** Who holds the pause, or null while running. */
    get pausedBy(): string | null;
    /** Which core booted the ROM: `gba`, or `gb` for Game Boy / Color. */
    get system(): 'gba' | 'gb';
    /** The live settings (the options catalog); writes apply to the running game. */
    get settings(): MgbaCore['config'];
    /** Cheat codes for the running game; `supported` is false on wasm builds without the cheat shim. */
    get cheats(): MgbaCore['cheats'];
    /**
     * Rebind the handheld's controls: physical keys (`KeyboardEvent.code`) and gamepad
     * buttons (standard mapping) per control. What is left out keeps its default. Live.
     */
    setControls(controls: MgbaControls): void;
    /** Hear every batch of emulated frames (for a performance counter); returns the unsubscribe. */
    onFrames(listener: (count: number) => void): () => void;
    /** The current frame as a PNG (the 2D canvas keeps the last one, paused or not). */
    snapshot(): Promise<Blob | null>;
    /** Save states — see {@link MgbaStates}. */
    get states(): MgbaStates;
    /**
     * Freeze emulation and sound. The first caller owns the pause, and only that owner's
     * {@link resume} lifts it, so an overlay cannot resume a game the host had already
     * frozen. Battery RAM is flushed, since a paused game is often a closed one.
     */
    pause(owner?: string): void;
    resume(owner?: string): void;
    /** Battery RAM to OPFS `mgba/<namespace>/sram.bin`, when it changed. Emits `saves`. */
    flushSaves(): Promise<void>;
    protected mounted(target: HTMLElement): void;
    protected open(_options: MgbaOptions): Promise<void>;
    protected patched(kind: string, patch: object): void;
    protected close(): Promise<void>;
}
/**
 * The factory a host constructs: static identity, the configuration chain, and a
 * `start()` that boots mGBA and opens a session.
 */
export declare class MgbaSDK extends EngineSDKBase<MgbaPayloads> {
    static readonly id = "mgba";
    /** Kept in step with package.json. */
    static readonly version = "0.1.1";
    static readonly name = "mGBA";
    static readonly description = "mGBA, the Game Boy Advance / Game Boy / Game Boy Color emulator, compiled to WebAssembly. Ships no games: the player provides the ROM, and it never leaves their browser.";
    protected createPlay(init: EngineInit<MgbaPayloads>, events: EventEmitter<EventsOf<MgbaPayloads>>): MgbaPlay;
}
/** CI's conformance line: if this class stops satisfying the contract, `make test` fails. */
export declare const MGBA_ENGINE: EngineSDKConstructor<MgbaPayloads>;
export default MgbaSDK;
//# sourceMappingURL=mgba.sdk.d.ts.map
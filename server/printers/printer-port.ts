// The one boundary between the app and a physical printer.
// The queue and the API only ever talk to a PrinterPort; how the ZPL gets to
// the printer (network socket, CUPS, Windows spooler) lives in the adapters.

/** The label roll a printer holds, in printer dots. */
export type Media = {
    widthDots: number;
    heightDots: number;
    dpi?: number;
};

export type PrinterKind = 'tcp9100' | 'cups';

export type PrinterHealth = {
    ready: boolean;
    message: string;
};

export interface PrinterPort {
    /** Stable id used in the API and in the client's saved selection, e.g. "left-desk". */
    readonly id: string;
    /** Human-friendly name shown in the admin, e.g. "Left desk". */
    readonly label: string;
    readonly kind: PrinterKind;
    /** The roll loaded in this printer. Unset means "accepts any job". */
    readonly media?: Media;

    send(zpl: string): Promise<void>;
    check(): Promise<PrinterHealth>;
}

export function sameMedia(a: Media, b: Media): boolean {
    return a.widthDots === b.widthDots && a.heightDots === b.heightDots;
}

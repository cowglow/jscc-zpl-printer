// Printer status in the admin dialog: each printer's state (idle, printing,
// down), the number of jobs waiting, and a Recover button for a printer that
// is down. A printer goes down after a failed send and stays down until
// recovered (docs/printer-hookup.md). Refreshes every 2 s while the dialog is open.

type PrinterDetail = {id: string; label: string; kind: string; status: 'idle' | 'printing' | 'down'};

const STATUS_TEXT: Record<PrinterDetail['status'], string> = {idle: 'Ready', printing: 'Printing', down: 'Down'};

export function startPrinterStatus(dialog: HTMLDialogElement, list: HTMLUListElement, summary: HTMLElement) {
    let timer: ReturnType<typeof setInterval> | undefined;

    async function refresh() {
        try {
            const [printersRes, statusRes] = await Promise.all([fetch('/printers'), fetch('/status')]);
            const {details} = await printersRes.json() as {details: PrinterDetail[]};
            const {queueLength} = await statusRes.json() as {queueLength: number};
            render(details, queueLength);
        } catch {
            summary.textContent = 'Could not reach the server.';
        }
    }

    function render(printers: PrinterDetail[], queueLength: number) {
        const down = printers.filter(p => p.status === 'down').length;
        summary.textContent = printers.length === 0 ? 'No printers configured.'
            : `${queueLength} job${queueLength === 1 ? '' : 's'} waiting` + (down ? ` · ${down} printer${down === 1 ? '' : 's'} down` : '');

        list.replaceChildren(...printers.map((printer) => {
            const item = document.createElement('li');
            item.className = `printer-status printer-status--${printer.status}`;

            const name = document.createElement('span');
            name.className = 'printer-status__name';
            name.textContent = printer.label;
            name.title = `${printer.id} (${printer.kind})`;

            const state = document.createElement('span');
            state.className = 'printer-status__state';
            state.textContent = STATUS_TEXT[printer.status] ?? printer.status;

            item.append(name, state);
            if (printer.status === 'down') {
                const button = document.createElement('button');
                button.type = 'button';
                button.className = 'printer-status__recover';
                button.textContent = 'Recover';
                button.setAttribute('aria-label', `Recover ${printer.label}`);
                button.addEventListener('click', async () => {
                    button.disabled = true;
                    await fetch(`/printers/${encodeURIComponent(printer.id)}/recover`, {method: 'POST'}).catch(() => {});
                    await refresh();
                });
                item.append(button);
            }
            return item;
        }));
    }

    function start() {
        void refresh();
        timer ??= setInterval(refresh, 2000);
    }
    function stop() {
        clearInterval(timer);
        timer = undefined;
    }

    new MutationObserver(() => (dialog.open ? start() : stop())).observe(dialog, {attributes: true, attributeFilter: ['open']});
    if (dialog.open) start();
}

import QRCode from 'qrcode';

export const qrModules = (text: string) => {
    const { data, size } = QRCode.create(text, { errorCorrectionLevel: 'M' }).modules;

    return { size, at: (x: number, y: number) => data[y * size + x] === 1 };
};

export function Qr({ text, label }: { text: string; label?: string }) {
    const { size, at } = qrModules(text);
    let path = '';

    for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
            path += at(x, y) ? `M${x} ${y}h1v1h-1z` : '';
        }
    }

    return (
        <svg
            role={label ? 'img' : undefined}
            aria-label={label}
            aria-hidden={label ? undefined : true}
            viewBox={`0 0 ${size} ${size}`}
            shapeRendering="crispEdges"
        >
            <path fill="#0f0c0a" d={path} />
        </svg>
    );
}

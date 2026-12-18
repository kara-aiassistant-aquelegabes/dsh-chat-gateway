declare module 'qrcode-terminal' {
  interface QrOptions {
    small?: boolean;
  }
  interface QrTerminal {
    generate(text: string, options?: QrOptions, callback?: (rendered: string) => void): void;
  }
  const qr: QrTerminal;
  export default qr;
}

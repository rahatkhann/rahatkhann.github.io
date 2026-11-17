declare module 'subset-font' {
  const subsetFont: (buffer: Buffer, text: string, options?: Record<string, unknown>) => Promise<Buffer>;
  export default subsetFont;
}
declare module 'opentype.js' {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const opentype: any;
  export default opentype;
}

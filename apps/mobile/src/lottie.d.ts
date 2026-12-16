// Metro bundles .lottie files as assets (see metro.config.js); importing one gives its asset id.
declare module '*.lottie' {
  const asset: number;
  export default asset;
}

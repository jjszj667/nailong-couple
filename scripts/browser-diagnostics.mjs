// Edge may log a GPU synchronization cost while reading the WebGL canvas.
// Keep these driver diagnostics in the report separately from page warnings.
export function observeConsole(page, errors, driverWarnings) {
  page.on("pageerror", error => errors.push(error.message));
  page.on("console", message => {
    if (!["error", "warning"].includes(message.type())) return;
    const text = message.text();
    if (message.type() === "warning" && /^\[\.WebGL-(?:0x)?[\dA-F]+\]GL Driver Message \(OpenGL, Performance, [^)]+\): GPU stall due to ReadPixels/i.test(text)) {
      if (!driverWarnings.length) console.warn(text);
      driverWarnings.push(text);
    } else if (message.type() === "warning" && text.includes("motion.dev/troubleshooting/reduced-motion-disabled")) {
      console.warn(text);
    } else errors.push(text);
  });
}

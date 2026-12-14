// Stands in for process.stdout or process.stderr: keeps what a script writes.
export function output() {
  let text = '';
  return {
    write(chunk) {
      text += chunk;
      return true;
    },
    get text() {
      return text;
    },
  };
}

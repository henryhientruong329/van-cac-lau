import ESpeak from './espeak-ng.js';
let compiled;
self.onmessage = async ({data}) => {
  try {
    compiled ??= WebAssembly.compile(await (await fetch(new URL('./espeak-ng.wasm',import.meta.url))).arrayBuffer());
    const module = await compiled;
    const voice = data.voice === 'male' ? 'vi-vn-x-south+m3' : 'vi-vn-x-south+f3';
    const engine = await ESpeak({
      instantiateWasm(imports, ready) {
        const instance = new WebAssembly.Instance(module, imports);
        ready(instance, module);
        return instance.exports;
      },
      arguments: ['-v',voice,'-s','150','-w','chapter.wav','--',data.text]
    });
    const bytes = engine.FS.readFile('chapter.wav');
    self.postMessage(bytes.buffer,[bytes.buffer]);
  } catch {
    self.postMessage(null);
  }
};

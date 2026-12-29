import { FFmpeg } from '@ffmpeg/ffmpeg'
import { writeFile } from 'node:fs/promises'

const ffmpeg = new FFmpeg()
const coreURL = new URL('../node_modules/@ffmpeg/core/dist/esm/ffmpeg-core.js', import.meta.url).href
const wasmURL = new URL('../node_modules/@ffmpeg/core/dist/esm/ffmpeg-core.wasm', import.meta.url).href

await ffmpeg.load({ coreURL, wasmURL, threads: 1 })
try {
  const result = await ffmpeg.exec([
    '-f', 'lavfi', '-i', 'testsrc2=size=640x360:rate=24:duration=2',
    '-f', 'lavfi', '-i', 'sine=frequency=440:sample_rate=44100:duration=2',
    '-c:v', 'libx264', '-preset', 'ultrafast', '-crf', '10', '-pix_fmt', 'yuv420p',
    '-c:a', 'aac', '-b:a', '96k', '-movflags', '+faststart', '-shortest', '/fixture.mp4',
  ])
  if (result !== 0) throw new Error('Could not create video fixture')
  const data = await ffmpeg.readFile('/fixture.mp4')
  await writeFile(new URL('../tests/fixtures/video-test.mp4', import.meta.url), data)
}
finally {
  ffmpeg.terminate()
}

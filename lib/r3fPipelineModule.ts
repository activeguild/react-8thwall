import * as THREE from 'three'

type AdvanceFn = (timestamp: number) => void
type GetCameraFn = () => THREE.Camera | null

export function createR3fPipelineModule(
  getAdvance: () => AdvanceFn | null,
  getCamera: GetCameraFn,
): XR8PipelineModule {
  return {
    name: 'r3f-pipeline',
    onRender: ({ processCpuResult }) => {
      // カメラ射影行列を XR8 から同期
      const projection = processCpuResult?.reality?.projection
      if (projection) {
        const camera = getCamera()
        if (camera) {
          camera.projectionMatrix.fromArray(projection)
          ;(camera as THREE.PerspectiveCamera).projectionMatrixInverse
            .copy(camera.projectionMatrix)
            .invert()
        }
      }

      // R3F のレンダリングを駆動
      const advance = getAdvance()
      if (advance) {
        advance(performance.now() / 1000)
      }
    },
  }
}

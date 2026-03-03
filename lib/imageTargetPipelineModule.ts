export interface ImageTargetState {
  visible: boolean
  position: { x: number; y: number; z: number }
  rotation: { x: number; y: number; z: number; w: number }
  scale: number
}

export const DEFAULT_TARGET_STATE: ImageTargetState = {
  visible: false,
  position: { x: 0, y: 0, z: 0 },
  rotation: { x: 0, y: 0, z: 0, w: 1 },
  scale: 1,
}

type SetStateFn = (state: ImageTargetState | ((prev: ImageTargetState) => ImageTargetState)) => void

export function createImageTargetPipelineModule(
  targetName: string,
  setState: SetStateFn,
): XR8PipelineModule {
  return {
    name: 'image-target-pipeline',
    listeners: [
      {
        event: 'reality.imagefound',
        process: (detail) => {
          const d = detail as XR8ImageTargetDetail
          if (d.name !== targetName) return
          setState({
            visible: true,
            position: d.position,
            rotation: d.rotation,
            scale: d.scale,
          })
        },
      },
      {
        event: 'reality.imageupdated',
        process: (detail) => {
          const d = detail as XR8ImageTargetDetail
          if (d.name !== targetName) return
          setState({
            visible: true,
            position: d.position,
            rotation: d.rotation,
            scale: d.scale,
          })
        },
      },
      {
        event: 'reality.imagelost',
        process: (detail) => {
          const d = detail as XR8ImageTargetDetail
          if (d.name !== targetName) return
          setState((prev: ImageTargetState) => ({ ...prev, visible: false }))
        },
      },
    ],
  }
}
